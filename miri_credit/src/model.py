"""
미리(Miri) 조기경보 스코어(EWS) — LightGBM 멀티호라이즌 + SHAP 설명
※ '신용등급' 아님. 은행 공식모델 보완용 위험점수.
- 멀티호라이즌: 3·6·12개월 부실확률 각각 산출 → '예상 부실시점' 도출
- triage 분류(12개월 기준): A(정상)/B(관찰)/C(주의)/D(위험)
"""
import os
import sys
from pathlib import Path

import pandas as pd
import numpy as np
import lightgbm as lgb
import shap
from sklearn.model_selection import StratifiedKFold
from sklearn.metrics import roc_auc_score, average_precision_score
from sklearn.preprocessing import LabelEncoder

# SHAP 0.51: LightGBM 이진분류 shap_values가 list 반환으로 변경됨(아래 코드가 이미 list 처리).
#   기능엔 무해한 안내성 UserWarning → 억제(다른 경고는 유지).
import warnings
warnings.filterwarnings("ignore", message="LightGBM binary classifier with TreeExplainer")

# 표준 ML 관행: 데이터를 '한 번 생성→파일 고정'하고, 매 학습은 같은 파일을 읽는다.
#   전북·전남 차주 샘플에 서울 공개 상권 벤치마크를 proxy로 주입한 합성데이터.
#   파일 경로는 실행 위치와 무관하게 src 기준 고정.
ROOT = Path(__file__).resolve().parent.parent
DATA_PATH = ROOT / "data" / "raw" / "synthetic_food_jeonbuk_jeonnam_proxy.csv"
SCORED_OUTPUT_PATH = ROOT / "data" / "processed" / "scored_jeonbuk_jeonnam_proxy.csv"

CATEGORICAL_COLS = ["province", "city", "area_type", "food_subtype"]
FEATURE_COLS = [
    # 사업체 (비금융 공공)
    "biz_age_years", "is_franchise", "floor_area_sqm", "employee_count",
    # 매출·자금 (문서 9-1 A: 대안 차별축. 출처는 JB계좌지만 운영·수요 신호)
    "monthly_sales_10k", "sales_vs_area_pct", "sales_growth_yoy_pct",
    # 금융 행태 (문서 9-1 D: 전통 보조신호) + JB계좌행태(논문 최강 대안변수)
    #   v4: recurring_transfer_fail_rate → fixed_cost_arrears_count(확정 미납)로 교체
    "loan_balance_10k", "loan_count", "overdue_history_count",
    "avg_account_balance_10k", "fixed_cost_arrears_count",
    # 상권 (비금융 공공 - 소진공 API: 동종/이종 분리)
    "same_category_density_500m", "diff_category_density_500m",
    "area_closure_rate_pct", "population_trend_pct",
    # 평판·운영 (비금융 플랫폼) — v4: 별점절대값·리뷰수 제거, 별점급락·알바공고로 교체
    "delivery_rating_drop_flag", "delivery_rating_drop_mag", "hiring_post_freq_12m",
    # 리뷰 신호(하이브리드 방식 A) — review_features.py 산출 rv_* 5종, 월별 직전3개월 평균(0~1)
    "rv_quality_decline", "rv_portion_menu_shrink", "rv_low_traffic",
    "rv_competition", "rv_positive_revisit",
    # 범주형
    "province", "city", "area_type", "food_subtype",
]
# 멀티호라이즌 타깃 — 3·6·12개월 각각 별도 모델
HORIZONS = {"3m": "default_3m", "6m": "default_6m", "12m": "default_12m"}
PRIMARY_HORIZON = "12m"  # triage·SHAP의 대표 기준(가장 부실표본 많아 안정적)

# triage 등급 임계값 [설계] — 부실확률(12m)을 A/B/C/D로 4분할.
#   A<0.15(정상) / 0.15~0.40 B(관찰) / 0.40~0.65 C(주의) / 0.65+ D(위험).
#   업계 EWS 4단계(정상/일시유동성/부실징후/부실)에 매핑. 운영 시 RM 캐파에
#   맞춰 조정하는 정책 파라미터(D 비율을 RM이 감당할 건수로 튜닝).
TRIAGE_THRESHOLDS = {"A": 0.15, "B": 0.40, "C": 0.65}
# 예상 부실시점 판정 임계 [설계]: 각 호라이즌 확률이 0.40 넘으면 그 시점에 부실 임박으로 간주.
TIME_THRESHOLD = 0.40

# ── 직원용 위험사유(reason code) — 로컬 SHAP 상위 기여 피처를 자연어로 [설계/EWS] ──
#   업계표준(Upstart 등): 개별 예측의 로컬 SHAP 상위 피처를 adverse-action 사유로 매핑.
#   {v} = 해당 피처의 원본값(있으면 치환). 방향(위험/완화)은 SHAP 부호가 결정.
REASON_TEMPLATES = {
    "avg_account_balance_10k": "주계좌 평잔 {v:.0f}만원(현금여력)",
    "fixed_cost_arrears_count": "고정비 미납 {v:.0f}건(현금경색)",
    "overdue_history_count": "과거 연체 {v:.0f}건(최강 선행지표)",
    "sales_vs_area_pct": "동네평균 대비 매출 {v:+.0f}%",
    "monthly_sales_10k": "월매출 {v:.0f}만원",
    "loan_count": "대출 {v:.0f}건(다중채무)",
    "loan_balance_10k": "대출잔액 {v:.0f}만원(부채부담)",
    "biz_age_years": "업력 {v:.1f}년",
    "sales_growth_yoy_pct": "전년比 매출 {v:+.0f}%",
    "hiring_post_freq_12m": "직원 이직 {v:.0f}건(인력 회전)",
    "delivery_rating_drop_flag": "배달 별점 급락",
    "delivery_rating_drop_mag": "배달 별점 급락폭 {v:.1f}점",
    "area_closure_rate_pct": "상권 폐업률 {v:.1f}%",
    "population_trend_pct": "자치구 인구추세 {v:+.1f}%",
    "same_category_density_500m": "동종 밀집(집객)",
    "diff_category_density_500m": "이종 과밀(경쟁)",
    "is_franchise": "프랜차이즈 가맹(브랜드 보호)",
    "rv_quality_decline": "리뷰: 품질 저하 신호",
    "rv_portion_menu_shrink": "리뷰: 양·메뉴 축소(현금경색 신호)",
    "rv_low_traffic": "리뷰: 집객 부진 신호",
    "rv_competition": "리뷰: 경쟁 심화 신호",
}
# 사유 노출 억제 [공정성/실무]: 지역·형태 차별 소지 또는 비행동성 → 사유로 표시 안 함.
SUPPRESS_FEATURES = {"province", "city", "area_type", "food_subtype",
                     "floor_area_sqm", "employee_count"}
# 위험사유에서만 추가 억제(완화요인으로는 표시): 비프랜차이즈를 '위험사유'로 노출 금지.
RISK_SUPPRESS = SUPPRESS_FEATURES | {"is_franchise"}
# 완화요인 전용 문구 — 카운트/플래그형은 위험 템플릿("미납 0건(현금경색)")이 어색 → 양호 표현으로.
MITIGANT_LABELS = {
    "fixed_cost_arrears_count": "고정비 연체 없음",
    "overdue_history_count": "무연체 이력",
    "loan_count": "대출 건수 양호",
    "delivery_rating_drop_flag": "배달 별점 안정",
    "delivery_rating_drop_mag": "배달 별점 안정",
    "rv_positive_revisit": "리뷰 호평·재방문(긍정)",
}

# LightGBM 하이퍼파라미터 — 과적합 억제 위주의 보수적 설정 [설계/관행]
LGB_PARAMS = {
    "objective": "binary",      # 이진분류(부실 1 / 정상 0)
    "metric": "auc",            # 평가지표 = AUC(불균형 데이터에 적합)
    "learning_rate": 0.05,      # 학습률. 작게(0.05) → 천천히·안정적 학습
    "num_leaves": 31,           # 트리 복잡도. 31=LightGBM 기본값(과하지 않게)
    "min_child_samples": 30,    # 리프 최소 표본 30 → 너무 잘게 쪼개 과적합 방지
    "feature_fraction": 0.8,    # 트리마다 피처 80%만 사용 → 다양성·일반화
    "bagging_fraction": 0.8,    # 트리마다 데이터 80%만 샘플링 → 과적합 억제
    "bagging_freq": 5,          # 5회마다 배깅 재샘플링
    "reg_alpha": 0.1,           # L1 정규화(약). 불필요 피처 가중치 0으로
    "reg_lambda": 1.0,          # L2 정규화. 가중치 크기 억제 → 안정화
    "verbose": -1,              # 로그 출력 끔
    "random_state": 42,         # 재현성 고정
}


def triage_label(prob: float) -> str:
    if prob < TRIAGE_THRESHOLDS["A"]:
        return "A"
    elif prob < TRIAGE_THRESHOLDS["B"]:
        return "B"
    elif prob < TRIAGE_THRESHOLDS["C"]:
        return "C"
    return "D"


def expected_default_time(p3: float, p6: float, p12: float) -> str:
    """3·6·12개월 부실확률 → 예상 부실시점 라벨 (E2 큐 컬럼용)"""
    if p3 >= TIME_THRESHOLD:
        return "3개월 내"
    elif p6 >= TIME_THRESHOLD:
        return "3~6개월"
    elif p12 >= TIME_THRESHOLD:
        return "6~12개월"
    return "12개월+ 안정"


def load_dataset(regenerate: bool = False, n: int = 5000) -> pd.DataFrame:
    """
    학습용 데이터 로드 — '한 번 생성→고정 CSV 읽기' 표준 구조.
    · 기존 CSV가 있고 regenerate=False → 그 파일을 읽음(재현성·실험격리).
    · CSV가 없거나 regenerate=True → synthetic_data.generate()로 생성 후 CSV 저장.
    실데이터 전환 시: 이 함수만 '실데이터 CSV 읽기'로 바꾸면 학습 파이프라인은 그대로 재사용.
    """
    if DATA_PATH.exists() and not regenerate:
        df = pd.read_csv(DATA_PATH, encoding="utf-8-sig")
        print(f"[데이터] 기존 CSV 로드: {DATA_PATH.name} ({len(df)}건)")
        return df

    # generate 호출용: src 디렉터리를 import 경로에 보장
    sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
    from synthetic_data import generate
    df = generate(n)
    DATA_PATH.parent.mkdir(parents=True, exist_ok=True)
    df.to_csv(DATA_PATH, index=False, encoding="utf-8-sig")
    print(f"[데이터] 새로 생성·저장: {DATA_PATH.name} ({len(df)}건)")
    return df


def preprocess(df: pd.DataFrame, encoders: dict | None = None) -> tuple[pd.DataFrame, dict]:
    """
    범주형 LabelEncoder 변환.
    · encoders=None(학습): 새로 fit 후 반환.
    · encoders 전달(스코어링/SHAP): 학습 때 인코더로 transform만 → train/serve 매핑 일관성.
      학습 때 못 본 카테고리(신규 자치구 등)는 -1(LightGBM이 미지값도 분기 처리).
    """
    if encoders is None:
        encoders = {}
        for col in CATEGORICAL_COLS:
            le = LabelEncoder()
            df[col] = le.fit_transform(df[col].astype(str))
            encoders[col] = le
    else:
        for col in CATEGORICAL_COLS:
            mapping = {c: i for i, c in enumerate(encoders[col].classes_)}
            df[col] = df[col].astype(str).map(mapping).fillna(-1).astype(int)
    return df, encoders


def _train_one(X: pd.DataFrame, y: pd.Series, n_folds: int) -> dict:
    """
    단일 타깃 K-Fold 학습.
    StratifiedKFold(5겹): 데이터를 5등분, 부실/정상 '비율 유지하며'(stratify) 분할.
      5겹 = 통계학습 관행적 기본값(학습80%/검증20%를 5번 → 전체를 한 번씩 검증).
    OOF(Out-Of-Fold) 예측만 모아 성능 산출 → 학습에 쓴 데이터로 평가하는
      과적합 착시 제거(정직한 AUC).
    """
    skf = StratifiedKFold(n_splits=n_folds, shuffle=True, random_state=42)
    oof = np.zeros(len(X))
    models = []
    for tr_idx, val_idx in skf.split(X, y):
        dtrain = lgb.Dataset(X.iloc[tr_idx], label=y.iloc[tr_idx],
                             categorical_feature=CATEGORICAL_COLS)
        dval = lgb.Dataset(X.iloc[val_idx], label=y.iloc[val_idx], reference=dtrain)
        model = lgb.train(
            LGB_PARAMS, dtrain,
            num_boost_round=500,   # 최대 500그루까지 학습(early_stopping이 보통 더 일찍 멈춤)
            valid_sets=[dval],
            # early_stopping(50): 검증 AUC가 50라운드 동안 개선 없으면 중단 → 과적합 방지
            callbacks=[lgb.early_stopping(50, verbose=False), lgb.log_evaluation(0)],
        )
        oof[val_idx] = model.predict(X.iloc[val_idx])
        models.append(model)
    auc = roc_auc_score(y, oof) if y.nunique() > 1 else float("nan")
    ap = average_precision_score(y, oof) if y.nunique() > 1 else float("nan")
    return {"models": models, "oof": oof, "auc": auc, "ap": ap}


def train(df: pd.DataFrame, n_folds: int = 5) -> dict:
    """멀티호라이즌(3·6·12개월) 모델 학습"""
    df, encoders = preprocess(df.copy())
    X = df[FEATURE_COLS]
    horizons = {}
    for h, target in HORIZONS.items():
        res = _train_one(X, df[target], n_folds)
        horizons[h] = res
        print(f"  [{h}] OOF AUC={res['auc']:.4f}  AP={res['ap']:.4f}  "
              f"(부실률 {df[target].mean():.1%})")
    return {"horizons": horizons, "encoders": encoders}


def score(df: pd.DataFrame, result: dict) -> pd.DataFrame:
    """3·6·12개월 부실확률 + triage + 예상 부실시점 산출"""
    df2, _ = preprocess(df.copy(), result["encoders"])
    X = df2[FEATURE_COLS]
    out = df.copy()
    for h in HORIZONS:
        models = result["horizons"][h]["models"]
        out[f"score_{h}"] = np.mean([m.predict(X) for m in models], axis=0).round(4)
    out["default_score"] = out[f"score_{PRIMARY_HORIZON}"]   # 대표 점수 = 12개월
    out["triage"] = out["default_score"].map(triage_label)
    out["expected_default_time"] = out.apply(
        lambda r: expected_default_time(r["score_3m"], r["score_6m"], r["score_12m"]),
        axis=1,
    )
    return out


def _normalize_binary_shap(sv):
    """TreeExplainer.shap_values 반환형을 (n_samples, n_features) 양성클래스(class1) 기여로 통일.

    shap 버전별 반환형 차이를 흡수(값은 동일, 형태만 정규화 — 버전 무관 견고성):
      · 0.51: list[ndarray] (클래스별)  → class1 선택
      · 0.52: 2D ndarray (n, f)         → 그대로 (0.52 격리검증서 가법성으로 class1 margin 확인)
      · 3D ndarray (n, f, classes)      → [:, :, 1] (향후 버전이 3D로 바뀔 때 대비)
    0607_score_logic §12: 0.52 실측 = 2D ndarray라 기존 코드도 안 깨지나, 본 헬퍼로 버전 무관 고정.
    """
    if isinstance(sv, list):
        return sv[1] if len(sv) > 1 else sv[0]
    arr = np.asarray(sv)
    if arr.ndim == 3:
        return arr[:, :, 1] if arr.shape[2] > 1 else arr[:, :, 0]
    return arr


def explain_top(df: pd.DataFrame, result: dict, n: int = 10) -> pd.DataFrame:
    """대표 호라이즌(12개월) 기준 SHAP 중요도"""
    df2, _ = preprocess(df.copy(), result["encoders"])
    X = df2[FEATURE_COLS]
    explainer = shap.TreeExplainer(result["horizons"][PRIMARY_HORIZON]["models"][0])
    shap_values = _normalize_binary_shap(explainer.shap_values(X))
    mean_abs = np.abs(shap_values).mean(axis=0)
    feat_imp = pd.DataFrame({"feature": FEATURE_COLS, "importance": mean_abs})
    return feat_imp.sort_values("importance", ascending=False).head(n)


def local_shap_contribs(df: pd.DataFrame, result: dict) -> list[dict]:
    """
    행별 로컬 SHAP 기여(부호 유지)를 {피처: shap값} dict 리스트로 반환.
    위기유형 결정규칙(crisis_type.shap_to_crisis_type)의 입력.

    [코히어런스 — 0607_score_logic §11] 점수·triage는 score()에서 5-fold 모델 평균이다.
    SHAP도 **5-fold 모델 평균**으로 산출해 점수와 같은 앙상블 베이스로 정합시킨다
    (fold-0 단일모델 SHAP은 경계차주서 위기유형이 점수와 13.5% 갈렸음 — measure_coherence).
    ※ score/train/preprocess/encoder는 무수정(동결). 본 함수의 SHAP 집계만 평균으로 보강.
    """
    df2, _ = preprocess(df.copy(), result["encoders"])
    X = df2[FEATURE_COLS]
    models = result["horizons"][PRIMARY_HORIZON]["models"]
    acc = None
    for m in models:
        sv = _normalize_binary_shap(shap.TreeExplainer(m).shap_values(X))
        acc = sv if acc is None else acc + sv
    sv_mean = acc / len(models)
    return [{f: float(v) for f, v in zip(FEATURE_COLS, sv_mean[i])} for i in range(len(X))]


def _format_reason(feat: str, raw_val, mitigant: bool = False) -> str | None:
    """피처+원본값 → 사유 문구. 템플릿 없으면 None(=억제). mitigant=완화요인 전용 문구 우선."""
    if mitigant and feat in MITIGANT_LABELS:
        return MITIGANT_LABELS[feat]
    tmpl = REASON_TEMPLATES.get(feat)
    if tmpl is None:
        return None
    try:
        return tmpl.format(v=raw_val)
    except (KeyError, ValueError, TypeError):
        return tmpl


def explain_row(df: pd.DataFrame, result: dict, top_k: int = 3) -> pd.DataFrame:
    """
    행별 로컬 SHAP → 직원용 위험사유(reason code) + 완화요인 (E2 주목차주 큐).
    업계표준(Upstart): 개별 예측의 로컬 SHAP 상위 기여를 adverse-action 사유로 변환.
    · risk_reasons: SHAP 양(위험↑) 상위 top_k (RISK_SUPPRESS 제외 — 지역·형태 차별 억제).
    · mitigants   : SHAP 음(위험↓) 상위 1개 (SUPPRESS_FEATURES만 제외).
    ※ 모델·변수 동결. 출력(설명) 레이어만 추가. PRIMARY_HORIZON(12m) 첫 모델 기준(explain_top과 동일).
    """
    df2, _ = preprocess(df.copy(), result["encoders"])
    X = df2[FEATURE_COLS]
    explainer = shap.TreeExplainer(result["horizons"][PRIMARY_HORIZON]["models"][0])
    sv = _normalize_binary_shap(explainer.shap_values(X))

    out = df.copy()
    risk_col, mit_col = [], []
    for i in range(len(X)):
        contribs = list(zip(FEATURE_COLS, sv[i]))
        risks = sorted((c for c in contribs if c[1] > 0 and c[0] not in RISK_SUPPRESS),
                       key=lambda c: -c[1])[:top_k]
        mits = sorted((c for c in contribs if c[1] < 0 and c[0] not in SUPPRESS_FEATURES),
                      key=lambda c: c[1])[:1]
        risk_col.append(" · ".join(r for f, _ in risks if (r := _format_reason(f, df.iloc[i][f]))))
        mit_col.append(" · ".join(m for f, _ in mits if (m := _format_reason(f, df.iloc[i][f], mitigant=True))))
    out["risk_reasons"] = risk_col
    out["mitigants"] = mit_col
    return out


if __name__ == "__main__":
    import argparse
    parser = argparse.ArgumentParser(description="미리 EWS 멀티호라이즌 학습")
    parser.add_argument("--regenerate", action="store_true",
                        help="합성데이터를 새로 생성·저장(기존 CSV 무시). 데이터 정의 변경 시 사용.")
    args = parser.parse_args()

    print("=== 데이터 로드 ===")
    df = load_dataset(regenerate=args.regenerate)

    print("\n=== 멀티호라이즌 모델 학습 (5-Fold CV) ===")
    result = train(df)

    print("\n=== 스코어링 샘플 (예상 부실시점 포함) ===")
    scored = score(df.head(12), result)
    cols = ["city", "food_subtype", "score_3m", "score_6m", "score_12m",
            "triage", "expected_default_time"]
    print(scored[cols].to_string())

    print("\n=== Top 피처 (SHAP, 12개월) ===")
    print(explain_top(df, result, n=12).to_string(index=False))

    print("\n=== Triage 분포 (12개월) ===")
    all_scored = score(df, result)
    print(all_scored["triage"].value_counts().sort_index())
    print("\n=== 예상 부실시점 분포 ===")
    print(all_scored["expected_default_time"].value_counts())

    print("\n=== 주목차주 큐 (D/C등급 위험사유 - E2 대시보드용) ===")
    explained = explain_row(all_scored, result)
    queue = explained[explained["triage"].isin(["D", "C"])].head(8)
    qcols = ["city", "food_subtype", "triage",
             "score_3m", "score_6m", "score_12m", "expected_default_time",
             "risk_reasons", "mitigants"]
    print(queue[qcols].to_string(index=False))

    # 결과 저장: 전 차주 스코어링 + 위험사유 (대시보드·검증용)
    root = ROOT
    out_path = SCORED_OUTPUT_PATH
    out_path.parent.mkdir(parents=True, exist_ok=True)
    save_cols = ["city", "area_type", "food_subtype", "biz_age_years", "monthly_sales_10k",
                 "score_3m", "score_6m", "score_12m", "triage",
                 "expected_default_time", "risk_reasons", "mitigants"]
    explained.to_csv(out_path, columns=[c for c in save_cols if c in explained.columns],
                     index=False, encoding="utf-8-sig")
    print(f"\n[저장] 스코어링 결과: {out_path.relative_to(root)} ({len(explained)}건)")
