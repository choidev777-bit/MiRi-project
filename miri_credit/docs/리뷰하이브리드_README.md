# 리뷰 하이브리드 (방식 A) — 비정형 리뷰 → 정형 신호 피처 README

> 작성: 2026-06-10 · 브랜치: `data/heroes-reviews-hybrid`
> 정형 LightGBM 모델에 **비정형 리뷰 신호 5종**을 추가하는 하이브리드(방식 A) 파이프라인 문서.
> 관련: [`미리_모델링요약.md`](미리_모델링요약.md) · [`데이터설계_근거.md`](데이터설계_근거.md)

---

## 1. 한 줄 요약

리뷰 텍스트(비정형)를 **LLM이 설명가능한 정형 신호 5개**로 변환 → 기존 23피처에 concat(23→28피처) → **LightGBM + SHAP 구조 그대로**.
임베딩(블랙박스)이 아니라 **명시적·감사가능한 신호**만 뽑아 금융 설명가능성을 보존한다. (기능명세 ⑤ 도구의 비정형 확장)

```
리뷰 텍스트 ──[review_llm_extract.py] LLM──▶ 5신호(0/1)
            ──[review_features.py] 월별 집계──▶ rv_* 5피처(0~1)
            ──concat──▶ 23피처 + rv_* 5 = 28피처 ──▶ LightGBM 멀티호라이즌 + SHAP
```

---

## 2. 추가된 파일

| 파일 | 역할 |
|------|------|
| `data/borrowers/heroes_reviews.csv` | 합성 리뷰 **208건** (입력) — 5사업장·별점·플랫폼·24개월 시간축, 분위기=위기/회복 아크 반영 |
| `data/borrowers/heroes_reviews_signals.csv` | 리뷰별 **5신호 0/1** — LLM 추출 타깃(=PoC 정답라벨) |
| `data/borrowers/heroes_timeseries_plus.csv` | 24개월 시계열 + **`rv_*` 5컬럼** (월별 직전3개월 평균) |
| `miri_credit/src/review_features.py` | 신호 → 월별 피처 집계·병합 (결정적) |
| `miri_credit/src/review_llm_extract.py` | LLM 추출기 (Pydantic-AI, 운영 컴포넌트) |

---

## 3. 신규 피처 5종 (`rv_*`)

| 피처명 | 의미 | 방향 | 위기유형 매핑 | 강하게 뜨는 히어로 |
|--------|------|------|---------------|-------------------|
| `rv_quality_decline` | 맛·품질 저하('예전 같지 않다') | 위험↑ | 매출위기 | 001 |
| `rv_portion_menu_shrink` | 양 줄음·반찬/메뉴 축소·재료 아낌 | 위험↑ | **현금경색** | 001 |
| `rv_low_traffic` | 손님 없음·한산·입지/주차 불편 | 위험↑ | 매출위기 | 002 |
| `rv_competition` | 근처 신규/경쟁점·대체 언급 | 위험↑ | 입지위기 | **003** ⭐ |
| `rv_positive_revisit` | 호평·재방문·단골·웨이팅 | 완화↓ | (미매핑·완화신호) | 005·회복기 전원 |

> ⭐ `rv_competition`은 구조화 데이터가 A로 찍는 003(경쟁심화 B 의도)을 **리뷰가 B 신호로 포착**하는 대표 케이스.
> 004(부채과다)는 5신호가 거의 0 → **텍스트는 *재무위기*를 못 잡는다**는 한계를 정직하게 드러내는 대조군.

---

## 4. 피처 계산 규칙 (`review_features.py`)

- 각 `(차주, as_of_month)`에 대해 **직전 3개월 윈도우 `[m-2 .. m]`** 리뷰의 각 신호 **평균(0~1)** 을 피처값으로.
  - 24개월 스냅샷 윈도우 설계와 정합 + 희소월 평활.
  - 윈도우 내 리뷰 0건 → **0.0**. 002 `pre_open`(개업 전) 월 → 자동 0.0.
- **추가 피처는 5개로 고정** — 리뷰가 208건이든 1000건이든 피처 수 불변(피처 폭발 없음).

---

## 5. ⭐ 모델링에 반영해야 할 변경 (코드 레벨)

> 현재 PoC는 데이터·집계까지만 완성. **실제 모델이 이 피처를 쓰게 하려면** 아래를 반영해야 한다.

### 5.1 `miri_credit/src/model.py`

**(a) `FEATURE_COLS`에 5개 추가** — 모델 입력 피처 등록:
```python
FEATURE_COLS = [
    ... 기존 23개 ...,
    # 리뷰 신호(방식 A) — review_features.py 산출, 월별 직전3개월 평균(0~1)
    "rv_quality_decline", "rv_portion_menu_shrink", "rv_low_traffic",
    "rv_competition", "rv_positive_revisit",
]
```
> `CATEGORICAL_COLS`는 **변경 없음** (rv_*는 연속 숫자형).

**(b) `REASON_TEMPLATES`에 추가** — 직원용 위험사유(SHAP) 자연어:
```python
REASON_TEMPLATES = {
    ...,
    "rv_quality_decline":    "리뷰: 품질 저하 신호",
    "rv_portion_menu_shrink":"리뷰: 양·메뉴 축소(현금경색 신호)",
    "rv_low_traffic":        "리뷰: 집객 부진 신호",
    "rv_competition":        "리뷰: 경쟁 심화 신호",
}
```

**(c) `MITIGANT_LABELS`에 추가** — 완화요인 전용 문구:
```python
MITIGANT_LABELS = {
    ...,
    "rv_positive_revisit": "리뷰 호평·재방문(긍정)",
}
```
> `rv_positive_revisit`은 위험을 낮추는 신호 → 위험사유가 아닌 **완화요인**으로만 표시.

### 5.2 `miri_credit/src/crisis_type.py`

**`FEATURE_TO_CRISIS`에 매핑 추가** — 리뷰 신호가 SHAP→위기유형 결정규칙에 같이 들어가 E3/E4와 정합:
```python
FEATURE_TO_CRISIS = {
    ...,
    "rv_portion_menu_shrink": "현금경색",
    "rv_quality_decline":     "매출위기",
    "rv_low_traffic":         "매출위기",
    "rv_competition":         "입지위기",
    # rv_positive_revisit 은 +기여(위험↑)가 아니므로 매핑하지 않음(완화신호)
}
```

### 5.3 학습 / 스코어링 데이터 경로

| 대상 | 조치 |
|------|------|
| 히어로 데모(5명) | 입력을 `heroes_timeseries_plus.csv`(rv_* 포함)로 교체 |
| **학습셋 5000건** | ⚠️ 현재 `synthetic_food_jeonbuk_jeonnam_proxy.csv`에 rv_* 없음 → **학습 불가**. (아래 6 참조) |
| 결측 처리 | rv_* 없는 행은 **0.0**으로 채움(리뷰 없음=신호 없음). LightGBM은 0/결측에 견고 |

### 5.4 통합 체크리스트

- [x] `model.FEATURE_COLS` +5 (Phase 0·2)
- [x] `model.REASON_TEMPLATES` +4 (위험사유) (Phase 2)
- [x] `model.MITIGANT_LABELS` +1 (완화, positive_revisit) (Phase 2)
- [x] `crisis_type.FEATURE_TO_CRISIS` +4 (Phase 2)
- [x] 학습셋 5000건에 rv_* 생성(잠재 파생, D7 modest) → 재학습 (Phase 3)
- [x] AUC 비교: 23피처(baseline 0.733) vs 28피처(hybrid 0.755, +0.02 보조 기여)
- [x] E3 SHAP·E4 개입안에서 rv_* 사유 노출 확인 (박진철 위기월 rv_portion SHAP #2, 어댑터 payload "리뷰: 양·메뉴 축소")

---

## 6. ⚠️ 스코프 & 한계

- **(2026-06-13 갱신) 5000건 합성에 rv_* 반영 완료** → 모델은 **28피처로 재학습**됨(D2). rv_*는 기존 잠재
  위기변수에서 파생(D7 modest)이라 보조 기여 수준. AUC 검증(23 vs 28): 12m 0.733→0.755(+0.02 소폭). 실데이터
  전환 시 리뷰 텍스트 수집 경로(아래 데이터 접근) 확보가 과제.
- **데이터 접근(법적):** 리뷰 텍스트는 별점급락과 동일하게 **무단 크롤링 불가** → 배민·요기요 제휴/본인동의 필요(본선·실서비스). 예선은 합성으로 흉내.
- **조작 가능성·공정성:** 리뷰는 조작·리뷰테러 가능 → 신용판정 가중치는 보수적으로. 지역·인구 편향 점검 필요(`SUPPRESS_FEATURES` 철학과 정합).

---

## 7. 실행 방법

```bash
# 1) 리뷰 신호 → 월별 피처 집계·병합 (결정적, API 불필요)
uv run python miri_credit/src/review_features.py
#   → data/borrowers/heroes_timeseries_plus.csv 생성

# 2) (운영) LLM 추출기로 리뷰→신호 재현 — API 필요
export ANTHROPIC_API_KEY=...   # MIRI_LLM_MODEL 로 모델 id 지정 가능
uv run python miri_credit/src/review_llm_extract.py
#   → heroes_reviews_signals_llm.csv (정답라벨과 비교해 추출 정확도 검증)
```

---

## 8. 검증된 결과 (아크 정렬)

| 히어로 | 신호 추세 | 해석 |
|--------|----------|------|
| 001 (D, 현금경색) | `rv_portion_menu_shrink` 악화기 0.67↑ → 회복기 0 / `rv_positive_revisit` 정반대 | 구조화 위기아크와 일치 |
| 003 (B, 경쟁) | `rv_competition` 2025-08~11 0.86↑ | 모델 A를 리뷰가 **B로 포착** ⭐ |
| 004 (D, 부채) | 위험신호 전부 0 | 텍스트는 재무위기 못 잡음(대조) |

---

## 9. 확정 결정 #1과의 관계

기능명세 **결정 #1**: *리뷰 감성분석(④) 완전 삭제, '별점 급락(숫자)'만 사용.*
본 작업은 **단순 감성/리뷰수(예측력 없음)를 되살리는 게 아니라**, 숫자가 못 잡는 **구체적 선행지표**(양/메뉴 축소·경쟁언급 등)를 설명가능한 신호로 뽑는 **발전적 재해석**이다.
→ 정식 채택 전 **팀 재검토 안건**이며, 6의 한계(데이터·공정성·AUC 입증)를 통과해야 한다.
