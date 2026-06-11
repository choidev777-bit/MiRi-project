"""데이터소스 seam (STAGE 5) — 재학습 입력을 Protocol 뒤에 숨긴다.

★핵심 추상화(RAG VectorStore Protocol과 동일 철학): 재학습 코드(retrain.py)는 '데이터가
어디서 오는지' 모른다. `DataSource.load_training_frame()`만 안다 →
  · 예선 = FixedSnapshotSource (이재용 고정 학습 CSV = synthetic_food_jeonbuk_jeonnam_proxy)
  · 본선 = RealDataConnectorSource (여신협회·홈택스·마이데이터 커넥터 — 미구현 stub)
교체 시 retrain/compare/service 코드는 **무수정**(seam만 바꾼다).

⚠️ 점수로직·피처셋은 동결. seam이 바꾸는 건 '수집 출처'뿐(miri_credit CLAUDE.md 실데이터 전환 원칙).
"""
from __future__ import annotations

import logging
from typing import Protocol, runtime_checkable

import pandas as pd

from app import config
from app import miri_credit_bridge as mc

logger = logging.getLogger("miri.improve.datasource")


@runtime_checkable
class DataSource(Protocol):
    """재학습 입력 프레임 공급원. 본선 교체 지점(이 Protocol만 구현하면 됨)."""

    name: str

    def available(self) -> bool: ...

    def load_training_frame(self, *, sample_n: int | None = None) -> pd.DataFrame:
        """모델 학습 스키마(FEATURE_COLS + target 컬럼)를 갖춘 DataFrame 반환."""
        ...


class FixedSnapshotSource:
    """예선 고정 스냅샷 — 이재용 `model.load_dataset()`(고정 CSV)을 그대로 재사용.

    '한 번 생성→파일 고정→매 학습 같은 파일'(model.load_dataset 표준 구조)을 seam으로 노출.
    sample_n으로 표본 축소(빠른 데모/테스트) — 행 샘플링일 뿐 피처·타깃 스키마는 불변.
    """

    name = "fixed"

    def available(self) -> bool:
        return mc.model.DATA_PATH.exists()

    def load_training_frame(self, *, sample_n: int | None = None) -> pd.DataFrame:
        df = mc.model.load_dataset(regenerate=False)
        if sample_n and sample_n < len(df):
            # 재현성 고정(random_state=42 — model.py LGB_PARAMS와 동일 시드 철학).
            df = df.sample(n=sample_n, random_state=42).reset_index(drop=True)
        return df


class RealDataConnectorSource:
    """본선 실데이터 커넥터 — seam placeholder. 연결 전 호출 시 명확히 NotImplemented.

    실데이터 전환(여신협회 통합조회·홈택스·배달정산·공공 마이데이터)은 동일 스키마로 이 메서드만
    구현하면 retrain/compare/service가 무수정 동작한다(miri_credit `preprocess_raw.py` 골격 연계).
    """

    name = "real"

    def available(self) -> bool:
        return False

    def load_training_frame(self, *, sample_n: int | None = None) -> pd.DataFrame:
        raise NotImplementedError(
            "본선 실데이터 커넥터 미구현(seam placeholder). 여신협회·홈택스·마이데이터 연동 후 "
            "동일 스키마 DataFrame을 반환하도록 구현하면 재학습 배관이 무수정 동작한다."
        )


def get_source(name: str | None = None) -> DataSource:
    """config.IMPROVE_DATA_SOURCE(또는 인자)로 seam 선택. 기본 fixed(예선)."""
    name = (name or config.IMPROVE_DATA_SOURCE).lower()
    if name == "real":
        return RealDataConnectorSource()
    if name != "fixed":
        logger.warning("알 수 없는 데이터소스 '%s' → fixed 폴백", name)
    return FixedSnapshotSource()
