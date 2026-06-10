"""
model (코어 — triage·예상시점·사유코드) 단위 회귀 테스트.

model.py(371줄)는 score_service/assessment 경유로 간접 커버되나, 다음 결정적 로직은
직접 테스트가 없었다(이 파일이 메움):
- triage_label : 임계 0.15/0.40/0.65의 '< vs <=' 경계 의미(정책 파라미터라 회귀 위험 큼).
- expected_default_time : 임계 0.40(>=)·우선순위(3m>6m>12m)·전 분기.
- _format_reason : 템플릿 유무(None=억제)·완화 라벨 override·포맷 실패 폴백.
- preprocess : 학습 인코더 재사용 → 미지 카테고리 -1(train/serve 매핑 일관).
- explain_row : 공정성 억제(RISK_SUPPRESS) — 프랜차이즈·지역·형태를 '위험사유'로 노출 금지.

전부 결정적(같은 입력→같은 출력). 순수함수 클래스는 fixture 0(빠름). explain_row/preprocess만 소표본.

실행: uv run python -m unittest tests.test_model
      uv run python -m pytest tests/test_model.py
"""
import sys
import unittest
from pathlib import Path

import pandas as pd

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "src"))

import model as M


class TriageLabelBoundaryTest(unittest.TestCase):
    """임계 0.15/0.40/0.65 — `<`라서 임계값 '정확히'는 다음 등급으로 넘어간다."""

    def test_boundary_table(self):
        cases = [
            (0.0, "A"), (0.149, "A"),
            (0.15, "B"),      # 정확히 0.15 → B (A는 prob<0.15)
            (0.399, "B"),
            (0.40, "C"),      # 정확히 0.40 → C
            (0.649, "C"),
            (0.65, "D"),      # 정확히 0.65 → D
            (0.999, "D"), (1.0, "D"),
        ]
        for prob, expected in cases:
            with self.subTest(prob=prob):
                self.assertEqual(M.triage_label(prob), expected)

    def test_thresholds_constant_unchanged(self):
        # 정책 파라미터 변경을 의도적 결정으로 강제(무심코 바뀌면 이 테스트가 노출).
        self.assertEqual(M.TRIAGE_THRESHOLDS, {"A": 0.15, "B": 0.40, "C": 0.65})


class ExpectedDefaultTimeTest(unittest.TestCase):
    """임계 0.40(>=), 우선순위 3m > 6m > 12m, 전 분기 라벨."""

    def test_three_month_when_p3_high(self):
        self.assertEqual(M.expected_default_time(0.5, 0.1, 0.1), "3개월 내")

    def test_p3_boundary_is_inclusive(self):
        # >= 라서 정확히 0.40도 '3개월 내'.
        self.assertEqual(M.expected_default_time(0.40, 0.0, 0.0), "3개월 내")

    def test_three_to_six_when_only_p6_high(self):
        self.assertEqual(M.expected_default_time(0.39, 0.40, 0.0), "3~6개월")

    def test_six_to_twelve_when_only_p12_high(self):
        self.assertEqual(M.expected_default_time(0.39, 0.39, 0.40), "6~12개월")

    def test_stable_when_all_below_threshold(self):
        self.assertEqual(M.expected_default_time(0.39, 0.39, 0.39), "12개월+ 안정")

    def test_priority_earliest_horizon_wins(self):
        # 전부 높아도 최단 호라이즌이 우선.
        self.assertEqual(M.expected_default_time(0.9, 0.9, 0.9), "3개월 내")


class FormatReasonTest(unittest.TestCase):
    """피처→사유 문구: 템플릿 유무·완화 override·포맷 실패 폴백."""

    def test_known_feature_formats_value(self):
        out = M._format_reason("avg_account_balance_10k", 120)
        self.assertEqual(out, "주계좌 평잔 120만원(현금여력)")

    def test_unmapped_feature_returns_none(self):
        # 템플릿 없는 피처(면적 등)는 None → 호출부에서 억제됨.
        self.assertIsNone(M._format_reason("floor_area_sqm", 80))

    def test_risk_template_for_arrears(self):
        self.assertEqual(M._format_reason("fixed_cost_arrears_count", 2),
                         "고정비 미납 2건(현금경색)")

    def test_mitigant_label_overrides(self):
        # 완화요인 전용 문구 우선(카운트형은 위험 템플릿이 어색).
        self.assertEqual(M._format_reason("fixed_cost_arrears_count", 0, mitigant=True),
                         "고정비 연체 없음")

    def test_mitigant_falls_back_to_template_when_no_label(self):
        # MITIGANT_LABELS에 없는 피처는 완화여도 일반 템플릿 사용.
        out = M._format_reason("avg_account_balance_10k", 300, mitigant=True)
        self.assertEqual(out, "주계좌 평잔 300만원(현금여력)")

    def test_bad_value_falls_back_to_unformatted_template(self):
        # {v:.1f}에 문자열 → ValueError → 템플릿 원문 반환(크래시 금지).
        self.assertEqual(M._format_reason("biz_age_years", "없음"), "업력 {v:.1f}년")


class PreprocessEncoderReuseTest(unittest.TestCase):
    """학습 인코더 재사용 → 미지 카테고리 -1 (train/serve 매핑 일관, model.py 자체 계약)."""

    def _fit_df(self):
        return pd.DataFrame({
            "province": ["전라북도", "전라남도"],
            "city": ["전주시", "목포시"],
            "area_type": ["골목상권", "발달상권"],
            "food_subtype": ["한식음식점", "치킨전문점"],
        })

    def test_unseen_category_maps_to_minus1_known_stays_valid(self):
        _, enc = M.preprocess(self._fit_df().copy())   # fit
        serve = pd.DataFrame({
            "province": ["전라북도"], "city": ["없는시군"],   # 미지
            "area_type": ["골목상권"], "food_subtype": ["한식음식점"],
        })
        out, _ = M.preprocess(serve.copy(), enc)         # transform 전용
        self.assertEqual(int(out.loc[0, "city"]), -1)    # 미지 → -1
        self.assertGreaterEqual(int(out.loc[0, "province"]), 0)  # 기지 → 유효 코드

    def test_transform_is_deterministic(self):
        _, enc = M.preprocess(self._fit_df().copy())
        serve = self._fit_df()
        a, _ = M.preprocess(serve.copy(), enc)
        b, _ = M.preprocess(serve.copy(), enc)
        self.assertTrue(a[M.CATEGORICAL_COLS].equals(b[M.CATEGORICAL_COLS]))


class ReasonPolicyContractTest(unittest.TestCase):
    """공정성 억제 정책을 상수로 못박는다(결정적 — SHAP 부호에 의존 안 함).

    아래 텍스트/통합 테스트는 프랜차이즈 SHAP이 대개 보호(음수)라 검출력이 약하다.
    이 계약 테스트가 'is_franchise를 RISK_SUPPRESS에서 빼는' 회귀를 즉시 노출한다.
    """

    def test_risk_suppress_includes_franchise_and_all_suppress_features(self):
        self.assertIn("is_franchise", M.RISK_SUPPRESS)          # 위험사유 금지
        self.assertTrue(M.SUPPRESS_FEATURES.issubset(M.RISK_SUPPRESS))

    def test_franchise_allowed_as_mitigant_only(self):
        # 프랜차이즈는 완화요인(SUPPRESS_FEATURES 아님)으로는 노출 허용.
        self.assertNotIn("is_franchise", M.SUPPRESS_FEATURES)

    def test_region_and_type_features_are_suppressed(self):
        # 지역·형태는 차별 억제 대상(위험·완화 양쪽 금지).
        for feat in ("province", "city", "area_type", "food_subtype"):
            self.assertIn(feat, M.SUPPRESS_FEATURES)


class ExplainRowFairnessTest(unittest.TestCase):
    """explain_row 사유코드 — 공정성 억제(프랜차이즈/지역/형태는 '위험사유'로 금지)."""

    @classmethod
    def setUpClass(cls):
        df = M.load_dataset().sample(300, random_state=42).reset_index(drop=True)
        cls.result = M.train(df, n_folds=2)
        scored = M.score(df, cls.result)
        cls.explained = M.explain_row(scored, cls.result).reset_index(drop=True)

    def test_outputs_reason_columns(self):
        self.assertIn("risk_reasons", self.explained.columns)
        self.assertIn("mitigants", self.explained.columns)

    def test_franchise_never_appears_as_risk_reason(self):
        # is_franchise ∈ RISK_SUPPRESS → 위험사유로 절대 노출 금지(완화요인으로는 가능).
        risk_text = " ".join(self.explained["risk_reasons"].astype(str))
        self.assertNotIn("프랜차이즈", risk_text)

    def test_suppressed_categoricals_never_in_risk_reasons(self):
        # 지역/형태(city·area_type 등)는 SUPPRESS_FEATURES → 차별 억제. 템플릿도 없어 미노출.
        risk_text = " ".join(self.explained["risk_reasons"].astype(str))
        for token in ("전주시", "골목상권", "발달상권"):
            self.assertNotIn(token, risk_text)

    def test_high_risk_rows_have_reasons(self):
        # 위험 상위 행(score_12m 상위 10%)은 위험사유가 비어있지 않아야(설명가능성 헤드라인).
        # triage=="D" 의존은 소표본서 0건이라 영구 스킵 → 점수 상위로 분포 무관하게 검증.
        top = self.explained.sort_values("score_12m", ascending=False).head(
            max(5, len(self.explained) // 10))
        non_empty = (top["risk_reasons"].astype(str).str.len() > 0).mean()
        self.assertGreaterEqual(non_empty, 0.9)


if __name__ == "__main__":
    unittest.main()
