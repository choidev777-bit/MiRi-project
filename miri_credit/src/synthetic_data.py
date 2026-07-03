"""
미리(Miri) 조기경보 스코어(EWS) — 전북·전남 요식업 소상공인 합성데이터 생성기
※ 서울 상권분석서비스 공개데이터를 전북·전남 상권 모수의 proxy 벤치마크로 사용.
※ 명칭 주의: '신용등급/신용평가' 아님. 은행 공식 신용모델의 '보완' 위험점수.
- 비금융(운영·수요 대안데이터) + JB 주계좌 기반 금융데이터(보조) 컨셉
- 타겟: default_3m/6m/12m (12개월 내 '60일+ 연체' 발생 시점 기준, 카카오뱅크 논문 표준)

[실증 리서치 반영 요약 (2026-06)]
  * 리뷰 평점: 절대값은 예측력 약함(개·폐업 분포 동일). 단 '급락(레짐 시프트)'은 신호
    → delivery_rating_drop (Yelp/UMD + 미리 설계)
  * 프랜차이즈: 단일 최강 비금융 예측변수 → is_franchise (Yelp/UMD)
  * 경쟁 밀집도: 동종(+집적효과)/이종(-과포화) 분리 (서울 요식업 생존분석)
  * 자동이체 실패·계좌평잔: 대안데이터 중 AUC 1·2위 (카뱅 논문)
    → v4: 자동이체 '실패율'(실패 시도) 대신 '고정비 미납'(확정 미납)으로 관측치 교체
  * 다중채무: 대출 5건+ → 1년 내 연체·폐업 20~30% (출처보류) → loan_count 임계 인과

[v4 변경 요약]
  - 제거: sales_cv(매출변동계수), recurring_transfer_fail_rate(자동이체실패율),
          review_count·review_count_relative(리뷰수) + 잠재변수 cv_instability
  - 추가: fixed_cost_arrears_count(고정비 미납), delivery_rating_drop_flag/mag(별점 급락),
          hiring_post_freq_12m(알바 공고 빈도) + 잠재변수 ops_health(운영 건전성)
  - 인과: loan_count >= 5 다중채무 임계위험 부여(기존 무영향)

[proxy 변경 요약 (2026-06-07)]
  - 대상 차주/표시 지역은 전북·전남으로 유지.
  - 전북·전남에는 서울처럼 정리된 상권분석 공개데이터가 부족하므로, 서울 상권분석 실데이터 모수를
        전북·전남 상권 구조의 proxy 벤치마크로 사용(매출 base·업종배수·프랜차이즈율·폐업률).
  - v6: 벤치마크 자동 주입 — build_seoul_dataset.build_benchmark()의 (area_type×업종)
        모수표를 읽어 주입. sales_vs_area_pct 기준을 실데이터 벤치마크 median 대비로 전환.
  - v7 자치구 벤치마크는 서울 city와 맞을 때만 사용. 전북·전남 city는 (area_type×업종) 벤치마크로 폴백.
  ※ 부실 인과(가중치)·잠재변수 구조는 v4 이래 불변. 바뀐 것은 지역 라벨과 매출/상권 모수 주입 방식.

[숫자 근거 표기 규약]
  [실증]  = 리서치/논문에서 방향·크기 확인된 값
  [통계]  = 공개 통계(생존율·폐업률 등) 근사
  [설계]  = 합성데이터가 '학습 가능한 신호'를 갖도록 임의 설정한 튜닝값
  [가설]  = 팀 가설(미검증). 실데이터 확보 후 검증 대상
            (실데이터 학습 시 모델이 재추정하므로 절대값보다 '부호·상대크기'가 중요)
  ※ 가중치 단위는 모두 '로지스틱 score(로그오즈) 가산점'. +면 부실↑, -면 부실↓.
"""
import numpy as np
import pandas as pd
from pathlib import Path
from dataclasses import dataclass

SEED = 42
rng = np.random.default_rng(SEED)

# ── 서울 공개데이터 proxy 벤치마크 주입 ─────────────────────────────────
# build_seoul_dataset.build_benchmark() 산출물. (area_type × 업종)별 서울 실측 모수.
#   전북·전남 공개 상권데이터 공백을 메우기 위한 proxy로 사용한다.
#   있으면: 매출 base·프랜차이즈율·폐업률을 proxy 실측으로, sales_vs_area_pct를 proxy 평균 대비로.
#   없으면: 아래 _FALLBACK_* 하드코딩값 사용.
_PROC = Path(__file__).resolve().parent.parent / "data" / "processed"
BENCHMARK_PATH = _PROC / "seoul_benchmark.csv"        # (area_type × 업종)
BENCHMARK_GU_PATH = _PROC / "seoul_benchmark_gu.csv"  # (자치구 × 업종) ⭐ v7
# ── 전북·전남 실주소·밀집도 위치풀 (build_jeonla_locations.py 산출) ──
#   census 65k에서 업소수 비율대로 뽑은 5000개 실업소 위치 + 반경500m 9업종별 근접 업소수.
#   차주 city 배정 + 밀집도(same/diff)를 '실측'으로 주입. 없으면 city 균등추출 + Poisson 폴백.
LOCATION_POOL_PATH = _PROC / "jeonla_borrower_locations.csv"
# synthetic 업종명 → 위치풀 밀집도 컬럼 키 (build_jeonla_locations.SUBTYPE_CAT와 동일)
_SUBTYPE_DENSITY_KEY = {
    "한식음식점": "han", "중식음식점": "jung", "일식음식점": "il", "양식음식점": "yang",
    "패스트푸드점": "fast", "분식전문점": "bunsik", "커피-음료": "coffee",
    "치킨전문점": "chicken", "호프-간이주점": "hof",
}


def _load_location_pool():
    if not LOCATION_POOL_PATH.exists():
        print(f"[경고] 위치풀 없음({LOCATION_POOL_PATH.name}) → city 균등추출 + Poisson 밀집도 폴백. "
              f"실측 주입하려면 'uv run python src/build_jeonla_census.py' 후 "
              f"'uv run python src/build_jeonla_locations.py' 실행.")
        return None
    df = pd.read_csv(LOCATION_POOL_PATH, encoding="utf-8-sig")
    print(f"[위치풀] 실측 주입: {len(df)}개 실업소 위치 (업소수 비율 배정 + 반경500m 밀집도)")
    return df


LOCATION_POOL = _load_location_pool()


def _load_benchmark():
    if not BENCHMARK_PATH.exists():
        print(f"[경고] 벤치마크 없음({BENCHMARK_PATH.name}) → 하드코딩 모수로 폴백. "
              f"실측 주입하려면 'uv run python src/build_seoul_dataset.py' 먼저 실행.")
        return None
    bm = pd.read_csv(BENCHMARK_PATH, encoding="utf-8-sig")
    table = {(r.area_type, r.food_subtype): r for r in bm.itertuples()}
    closure_by_area = bm.groupby("area_type")["closure_rate_pct"].mean().to_dict()
    sales_by_sub = bm.groupby("food_subtype")["monthly_sales_10k_med"].median().to_dict()  # 최종 폴백
    fr_by_sub = bm.groupby("food_subtype")["franchise_rate"].median().to_dict()

    # ⭐ (자치구×업종) 테이블 — '진짜 동네평균'. 있으면 매출 base·상대매출 기준으로 우선 사용.
    gu_table = {}
    if BENCHMARK_GU_PATH.exists():
        gu = pd.read_csv(BENCHMARK_GU_PATH, encoding="utf-8-sig")
        gu_table = {(r.city, r.food_subtype): r for r in gu.itertuples()}
        print(f"[벤치마크] 실측 주입: (area_type×업종) {len(table)}셀 + (자치구×업종) {len(gu_table)}셀 로드")
    else:
        print(f"[벤치마크] 실측 주입: (area_type×업종) {len(table)}셀 (자치구 벤치마크 없음 → area_type 기준)")
    return {"table": table, "gu_table": gu_table, "closure_by_area": closure_by_area,
            "sales_by_sub": sales_by_sub, "fr_by_sub": fr_by_sub}


BM = _load_benchmark()

# 대상: 전북·전남 요식업 차주. 매출/상권 모수는 서울 벤치마크를 proxy로 사용.
JEONBUK_CITIES = [
    "전주시", "군산시", "익산시", "정읍시", "남원시", "김제시",
    "완주군", "진안군", "무주군", "장수군", "임실군", "순창군", "고창군", "부안군",
]
JEONNAM_CITIES = [
    "목포시", "여수시", "순천시", "나주시", "광양시",
    "담양군", "곡성군", "구례군", "고흥군", "보성군", "화순군", "장흥군",
    "강진군", "해남군", "영암군", "무안군", "함평군", "영광군", "장성군",
    "완도군", "진도군", "신안군",
]
PROVINCE_MAP = (
    {c: "전라북도" for c in JEONBUK_CITIES}
    | {c: "전라남도" for c in JEONNAM_CITIES}
)

# 서울 상권분석 벤치마크와 키를 맞추기 위한 9개 요식 업종명.
FOOD_SUBTYPES = [
    "한식음식점", "중식음식점", "일식음식점", "양식음식점", "패스트푸드점",
    "분식전문점", "커피-음료", "치킨전문점", "호프-간이주점",
]
# 상권 구분 (서울 실데이터 상권_구분_코드_명)
AREA_TYPES = ["골목상권", "발달상권", "전통시장", "관광특구"]

# 업종별 프랜차이즈 가맹 비율 [폴백] — 벤치마크(BM) 없을 때만 사용.
#   v6부터는 BM(area_type×업종 실측 franchise_rate)이 우선. 치킨·패스트=가맹지배.
_FALLBACK_FRANCHISE_RATE = {
    "치킨전문점": 0.95, "패스트푸드점": 0.95, "커피-음료": 0.32, "분식전문점": 0.32,
    "일식음식점": 0.18, "중식음식점": 0.15, "한식음식점": 0.15,
    "양식음식점": 0.13, "호프-간이주점": 0.12,
}
# 매출 base(상권구분별, 만원) / 업종배수 [폴백] — BM 없을 때만. v6은 BM 실측 median 우선.
_FALLBACK_SALES_BASE = {"관광특구": 3000, "발달상권": 1988, "전통시장": 1195, "골목상권": 788}
_FALLBACK_SALES_MULT = {
    "한식음식점": 1.0, "일식음식점": 0.82, "중식음식점": 0.80, "패스트푸드점": 0.77,
    "치킨전문점": 0.68, "양식음식점": 0.64, "호프-간이주점": 0.54,
    "분식전문점": 0.48, "커피-음료": 0.32,
}
_FALLBACK_CLOSURE_BASE = {"골목상권": 15, "전통시장": 14, "발달상권": 11, "관광특구": 10}


def _business_age_years():
    """
    업력(년) [통계+설계]
    lognormal(평균1.2, 표준0.8): exp(1.2)≈3.3년에 분포 정점 → 평균 업력 3~4년대.
      근거: 음식점 평균 생존기간 약 3.4년(KCI 자영업 연구)과 정합.
      lognormal 선택 = 신규점 다수 + 장수점 소수의 우편향(右偏) 현실 반영.
    clip(0.1, 30): 개업 직후~30년으로 상·하한 (이상치 방지).
    """
    return np.clip(rng.lognormal(mean=1.2, sigma=0.8, size=1)[0], 0.1, 30.0)


def _monthly_sales_10k(biz_age, area_type, subtype, sales_quality, city=None):
    """
    월 카드정산 입금액 (만원) — JB 주계좌 입금 트랜잭션 프록시. [설계]
    sales_quality(잠재): 같은 상권 평균 대비 이 가게의 상대 매출력.
    → sales_vs_area_pct(상권 대비 상대매출)와 부실위험을 동시에 구동.
    최종값 = base(area_type×업종 실측 median) × age_factor(업력) × noise(품질)
    """
    # 매출 base(만원) — v7: (자치구×업종) 실측 median 우선 → (area_type×업종) → 업종 → 폴백.
    base = _benchmark_sales_base(area_type, subtype, city)
    # 업력 보정 [설계]: 개업 초기 매출이 낮다가 안착하는 곡선.
    #   0.4 + 0.12*업력 → 업력0년=40%, 업력5년=100%로 포화(min 1.0 캡).
    age_factor = min(1.0, 0.4 + biz_age * 0.12)
    # 품질 잡음 [서울실측]: 서울 점포당매출 로그표준 ~1.0(상권격차 큼).
    #   base가 일부 분산 설명 → 잔차 noise σ=0.8로 키움(기존 0.35는 과소).
    noise = np.exp(sales_quality * 0.8)
    return max(100, base * age_factor * noise)  # 하한 100만원


def _benchmark_sales_base(area_type, subtype, city=None):
    """
    매출 base(만원) = '동네평균' 기준값. 계층적 폴백(v7):
      ① (자치구×업종) gu_table  ② (area_type×업종) table  ③ 업종 median  ④ 하드코딩.
    이 값은 _monthly_sales_10k의 생성 base이자 sales_vs_area_pct의 비교 분모(=동네평균).
    """
    if BM is not None:
        if city is not None:
            g = BM["gu_table"].get((city, subtype))
            if g is not None:
                return float(g.monthly_sales_10k_med)
        row = BM["table"].get((area_type, subtype))
        if row is not None:
            return float(row.monthly_sales_10k_med)
        return float(BM["sales_by_sub"].get(subtype, 800))
    return _FALLBACK_SALES_BASE[area_type] * _FALLBACK_SALES_MULT[subtype]


def _sales_growth_rate(biz_age):
    """
    전년 대비 매출 성장률(%) [통계+설계]
    업력이 어릴수록 성장률 변동이 크고 평균도 높다(초기 성장→안착→정체).
      <1년: 평균+15%(±25) 신규 급성장·고변동
      <3년: 평균+5%(±20)
      그 외: 평균0%(±15) 성숙기 정체. 표준편차를 점차 축소해 안정화 반영.
    """
    if biz_age < 1:
        return rng.normal(15, 25)
    elif biz_age < 3:
        return rng.normal(5, 20)
    else:
        return rng.normal(0, 15)


def _is_franchise(subtype, area_type):
    """
    프랜차이즈 가맹 여부 — 사업자등록/간판으로 확보 가능한 비금융 변수.
    v6: 벤치마크 (area_type×업종) 실측 franchise_rate로 베르누이 추출. 폴백은 업종별 하드코딩.
    """
    if BM is not None:
        row = BM["table"].get((area_type, subtype))
        p = float(row.franchise_rate) if row is not None else float(BM["fr_by_sub"].get(subtype, 0.15))
    else:
        p = _FALLBACK_FRANCHISE_RATE[subtype]
    return int(rng.random() < p)


def _category_density(area_type):
    """
    반경 500m 내 음식업소 밀집도 (LOCATION_POOL 없을 때 폴백).
    동종(same: 같은 세부업종) / 이종(diff: 음식 대분류 중 다른 세부업종) 분리.
    실측은 generate()가 LOCATION_POOL(실주소 census)에서 직접 주입하고, 이 함수는
    위치풀 부재 시에만 쓰는 area_type 기반 Poisson 근사(기존 v3 방식).
    Poisson 분포 = '개수 세기' 데이터의 표준 분포(평균=분산).
    """
    # 상권구분별 음식점 평균 수 [설계/서울근사]: 발달·관광 밀집, 골목 희박.
    total_base = {"관광특구": 50, "발달상권": 45, "전통시장": 30, "골목상권": 20}[area_type]
    diff_density = max(0, int(rng.poisson(total_base)))
    same_density = max(0, int(rng.poisson(total_base * 0.18)))
    return same_density, diff_density


def _closure_rate_area(area_type):
    """
    상권 연간 폐업률(%) [통계+설계]
    base: 공단형16>관광14>주거11>상업12>역세권10. 평균 10~16%.
      근거: 전국 음식점 폐업률이 연 10%대라는 통계에 상권 안정성 차등.
      공단형(배후수요 협소)·관광형(계절변동) 높게, 역세권(안정수요) 낮게.
    ±3(정규 표준편차): 같은 상권유형 내 입지 편차.
    v6: 벤치마크 area_type별 실측 폐업률(분기평균) 우선. 폴백은 하드코딩.
    ※ 실측 폐업률은 분기 폐업률이라 절대수준이 낮음(연 누적 아님) — 부호·상대크기만 의미.
    """
    if BM is not None:
        base = float(BM["closure_by_area"].get(area_type, 4.0))
    else:
        base = _FALLBACK_CLOSURE_BASE[area_type]
    return rng.normal(base, 3)


def _delivery_rating_drop(popularity):
    """
    배달앱 별점 급락 (v4 추가) [가설]
    장기 고평점(5.0~4.9) 유지 → 최근 수개월 급락 후 유지(레짐 시프트) 패턴.
    별점 '절대값'은 예측력 없음 → 제거. 단 '수준의 구조적 변화'는 품질·운영 악화 조기신호
      (주방 인력 이탈·식자재 다운그레이드·위생 저하).
    잠재변수 popularity(트래픽/입소문 활성도)와 음의 연동:
      popularity 낮을수록 급락 확률↑ (관심 식어가는 가게가 급락 위험).
      → popularity가 별점급락과 부실위험을 동시 구동(부실 인과는 popularity*0.40로 부여).
    flag: 급락 발생(1/0). mag: 발생 시 하락폭(점, 0.3~1.2). 미발생 시 0.
    데이터 출처(실): 배민·요기요 본인계정 별점 시계열(제휴, 무단크롤링 불가).
    """
    p_drop = float(np.clip(0.12 - popularity * 0.06, 0.02, 0.6))
    if rng.random() < p_drop:
        return 1, round(float(rng.uniform(0.3, 1.2)), 2)
    return 0, 0.0


def _hiring_post_freq(ops_health):
    """
    알바 공고 게시 빈도(최근 12개월) (v4 추가) [가설]
    잦은 채용공고 = 높은 이직률·만성 인력난 = 운영 불안정 프록시.
      근로조건 악화·임금체불·사장 번아웃 → 종업원 이탈 → 서비스질·매출 동반 악화.
    잠재변수 ops_health(운영 건전성)와 음의 연동:
      ops_health 낮을수록 공고 빈도↑. lam = max(0.1, 1.2 - ops_health*0.9).
      정상점(ops_health≈0) 연 1회 안팎, 불안정점(-2σ) 연 3회+ 급증.
      → ops_health가 알바공고와 부실위험을 동시 구동(부실 인과는 ops_health*0.35로 부여).
    clip(0,20): 이상치 상한.
    데이터 출처(실): 공공 마이데이터 고용보험 피보험자격 상실(이직) 건수.
      ※ 알바사이트 크롤링은 약관·평판 리스크로 폐기(2026-06). 변수·로직 동결, 출처만 치환.
    """
    lam = max(0.1, 1.2 - ops_health * 0.9)
    return int(np.clip(rng.poisson(lam), 0, 20))


def _loan_balance_10k(monthly_sales):
    """
    총 대출 잔액(만원) [설계]
    매출 대비 배수 = lognormal(평균1.5,표준0.7) → exp(1.5)≈4.5배에 정점.
      즉 통상 월매출의 3~6배를 대출 보유(우편향). DSR 계산의 분자로 사용.
    """
    ratio = rng.lognormal(mean=1.5, sigma=0.7)
    return monthly_sales * ratio


def _loan_count():
    """
    대출 건수 [설계, v4 조정]
    기존 1~5 균등 → Poisson(2)+1 clip(1,8)로 변경하여 다중채무(5건+) 꼬리를 생성.
      1~5 균등은 5건 초과가 없어 '5건 이상 임계위험'을 데이터에 못 심음.
      Poisson(2)+1: 평균 ~3건, P(5건+)≈14% → 현실적 다중채무 비중.
    부실 인과는 _default_probability의 'loan_count>=5 → +0.6'(계단형)에서 부여.
    """
    return int(np.clip(rng.poisson(2) + 1, 1, 8))


def _overdue_history(base_prob):
    """
    과거 연체 이력 건수 [설계]
    Poisson(평균 = base_prob*3 + 0.1).
      base_prob=0.15 고정 호출 → 평균 0.55건. 대부분 0건, 일부 다건의 현실.
      +0.1 = 무연체자도 최소한의 확률. *3 = 위험군의 연체 빈도 증폭 계수.
    ※ 생성 시 default_prob가 아닌 0.15 고정값으로 호출(연체이력→부실 인과를
       _default_probability의 overdue*0.5 가중치 쪽에서 부여하기 위함).
    """
    lam = base_prob * 3.0 + 0.1
    return int(rng.poisson(lam))


def _avg_account_balance_10k(monthly_sales, bal_health):
    """
    JB 주계좌 평균 잔액(만원) [실증+설계]
    ※ v3 변경: 기존 단일 fin_health가 평잔·자동이체를 동시 구동 → 두 변수가
       사실상 같은 정보라 모델이 이 축에 과의존(SHAP 과대, AUC 낙관). →
       bal_health(평잔 전용)·transfer_health(현금경색 전용) 2개로 분리해 분산.
    근거: 카뱅 논문 '모바일뱅킹(평잔)' 단독 AUC 76.1% = 대안변수 2위.
    base = monthly_sales*0.3 → 통상 월매출의 30%를 계좌에 보유 가정.
    *exp(bal_health*0.5) → 평잔건전성 잠재변수가 평잔을 좌우(건전→평잔↑).
    *uniform(0.6,1.4): 가게별 ±40% 잡음. 하한 5만원.
    """
    base = monthly_sales * 0.3 * np.exp(bal_health * 0.5)
    return max(5, base * rng.uniform(0.6, 1.4))


def _fixed_cost_arrears_count(transfer_health):
    """
    고정비 미납·지연 건수(최근 12개월) (v4 추가) [실증맥락+설계]
    임대료·공과금·4대보험·세금 등 '매출과 무관하게 매달 발생하는 고정비'의
      실제 미납 또는 납기 지연 횟수.
    ※ v4 변경: 기존 recurring_transfer_fail_rate(자동이체 '시도 실패율')를 대체.
       자동이체 실패는 '시도 실패'(일시 잔액부족 포함), 고정비 미납은 '확정 미납·연체'
       → 한 단계 더 진행된 악화. 현금경색의 가장 직접적 증거.
    근거: 카뱅 논문 자동이체(AUC 1위) 맥락의 연장. 고정비는 매출이 줄어도 반드시
      나가므로 미납 = '여력 소진' 신호.
    잠재변수 transfer_health(현금경색 건전성)로 구동:
      lam = max(0.02, 0.3 - transfer_health*0.6). 건전성↓일수록 미납 급증.
    clip(0,8): 이상치 상한.
    데이터 출처(실): JB계좌 임대료·공과금 출금 누락, 4대보험 체납, 지방세 체납.
    """
    lam = max(0.02, 0.3 - transfer_health * 0.6)
    return int(np.clip(rng.poisson(lam), 0, 8))


def _population_trend(city):
    """
    시군 인구 증감률(%/년) [통계+설계]
    근거: 전북·전남은 수도권 유출로 군 단위 인구감소가 심하고, 거점도시는 상대적으로 방어.
      소멸위험 군지역(진안·무주·신안 등): 평균 -2.5%(±0.8).
      거점도시(전주·순천·여수): 평균 +0.5%(±0.5).
      그 외 중소시군: 평균 -1.0%(±0.8).
    상권 수요기반 축소 신호로 부실확률에 간접 반영.
    """
    shrinking = ["진안군", "무주군", "장수군", "임실군", "순창군", "곡성군", "구례군",
                 "고흥군", "보성군", "장흥군", "강진군", "해남군", "진도군", "신안군"]
    if city in shrinking:
        return rng.normal(-2.5, 0.8)
    elif city in ["전주시", "순천시", "여수시"]:
        return rng.normal(0.5, 0.5)
    else:
        return rng.normal(-1.0, 0.8)


def _review_signals(transfer_health, popularity, ops_health, sales_quality, diff_density):
    """리뷰 0/1 신호의 월별평균(0~1) proxy. [D7 modest]
    기존 잠재변수에서 파생 → '리뷰는 같은 distress를 비추는 또 다른 관측'(순환논리 아님).
    v9 희소화: 베이스라인을 낮추고(평균가게 sig≈0.08~0.12) + 임계컷(0.15)으로 정상점은 0.0 강제.
      실제 리뷰는 대부분 달에 해당 언급이 없다(=0) — fixed_cost_arrears(≈71% 0)와 동급 희소성.
      위기점(latent 크게 악화)만 임계를 넘어 신호가 뜬다."""
    def sig(x):
        return float(1.0 / (1.0 + np.exp(-x)))

    def sparse(raw, cutoff=0.15):
        return round(raw, 4) if raw > cutoff else 0.0

    # 음의 latent(=악화)일수록 위험신호↑. 베이스라인 대폭 하향(-0.8~-1.6 → -2.2~-2.6)
    #   + 임계컷으로 평균가게(latent=0)는 거의 전부 0이 되고, 위기점만 신호가 남는다.
    portion = sig(-transfer_health * 1.1 - 2.3) * rng.uniform(0.5, 1.0)   # 현금경색
    quality = sig(-popularity * 0.9 - 2.4) * rng.uniform(0.4, 1.0)        # 매출위기
    traffic = sig(-sales_quality * 0.9 - 2.4) * rng.uniform(0.4, 1.0)     # 매출위기
    compete = sig(min(diff_density, 300) * 0.006 - 2.6) * rng.uniform(0.4, 1.0)  # 입지(과밀)
    revisit = sig(popularity * 1.0 - 2.2) * rng.uniform(0.5, 1.0)         # 완화(긍정)
    return (sparse(quality), sparse(portion), sparse(traffic),
            sparse(compete), sparse(revisit))


def _default_probability(
    biz_age, monthly_sales, sales_growth,
    loan_balance, loan_count, overdue_hist, fixed_cost_arrears, is_franchise,
    same_density, diff_density, popularity, sales_quality,
    bal_health, transfer_health, ops_health, closure_rate, population_trend,
    rv_quality=0.0, rv_portion=0.0, rv_traffic=0.0, rv_compete=0.0, rv_revisit=0.0
):
    """
    부실 확률 = 로지스틱(score). [핵심 함수 — 모든 인과관계가 여기 가중치로 인코딩됨]

    score는 '로그오즈(log-odds) 가산점'. 각 항이 +면 부실확률↑, -면 ↓.
    가중치 크기 = 그 변수가 부실에 미치는 영향력(절대값 클수록 강함).
    [실증]=리서치로 부호·상대크기 확인 / [설계]=신호 학습용 튜닝값 / [가설]=미검증.
    ── 영향력 서열(설계 의도): 프랜차이즈0.85 > 다중채무0.6 ≈ 연체0.5/건
       ≈ 현금경색0.45 ≈ 평잔0.40 ≈ 트래픽0.40 ≈ 고정비0.4/건 > 운영0.35
       > 매출/업력/DSR 단계항(0.2~0.6) > 폐업률·인구(0.02~0.04) > 밀집도(0.008~0.03).
    ※ v4: sales_cv 항 제거. recurring_transfer_fail 관측치 → fixed_cost_arrears 교체
            (transfer_health 잠재 유지). loan_count 다중채무 임계 인과 추가.
            popularity는 별점급락(delivery_rating_drop)의 잠재로 유지.
            ops_health(운영 건전성, 알바공고 잠재) 신규 추가.
    """
    score = 0.0

    # [업력] 신생점일수록 위험 [통계: 음식점 5년 생존율 22.8%, 첫해 폐업률 최고]
    if biz_age < 1:
        score += 0.6      # 1년 미만: 가장 위험한 구간(최대 가산)
    elif biz_age < 2:
        score += 0.3      # 1~2년: 중간 위험
    elif biz_age > 7:
        score -= 0.2      # 7년 초과: 검증된 생존점 → 소폭 경감

    # [매출수준] 절대매출이 낮으면 고정비 못 버팀 [설계]
    if monthly_sales < 500:
        score += 0.5      # 월500만 미만: 생존 임계 이하
    elif monthly_sales < 1000:
        score += 0.2
    elif monthly_sales > 2500:
        score -= 0.3      # 월2500만 초과: 여유

    # [매출성장] 역성장은 수요이탈 신호 [설계]
    if sales_growth < -10:
        score += 0.4      # -10% 이하 급감: 위험
    elif sales_growth > 10:
        score -= 0.2      # +10% 이상 성장: 경감

    # [부채상환부담] DSR = 연부채/연매출. 클수록 위험 [설계]
    #   DSR>3 = 연매출의 3배 초과 부채 → 상환불능 위험 큼.
    dsr = loan_balance / (monthly_sales * 12 + 1)   # +1 = 0division 방지
    if dsr > 3:
        score += 0.6
    elif dsr > 1.5:
        score += 0.3

    # [다중채무] 대출 5건 이상이면 1년 내 연체·폐업 20~30% [실증·출처보류] (v4 추가)
    #   5건 미만은 무영향(0), 임계 이상에서만 점프하는 '계단형' 위험. +0.6.
    if loan_count >= 5:
        score += 0.6

    # [연체이력] 1건당 +0.5 [실증: 과거 연체는 가장 신뢰도 높은 부실 선행지표]
    #   누적이므로 2건이면 +1.0. 단일 변수 중 건당 영향력 최상위.
    score += overdue_hist * 0.5

    # [고정비 미납] 1건당 +0.4 [실증맥락+설계] (v4: 자동이체 실패율 대체 관측치)
    #   확정 미납 = 현금경색 직접 증거. transfer_health 잠재가 arrears를 생성.
    score += fixed_cost_arrears * 0.4

    # [계좌평잔 잠재] [실증: 카뱅 논문 모바일뱅킹 AUC 76.1% = 2위]
    #   v3: 기존 단일 fin_health(0.70)를 평잔·현금경색으로 분리. -면 건전→부실↓.
    score -= bal_health * 0.40
    # [현금경색 건전성 잠재] [실증: 카뱅 논문 자동이체 AUC 77.9% = 1위(최강)]
    #   v4: 관측치가 자동이체실패율 → 고정비미납으로 바뀌었으나 잠재는 유지. 0.45 가중.
    score -= transfer_health * 0.45

    # ── 비금융 실증 차별축 (미리 설계문서 9-1 A·B·C) ──
    # [프랜차이즈] [실증: Yelp/UMD '체인 소속 = 단일 최강 비금융 예측변수']
    #   0.85 = 전체 최대 가중. 가맹(1) → -0.85로 부실확률 대폭 하락.
    score -= is_franchise * 0.85
    # [상권대비 상대매출 잠재] [실증: 미리 문서 9-1 A 최강 차별피처]
    #   0.50. sales_quality가 sales_vs_area_pct와 부실을 동시 구동.
    score -= sales_quality * 0.50
    # [트래픽/평판 잠재] [실증: Yelp 트래픽 = 체인 다음 신호]
    #   0.40. v4: popularity가 review_count → delivery_rating_drop(별점급락)을 구동.
    score -= popularity * 0.40
    # [운영 건전성 잠재] [가설] (v4 추가)
    #   0.35. ops_health가 hiring_post_freq(알바공고 빈도)와 부실을 동시 구동.
    score -= ops_health * 0.35
    # [동종 집적] 같은 업종 모이면 '먹자골목' 집객효과 → 보호 [실증: 약한 +효과]
    #   실측 raw 스케일(동종 0~120대)에 맞춰 캡60, 최대 -0.30 유지(포화 방지·효과 보존).
    score -= min(same_density, 60) * 0.005
    # [이종 과포화] 음식점 전반 과밀 → 한정수요 경쟁 → 위험 [실증: 약한 -효과]
    #   실측 raw 스케일(이종 0~640)에 맞춰 캡300, 최대 +0.48 유지.
    score += min(diff_density, 300) * 0.0016

    # ── 상권·외부 인과 (v3 추가: 기존 노이즈 피처 → 유효 피처화) ──
    # [상권 폐업률] 폐업률 높은 상권일수록 부실↑ [통계: 상권쇠퇴=동반부실]
    #   v6: 기준을 실측 분기폐업률 평균(~3.5%)으로 재보정(기존 10%는 연폐업률 가정).
    #   편차 * 0.03. (부호·상대크기만 의미 — 분기 폐업률이라 절대수준 작음)
    score += (closure_rate - 3.5) * 0.03
    # [인구 추세] 인구감소(음수)일수록 수요기반 축소 → 부실↑ [통계: 인구유출=매출감소]
    #   -population_trend * 0.10. 인구 -2.5%면 +0.25, +0.5%면 -0.05.
    score -= population_trend * 0.10

    # [리뷰 신호 — 하이브리드] 잠재 파생이라 대부분 정보가 중복 → 아주 작은 증분만(D7 modest).
    #   머니샷용 최소 SHAP 확보. rv_portion(현금경색)에 최대 가중, positive_revisit은 완화(-).
    score += rv_portion * 0.15 + rv_quality * 0.10 + rv_traffic * 0.10 + rv_compete * 0.08
    score -= rv_revisit * 0.10

    # 로지스틱 변환: prob = 1/(1+e^-(score-1.5))
    #   -1.5 = 절편(baseline). score=0(평균가게)일 때 prob≈18%로 맞추는 보정값.
    #   → 전체 평균 부실률을 현실적인 30%대로 캘리브레이션.
    prob = 1 / (1 + np.exp(-score + 1.5))
    return float(np.clip(prob, 0.02, 0.98))   # 2~98%로 제한(극단 확률 방지)


def generate(n: int = 5000) -> pd.DataFrame:
    records = []
    all_cities = JEONBUK_CITIES + JEONNAM_CITIES

    # 위치풀 있으면 차주별 실업소 위치를 미리 추출(업소수 비율 배정). 없으면 city 균등추출.
    pool_rows = (LOCATION_POOL.iloc[rng.integers(0, len(LOCATION_POOL), size=n)].reset_index(drop=True)
                 if LOCATION_POOL is not None else None)

    for i in range(n):
        loc = pool_rows.iloc[i] if pool_rows is not None else None
        city = loc["city"] if loc is not None else rng.choice(all_cities)  # 실측=업소수 비율 / 폴백=균등
        # 상권구분 비중 [서울 proxy 실측]: 골목53%·발달31%·전통14%·관광2% (2025 셀 분포).
        area_type = rng.choice(AREA_TYPES, p=[0.53, 0.31, 0.14, 0.02])
        # 업종 비중 [설계/서울근사]: 한식 최다, 커피 다수(점포많음). 합=1.
        #   순서=[한식,중식,일식,양식,패스트,분식,커피,치킨,호프]
        subtype = rng.choice(FOOD_SUBTYPES, p=[0.20, 0.09, 0.08, 0.07, 0.08, 0.10, 0.16, 0.12, 0.10])
        biz_age = _business_age_years()
        # ── 잠재변수(latent) 5개: 피처와 부실을 동시 구동해 현실적 상관 심기 ──
        sales_quality = rng.normal(0, 1)    # 매출품질 → monthly_sales·sales_vs_area·부실
        popularity = rng.normal(0, 1)       # 트래픽/평판 → delivery_rating_drop·부실 (v4 재배선)
        bal_health = rng.normal(0, 1)       # 평잔건전성 → avg_account_balance·부실 (v3 분리)
        transfer_health = rng.normal(0, 1)  # 현금경색건전성 → fixed_cost_arrears·부실 (v4 관측치 교체)
        ops_health = rng.normal(0, 1)       # 운영건전성 → hiring_post_freq·부실 (v4 신규)

        monthly_sales = _monthly_sales_10k(biz_age, area_type, subtype, sales_quality, city)
        sales_growth = _sales_growth_rate(biz_age)
        closure_rate = _closure_rate_area(area_type)
        population_trend = _population_trend(city)
        loan_balance = _loan_balance_10k(monthly_sales)
        loan_count = _loan_count()
        overdue_hist = _overdue_history(0.15)
        fixed_cost_arrears = _fixed_cost_arrears_count(transfer_health)
        is_fr = _is_franchise(subtype, area_type)
        if loc is not None:
            # 실측: 이 위치 반경500m의 '차주 업종' 근접수 = 동종, 나머지 = 이종
            same_density = int(loc[f"n_{_SUBTYPE_DENSITY_KEY[subtype]}"])
            diff_density = int(max(0, loc["n_total"] - same_density))
        else:
            same_density, diff_density = _category_density(area_type)
        rating_drop_flag, rating_drop_mag = _delivery_rating_drop(popularity)
        hiring_post_freq = _hiring_post_freq(ops_health)
        rv_quality, rv_portion, rv_traffic, rv_compete, rv_revisit = _review_signals(
            transfer_health, popularity, ops_health, sales_quality, diff_density)

        default_prob = _default_probability(
            biz_age, monthly_sales, sales_growth,
            loan_balance, loan_count, overdue_hist, fixed_cost_arrears, is_fr,
            same_density, diff_density, popularity, sales_quality,
            bal_health, transfer_health, ops_health, closure_rate, population_trend,
            rv_quality, rv_portion, rv_traffic, rv_compete, rv_revisit
        )

        # 멀티호라이즌 타깃: 12개월 내 '60일+ 연체' 발생 여부 + 발생 시점(월)
        # [실증: 카뱅 논문 = 12개월 내 60일+ 연체를 '불량'으로 정의]
        defaulted = rng.random() < default_prob   # 부실확률대로 동전던지기
        if defaulted:
            # 발생 시점 [설계]: 지수분포. 위험할수록 평균이 작아 '빨리' 터짐.
            #   mean = (1-prob)*10 + 1.5 → prob 0.9면 평균2.5개월, prob 0.2면 9.5개월.
            mean_months = (1 - default_prob) * 10 + 1.5
            default_month = int(np.clip(rng.exponential(mean_months), 1, 12))
        else:
            default_month = 0  # 0 = 12개월 내 무부실
        # 누적(nested) 라벨: 3개월 부실이면 6·12개월도 부실(시점 이하 모두 1).
        default_3m = int(defaulted and default_month <= 3)
        default_6m = int(defaulted and default_month <= 6)
        default_12m = int(defaulted)

        records.append({
            # 식별
            "province": PROVINCE_MAP[city],
            "city": city,
            "area_type": area_type,
            "food_subtype": subtype,
            # 사업체 (비금융 공공)
            "biz_age_years": round(biz_age, 2),
            "is_franchise": is_fr,
            "floor_area_sqm": int(rng.integers(15, 150)),   # 면적 15~149㎡ [설계] 소규모 음식점 범위, 부실엔 미반영(단순 기재)
            "employee_count": int(rng.integers(1, 8)),       # 종업원 1~7명 [설계] 소상공인 범위, 부실엔 미반영
            # 금융 (JB 주계좌) — 매출은 9-1 A(대안축), 계좌행태는 D(보조)
            "monthly_sales_10k": round(monthly_sales, 1),
            "sales_growth_yoy_pct": round(sales_growth, 2),
            "loan_balance_10k": round(loan_balance, 1),
            "loan_count": loan_count,
            "overdue_history_count": overdue_hist,
            # JB 계좌행태 (논문 검증 최강 대안변수) — v4: 고정비 미납(확정 미납)으로 관측치 교체
            "avg_account_balance_10k": round(_avg_account_balance_10k(monthly_sales, bal_health), 1),
            "fixed_cost_arrears_count": fixed_cost_arrears,
            # 상권 (비금융 공공 - 소진공 API) — v3: 폐업률·인구추세에 부실 인과 부여됨
            "same_category_density_500m": same_density,
            "diff_category_density_500m": diff_density,
            "area_closure_rate_pct": round(closure_rate, 2),
            "population_trend_pct": round(population_trend, 2),
            # 평판·운영 (비금융 플랫폼) — v4: 별점 절대값·리뷰수 제거, 별점급락·알바공고로 교체
            "delivery_rating_drop_flag": rating_drop_flag,
            "delivery_rating_drop_mag": rating_drop_mag,
            "hiring_post_freq_12m": hiring_post_freq,
            # 리뷰 신호(하이브리드 방식 A) — 잠재변수 파생 0~1 (D7 modest)
            "rv_quality_decline": rv_quality,
            "rv_portion_menu_shrink": rv_portion,
            "rv_low_traffic": rv_traffic,
            "rv_competition": rv_compete,
            "rv_positive_revisit": rv_revisit,
            # 타겟 (멀티호라이즌: 60일+ 연체 발생 시점 기준, 논문 표준)
            "default_prob_true": round(default_prob, 4),
            "default_month": default_month,   # 부실 발생 월(0=무부실), 참조용
            "default_3m": default_3m,
            "default_6m": default_6m,
            "default_12m": default_12m,
        })

    df = pd.DataFrame(records)

    # ── ⭐상권 대비 상대매출 [실증: 미리 문서 9-1 A 최강 차별피처] ──
    #   (내매출/기준중앙값 - 1)*100 = 동네·업종 평균 대비 몇 % 높/낮은가.
    #   예: -40 = "평균보다 40% 적게 번다" → 입지 아닌 '가게 고유 문제' 신호.
    # proxy: 기준중앙값 = 서울 벤치마크 median. 전북·전남 city는 서울 gu_table에 없으므로
    #   (area_type×업종) → 업종 폴백을 사용한다.
    #   → 합성끼리 비교(자기참조)가 아니라 공개데이터 proxy 평균과 비교.
    #   BM 없으면 폴백: 생성 표본의 city×업종 자기중앙값.
    if BM is not None:
        bench_med = pd.Series(
            [_benchmark_sales_base(a, s, c)   # 동네평균(=생성 base) 그대로 비교 분모
             for a, s, c in zip(df["area_type"], df["food_subtype"], df["city"])],
            index=df.index)
        df["sales_vs_area_pct"] = ((df["monthly_sales_10k"] / bench_med - 1) * 100).round(2)
    else:
        sales_median = df.groupby(["city", "food_subtype"])["monthly_sales_10k"].transform("median")
        df["sales_vs_area_pct"] = ((df["monthly_sales_10k"] / sales_median - 1) * 100).round(2)

    print(f"생성 완료: {len(df)}건 | "
          f"부실률 3m={df['default_3m'].mean():.1%} "
          f"6m={df['default_6m'].mean():.1%} "
          f"12m={df['default_12m'].mean():.1%}")
    return df


if __name__ == "__main__":
    df = generate(5000)
    # 경로는 실행 위치와 무관하게 src 기준 고정(기존 ../data 상대경로 버그 수정)
    out_path = Path(__file__).resolve().parent.parent / "data" / "raw" / "synthetic_food_jeonbuk_jeonnam_proxy.csv"
    out_path.parent.mkdir(parents=True, exist_ok=True)
    df.to_csv(out_path, index=False, encoding="utf-8-sig")
    print(f"\n저장: {out_path.relative_to(Path(__file__).resolve().parent.parent)}")
    print("\n12개월 부실률 by 프랜차이즈:")
    print(df.groupby("is_franchise")["default_12m"].mean().round(3))
    print("\n12개월 부실률 by 업종:")
    print(df.groupby("food_subtype")["default_12m"].mean().sort_values(ascending=False).round(3))
