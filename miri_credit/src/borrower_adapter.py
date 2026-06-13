"""
borrower_adapter — 김설빈 차주 데이터(화면 라벨 표기) → 모델 학습어휘로 정규화.

배경:
- 김설빈 CSV는 고객앱 와이어프레임 라벨(`골목`, `한식`)과 `closure_rate_pct` 컬럼명을 쓴다.
- 모델 인코더는 서울 상권분석 원본 표기(`골목상권`, `한식음식점`)와 `area_closure_rate_pct`로
  fit돼 있다(synthetic_data가 서울 벤치마크를 조인하며 그 표기를 따름).
- 둘 다 정당한 표기 → 한쪽을 재학습으로 바꾸지 않고 **입력 경계에서 1:1 매핑**으로 흡수한다.
  (이재용 고정규칙: 변수셋·모델 로직 동결. 이 모듈은 model.py를 건드리지 않는다.)

사용처: 김설빈 CSV를 ScoreService.feature_store로 넣기 전 1회 적용.
    df = adapt_frame(pd.read_csv("heroes_timeseries.csv"))
    svc = ScoreService.load_model(art, feature_store=df)

주의:
- ⚠️ 실데이터 raw→피처 파이프라인(preprocess_raw, CLAUDE.md TODO)과 다르다. 여긴 표기 정규화 전용.
- 매핑 테이블에 없는 값은 원본 유지 → 학습어휘 밖이면 ScoreService._warn_unseen_categories가 경고.
- idempotent: 이미 학습어휘인 값(`골목상권`)은 매핑 키에 없어 그대로 통과 → 중복 적용 안전.
- 리뷰 rv_* 5종 결측 시 0.0 채움(28피처 정합) — 리뷰 없는 portfolio 차주도 모델 채점 가능.
"""
from __future__ import annotations

import pandas as pd

# 김설빈 컬럼명 → 모델 FEATURE_COLS
COLUMN_RENAME = {
    "closure_rate_pct": "area_closure_rate_pct",
}

# 리뷰 신호 5종(model.FEATURE_COLS rv_*, 28피처). 리뷰 없는 차주(portfolio 등)는 컬럼이 없으므로
#   adapt_frame에서 0.0(신호 없음)으로 채워 28피처 모델 채점이 항상 가능하게 한다.
REVIEW_SIGNAL_COLS = ["rv_quality_decline", "rv_portion_menu_shrink", "rv_low_traffic",
                      "rv_competition", "rv_positive_revisit"]

# area_type: 화면 라벨 → 서울 상권 원본 표기(model 인코더 어휘)
AREA_TYPE_MAP = {
    "골목": "골목상권",
    "관광": "관광특구",
    "발달": "발달상권",
    "전통": "전통시장",
}

# food_subtype: 화면 라벨 → 서울 상권 업종 표기(model 인코더 어휘)
FOOD_SUBTYPE_MAP = {
    "한식": "한식음식점",
    "중식": "중식음식점",
    "일식": "일식음식점",
    "양식": "양식음식점",
    "패스트푸드": "패스트푸드점",
    "분식": "분식전문점",
    "커피음료": "커피-음료",
    "치킨": "치킨전문점",
    "호프간이주점": "호프-간이주점",
}


def adapt_frame(df: pd.DataFrame) -> pd.DataFrame:
    """김설빈 표기 DataFrame을 모델 입력 스키마로 정규화한 새 DataFrame 반환(원본 불변)."""
    out = df.rename(columns=COLUMN_RENAME)
    if "area_type" in out.columns:
        out["area_type"] = out["area_type"].map(lambda v: AREA_TYPE_MAP.get(v, v))
    if "food_subtype" in out.columns:
        out["food_subtype"] = out["food_subtype"].map(lambda v: FOOD_SUBTYPE_MAP.get(v, v))
    # 리뷰 신호 rv_* 결측 차주 = 신호 없음 → 0.0 채움(28피처 정합). 이미 있으면(_plus) 보존.
    for rc in REVIEW_SIGNAL_COLS:
        if rc not in out.columns:
            out[rc] = 0.0
    return out
