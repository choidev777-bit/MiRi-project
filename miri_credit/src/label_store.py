"""
label_store — 라벨 적재기: 월별 피처 스냅샷 + 연체 이벤트 → 성숙한 재학습 학습셋 (개선루프 1).

왜: 예측의 정답("이후 h개월 내 60일+ 연체")은 h개월이 지나야 확정된다(라벨 성숙).
본 모듈은 ①매월 피처 스냅샷을 쌓고 ②연체 이벤트를 기록해 ③성숙분만 골라
(피처@t, default_3m/6m/12m) 학습 행을 만든다 — backend improve/datasource(재학습 seam)의 입력.

설계 [실데이터_전처리_설계.md §1.5·§5 정합]:
- 스냅샷: (borrower_id, as_of_month) 키 불변 — 같은 키 재적재 시 기존 행 유지(keep first).
  피처는 관측 기준일 이전 윈도우 집계본이어야 함(집계는 preprocess_raw 책임, 여긴 보관만).
- 이벤트: 60일+ 연체 **발생월** 기록(60일 판정은 JB 원장/upstream 책임, 여긴 기록만).
- 성숙 규칙: 스냅샷 t는 t+12개월 ≤ 기준일(today)일 때만 학습행 방출 — 3/6/12m 라벨을
  전부 확정해 부분 라벨(NaN 타깃)로 학습이 깨지는 것을 방지 [설계].
- 라벨: default_h = 1 iff 이벤트월 ∈ (t, t+h]. 피처 윈도우(t 이전)와 시간축 분리(누수 방지 §5).
- 결정적(LLM·난수 없음). CSV utf-8-sig. 개입 오염 제거는 intervention_mask가 별도 담당
  (여긴 사실 보관 — 마스킹을 여기 섞으면 검증용 데이터까지 사라짐).

사용:
    append_snapshots(df, store_dir)      # df: borrower_id + as_of_month + FEATURE_COLS
    ingest_outcomes(events, store_dir)   # events: borrower_id + event_month
    labeled = mature(store_dir, today="2026-07")   # → 학습 스키마 프레임(성숙분만)
"""
from __future__ import annotations

from pathlib import Path

import pandas as pd

import model as M

DEFAULT_STORE = M.ROOT / "data" / "label_store"
SNAPSHOTS_FILE = "snapshots.csv"
OUTCOMES_FILE = "outcomes.csv"

ID_COL = "borrower_id"
TIME_COL = "as_of_month"
EVENT_COL = "event_month"

KEY_COLS = [ID_COL, TIME_COL]
HORIZON_MONTHS = {"default_3m": 3, "default_6m": 6, "default_12m": 12}
MATURITY_MONTHS = max(HORIZON_MONTHS.values())      # 12 — 전 호라이즌 확정 시점


def _period(ym: str) -> pd.Period:
    return pd.Period(str(ym)[:7], freq="M")


def _read(path: Path) -> pd.DataFrame | None:
    return pd.read_csv(path, encoding="utf-8-sig", dtype=str) if path.exists() else None


def append_snapshots(df: pd.DataFrame, store_dir=DEFAULT_STORE) -> int:
    """스냅샷 append(키 중복은 기존 유지). 반환: 신규 적재 행수.

    df 필수 컬럼: borrower_id·as_of_month + model.FEATURE_COLS 전부(스키마 강제 —
    누락 컬럼이 있으면 ValueError. 성숙 시점이 아니라 적재 시점에 실패해야 원인 추적이 쉬움).
    """
    missing = [c for c in KEY_COLS + M.FEATURE_COLS if c not in df.columns]
    if missing:
        raise ValueError(f"스냅샷 컬럼 누락: {missing}")
    store_dir = Path(store_dir)
    store_dir.mkdir(parents=True, exist_ok=True)
    path = store_dir / SNAPSHOTS_FILE

    new = df[KEY_COLS + M.FEATURE_COLS].astype({ID_COL: str, TIME_COL: str})
    old = _read(path)
    if old is not None:
        merged = pd.concat([old, new.astype(str)], ignore_index=True)
        merged = merged.drop_duplicates(subset=KEY_COLS, keep="first")   # 스냅샷 불변
        n_new = len(merged) - len(old)
    else:
        merged = new.drop_duplicates(subset=KEY_COLS, keep="first")
        n_new = len(merged)
    merged.to_csv(path, index=False, encoding="utf-8-sig")
    return n_new


def ingest_outcomes(events: pd.DataFrame, store_dir=DEFAULT_STORE) -> int:
    """연체 이벤트(60일+ 발생월) append·dedup. 반환: 신규 이벤트 수."""
    missing = [c for c in (ID_COL, EVENT_COL) if c not in events.columns]
    if missing:
        raise ValueError(f"이벤트 컬럼 누락: {missing}")
    store_dir = Path(store_dir)
    store_dir.mkdir(parents=True, exist_ok=True)
    path = store_dir / OUTCOMES_FILE

    new = events[[ID_COL, EVENT_COL]].astype(str)
    old = _read(path)
    merged = pd.concat([old, new], ignore_index=True) if old is not None else new
    merged = merged.drop_duplicates()
    n_new = len(merged) - (len(old) if old is not None else 0)
    merged.to_csv(path, index=False, encoding="utf-8-sig")
    return n_new


def mature(store_dir=DEFAULT_STORE, *, today: str) -> pd.DataFrame:
    """성숙 스냅샷(t+12M ≤ today)에 default_3m/6m/12m 라벨을 붙인 학습 프레임 반환.

    라벨: 이벤트월 ∈ (t, t+h] → 1, 아니면 0. 이벤트 파일이 없으면 전부 0(이벤트 미발생).
    수치 피처는 숫자로 복원(적재 시 문자열 보관 → model.preprocess 입력 정합).
    """
    store_dir = Path(store_dir)
    snaps = _read(store_dir / SNAPSHOTS_FILE)
    if snaps is None or snaps.empty:
        return pd.DataFrame(columns=KEY_COLS + M.FEATURE_COLS + list(HORIZON_MONTHS))

    cutoff = _period(today) - MATURITY_MONTHS
    t = snaps[TIME_COL].map(_period)
    ripe = snaps[t <= cutoff].copy()
    if ripe.empty:
        return pd.DataFrame(columns=KEY_COLS + M.FEATURE_COLS + list(HORIZON_MONTHS))

    events = _read(store_dir / OUTCOMES_FILE)
    ev_by_id: dict[str, list[pd.Period]] = {}
    if events is not None:
        for bid, g in events.groupby(ID_COL):
            ev_by_id[str(bid)] = [_period(m) for m in g[EVENT_COL]]

    for target, h in HORIZON_MONTHS.items():
        labels = []
        for _, r in ripe.iterrows():
            t0 = _period(r[TIME_COL])
            evs = ev_by_id.get(str(r[ID_COL]), [])
            labels.append(int(any(t0 < e <= t0 + h for e in evs)))
        ripe[target] = labels

    # 수치 피처 복원(범주형 제외) — CSV 문자열 보관분을 학습 입력 타입으로
    numeric = [c for c in M.FEATURE_COLS if c not in M.CATEGORICAL_COLS]
    ripe[numeric] = ripe[numeric].apply(pd.to_numeric)
    return ripe.reset_index(drop=True)


def store_status(store_dir=DEFAULT_STORE, *, today: str) -> dict:
    """적재 현황(관측용): 스냅샷·이벤트·성숙행 수."""
    store_dir = Path(store_dir)
    snaps = _read(store_dir / SNAPSHOTS_FILE)
    events = _read(store_dir / OUTCOMES_FILE)
    n_ripe = len(mature(store_dir, today=today)) if snaps is not None else 0
    return {
        "snapshots": 0 if snaps is None else len(snaps),
        "outcomes": 0 if events is None else len(events),
        "matured_rows": n_ripe,
        "maturity_months": MATURITY_MONTHS,
    }
