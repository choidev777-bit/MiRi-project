"""
intervention_mask — 재학습 학습셋에서 개입받은 차주를 제외 (개선루프 1 · 인과 분리).

왜: 개입이 성공하면 고위험 차주가 부실 라벨을 안 남긴다. 그대로 재학습하면 모델이
"위험 신호 → 괜찮더라"를 배워 경보가 무뎌짐(treatment leakage — 개선루프 설계안 §루프1).
개입받은 차주의 데이터는 학습이 아니라 **개입 효과 검증**(verification/SYS-21)에만 쓴다.

규칙 [설계 · 보수적]:
- 개입받은 차주는 **차주 단위로 전부 제외**(개입 이전 스냅샷도 제외).
  이유: 스냅샷 t의 라벨은 (t, t+h] 관측 — 개입월이 라벨 윈도우에 걸리면 피처가
  개입 이전이어도 라벨이 오염된다. 월 단위 부분 제외는 호라이즌별 경계 계산이 필요해
  실수 여지가 크고, 개입 차주는 소수라 데이터 손실이 미미 → 차주 통째 제외가 안전.
- borrower_id 컬럼이 없는 프레임(예: 합성 5000 스냅샷)은 매칭 불가 = 개입 이력과
  무관한 세계 → **무수정 통과**(no-op). 마스킹 필요 여부는 프레임이 스스로 말한다.
- 개입 명단 원천은 intervention_cases.csv(SSOT) — 별도 명단을 만들지 않는다.

사용(backend datasource 레이어):
    from intervention_mask import exclude_intervened, load_intervened_ids
    df_train = exclude_intervened(df, load_intervened_ids())
"""
from __future__ import annotations

import pandas as pd

from merge_intervention_scores import IV_PATH

ID_COL = "borrower_id"


def load_intervened_ids(iv_path=IV_PATH) -> set[str]:
    """intervention_cases.csv → 개입받은 차주 ID 집합. 파일 없으면 빈 집합(개입 0건)."""
    try:
        iv = pd.read_csv(iv_path, encoding="utf-8-sig", dtype=str)
    except FileNotFoundError:
        return set()
    if ID_COL not in iv.columns:
        return set()
    return set(iv[ID_COL].dropna().astype(str))


def exclude_intervened(df: pd.DataFrame, intervened_ids: set[str]) -> pd.DataFrame:
    """학습 프레임에서 개입받은 차주 행 전부 제거한 새 DataFrame(원본 불변).

    borrower_id 컬럼이 없으면 무수정 반환(합성 스냅샷 등 개입과 무관한 프레임).
    반환 프레임의 attrs["masked_rows"]에 제거 행수 기록(관측/로그용, 판정 아님).
    """
    if ID_COL not in df.columns or not intervened_ids:
        out = df.copy()
        out.attrs["masked_rows"] = 0
        return out
    keep = ~df[ID_COL].astype(str).isin(intervened_ids)
    out = df[keep].reset_index(drop=True)
    out.attrs["masked_rows"] = int((~keep).sum())
    return out
