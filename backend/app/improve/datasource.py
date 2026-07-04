"""데이터소스 seam (STAGE 5) — 재학습 입력을 Protocol 뒤에 숨긴다.

★핵심 추상화(RAG VectorStore Protocol과 동일 철학): 재학습 코드(retrain.py)는 '데이터가
어디서 오는지' 모른다. `DataSource.load_training_frame()`만 안다 →
  · 예선 = FixedSnapshotSource (이재용 고정 학습 CSV = synthetic_food_jeonbuk_jeonnam_proxy)
  · 본선 = RealDataConnectorSource (label_store 성숙 라벨 + 개입 마스킹 — 2026-07 구현)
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
    """본선 실데이터 커넥터 — 라벨 적재소(label_store) 성숙분 + 개입 마스킹(인과 분리).

    적재(쓰기)는 수집 파이프라인이 이재용 `label_store.append_snapshots/ingest_outcomes`로
    수행하고(여신협회·홈택스·마이데이터 → preprocess_raw → 스냅샷), 본 소스는 그 적재분을
    **성숙 라벨(t+12M 경과)만** 읽어 학습 프레임으로 공급한다(개선루프 1 ③라벨 적재기).
    공급 직전 개입받은 차주를 제외한다(①인과 분리 — 개입 성공이 경보를 무디게 하는
    treatment leakage 차단, intervention_mask 재사용).
    """

    name = "real"

    def available(self) -> bool:
        return (config.LABEL_STORE_DIR / "snapshots.csv").exists()

    def load_training_frame(self, *, sample_n: int | None = None) -> pd.DataFrame:
        import pandas as _pd

        today = _pd.Timestamp.now().strftime("%Y-%m")
        labeled = mc.label_store.mature(config.LABEL_STORE_DIR, today=today)
        if labeled.empty:
            raise RuntimeError(
                f"라벨 적재소에 성숙(t+12M 경과) 학습행이 없음: {config.LABEL_STORE_DIR} — "
                "label_store.append_snapshots/ingest_outcomes로 적재 후 성숙을 기다려야 한다."
            )
        masked = mc.intervention_mask.exclude_intervened(
            labeled, mc.intervention_mask.load_intervened_ids()
        )
        if masked.attrs.get("masked_rows"):
            logger.info("개입 차주 마스킹(인과 분리): %d행 제외", masked.attrs["masked_rows"])
        if sample_n and sample_n < len(masked):
            masked = masked.sample(n=sample_n, random_state=42).reset_index(drop=True)
        return masked


class FrameSource:
    """메모리 프레임을 그대로 공급하는 DataSource — 게이트용 홀드아웃 분리 후 재학습에 사용."""

    def __init__(self, frame: pd.DataFrame, name: str = "frame"):
        self._frame = frame
        self.name = name

    def available(self) -> bool:
        return not self._frame.empty

    def load_training_frame(self, *, sample_n: int | None = None) -> pd.DataFrame:
        df = self._frame
        if sample_n and sample_n < len(df):
            df = df.sample(n=sample_n, random_state=42).reset_index(drop=True)
        return df


def get_source(name: str | None = None) -> DataSource:
    """config.IMPROVE_DATA_SOURCE(또는 인자)로 seam 선택. 기본 fixed(예선)."""
    name = (name or config.IMPROVE_DATA_SOURCE).lower()
    if name == "real":
        return RealDataConnectorSource()
    if name != "fixed":
        logger.warning("알 수 없는 데이터소스 '%s' → fixed 폴백", name)
    return FixedSnapshotSource()
