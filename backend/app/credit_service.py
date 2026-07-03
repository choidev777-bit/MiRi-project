"""ScoreService 상주 로드 + 앵커월 고정 피처스토어.

설계(score_service.py 주석 정합):
- 모델·인코더는 **프로세스 기동 시 1회** load_model로 메모리 상주(요청마다 로드 금지).
- 피처스토어 = 김설빈 heroes 시계열 → borrower_adapter로 모델 어휘 정규화
  (컬럼명·범주값: `closure_rate_pct→area_closure_rate_pct`, `골목→골목상권` 등).
- 앵커월(2026-02) **이후 행을 잘라** ScoreService._lookup이 앵커월을 '최신(서빙)'으로
  선택하게 한다 = 데모 today 고정. (미래월을 남기면 서빙이 미래를 최신으로 봄)
"""
from __future__ import annotations

import logging

import pandas as pd

from app import config
from app import miri_credit_bridge as mc

logger = logging.getLogger("miri.credit")


def load_feature_store(
    csv_path=None, anchor_month: str | None = None
) -> pd.DataFrame:
    """heroes 시계열 CSV → 모델 어휘 정규화 → 앵커월 이하로 절단한 피처스토어."""
    csv_path = csv_path or config.FEATURE_STORE_CSV
    anchor_month = anchor_month if anchor_month is not None else config.ANCHOR_MONTH

    df = pd.read_csv(csv_path)
    df = mc.borrower_adapter.adapt_frame(df)

    if anchor_month and "as_of_month" in df.columns:
        before = len(df)
        # YYYY-MM 파싱 후 비교(문자열 '2026-2'>'2026-12' 오선택 방지 — score_service와 동일 방어)
        key = pd.to_datetime(df["as_of_month"], format="%Y-%m", errors="coerce")
        anchor = pd.to_datetime(anchor_month, format="%Y-%m")
        df = df[key <= anchor].copy()
        logger.info(
            "피처스토어 앵커월 %s 고정: %d→%d행 (차주 %d명)",
            anchor_month,
            before,
            len(df),
            df["borrower_id"].nunique() if "borrower_id" in df.columns else -1,
        )
    return df


def load_portfolio_features(csv_path=None, exclude_ids: set[str] | None = None) -> pd.DataFrame:
    """포트폴리오 단일 스냅샷(B-PORT-xxx) → 모델 어휘 정규화 DataFrame.

    heroes 시계열과 달리 **앵커월 절단을 하지 않는다**(포트폴리오는 단일 스냅샷이라 그 시점이 곧
    '최신'). exclude_ids(heroes)는 제외 — portfolio_dummy가 heroes도 2026-06 행으로 포함하므로,
    이를 합치면 _lookup이 박진철을 2026-06(회복)으로 잡아 앵커(2025-10 D피크)가 깨진다.
    """
    csv_path = csv_path or config.PORTFOLIO_CSV
    df = pd.read_csv(csv_path)
    df = mc.borrower_adapter.adapt_frame(df)
    if exclude_ids and "borrower_id" in df.columns:
        df = df[~df["borrower_id"].astype(str).isin(exclude_ids)].copy()
    return df


def build_score_service() -> "mc.ScoreService":
    """아티팩트 로드 + (heroes 앵커월 + 포트폴리오 스냅샷) 피처스토어 결합한 ScoreService(상주).

    상세/추천 라이브 경로를 **전 차주(heroes 5 + 포트폴리오 90+)에서 동작**시키려고 둘을 합친다
    (docs/ARCHITECTURE.md: 목록=배치 서빙, 상세=실시간). heroes는 데모 서사상 앵커월(2025-10)에
    고정, 포트폴리오는 각자의 단일 스냅샷(2026-06)에서 산출 — borrower_id로 분기되어 상호 무영향.
    """
    if not config.ARTIFACTS_DIR.exists():
        raise FileNotFoundError(
            f"모델 아티팩트 없음: {config.ARTIFACTS_DIR}\n"
            "  → miri_credit에서 `uv run python src/build_artifacts.py` 먼저 실행"
            " (artifacts/는 gitignore라 재생성 필요)."
        )
    heroes = load_feature_store()
    hero_ids = set(heroes["borrower_id"].astype(str)) if "borrower_id" in heroes.columns else set()
    portfolio = load_portfolio_features(exclude_ids=hero_ids)
    store = pd.concat([heroes, portfolio], ignore_index=True)
    logger.info(
        "피처스토어 결합: heroes %d행(%d명) + 포트폴리오 %d행 = %d행(%d명)",
        len(heroes), len(hero_ids), len(portfolio), len(store),
        store["borrower_id"].nunique() if "borrower_id" in store.columns else -1,
    )
    svc = mc.ScoreService.load_model(config.ARTIFACTS_DIR, feature_store=store)
    logger.info("ScoreService 상주 로드 완료 (artifacts=%s)", config.ARTIFACTS_DIR)
    return svc
