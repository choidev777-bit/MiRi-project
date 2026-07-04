"""
intended_triage(데모 의도등급) ↔ scores.csv(모델 월별 등급) 정합 검증 — 1번 미해결 회귀.

검증 초점:
- 핵심 보증: D 위기 히어로(박진철·최은영)의 intended D 가 **어느 한 달엔 실제 모델 D**로 재현된다
  → '프로필 D vs 최신월 C'는 버그가 아니라 시점 차이임을 코드로 못박음.
- 계약: reconcile 가 프로필 전 행을 처리하고 각 레코드 키가 고정된다.
- known mismatch 고정(현재 비어있음): 이성호(003) intended B 미재현 이슈는 2026-07-02 데이터
  갱신(24개월 확장·밀집도 재학습)으로 해소됨(A·B 둘 다 재현) → KNOWN_MISMATCH={}. 향후 새로운
  불일치가 생기면 이 딕셔너리에 등록하고, 데이터 합의로 해소되면 다시 비워 변경을 강제 노출한다.

실 산출물(scores.csv·heroes_profile.csv) 의존 → 없으면 skip.
실행: uv run python -m unittest tests.test_reconcile_intended_triage
"""
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "src"))

from reconcile_intended_triage import (
    reconcile, load_inputs, SCORES_PATH, PROFILE_PATH,
)

HAS_INPUTS = SCORES_PATH.exists() and PROFILE_PATH.exists()
RECORD_KEYS = {
    "borrower_id", "intended_triage", "realized_triages", "matched_months",
    "latest_month", "latest_triage", "status", "scenario_tag",
}
# D 위기 히어로 — 개입·회복 구간 제거(2026-07-04)로 최신월(앵커 2026-06)이 곧 D 피크.
CRISIS_D_HEROES = {"B-HERO-001", "B-HERO-004"}
KNOWN_MISMATCH = {}   # 2026-07-02: B-HERO-003(intended B) 불일치는 24개월 확장·밀집도 재학습으로 해소됨(A·B 둘 다 재현)


@unittest.skipUnless(HAS_INPUTS, "scores.csv / heroes_profile.csv 산출물 필요")
class ReconcileIntendedTriageTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        profile, scores = load_inputs()
        cls.recs = reconcile(profile, scores)
        cls.by_id = {r["borrower_id"]: r for r in cls.recs}
        cls.n_profile = len(profile)

    # 1) 계약 — 프로필 전 행 처리 + 레코드 키 고정
    def test_record_contract(self):
        self.assertEqual(len(self.recs), self.n_profile)
        for r in self.recs:
            self.assertEqual(set(r), RECORD_KEYS)
            self.assertIn(r["status"], {"realized", "mismatch", "no_scores"})

    # 2) 핵심 — D 위기 히어로는 어느 한 달엔 실제 모델 D 재현(시점차이 보증)
    def test_crisis_d_realized_at_peak(self):
        for bid in CRISIS_D_HEROES:
            r = self.by_id[bid]
            self.assertEqual(r["intended_triage"], "D")
            self.assertEqual(r["status"], "realized", f"{bid}: D 의도가 미재현")
            self.assertIn("D", r["realized_triages"], f"{bid}: 어느 달에도 D 없음")
            self.assertTrue(r["matched_months"], f"{bid}: D 재현 월 비어있음")

    # 3) 위기 진행(개입 전) — 핵심 D 히어로의 '최신월'(앵커)이 곧 D 피크여야 한다.
    def test_crisis_d_latest_is_d(self):
        for bid in CRISIS_D_HEROES:
            self.assertEqual(self.by_id[bid]["latest_triage"], "D",
                             f"{bid}: 앵커월이 D가 아님 — 위기 진행 곡선 미재현(회복 꼬리 잔존?)")

    # 4) known mismatch 고정 — 이성호(003) intended B 미재현. 데이터 수정 시 깨져서 노출.
    def test_known_mismatch(self):
        for bid, intended in KNOWN_MISMATCH.items():
            r = self.by_id[bid]
            self.assertEqual(r["intended_triage"], intended)
            self.assertEqual(r["status"], "mismatch",
                             f"{bid}: mismatch 해소됨 → KNOWN_MISMATCH·문서 갱신 필요")
            self.assertNotIn(intended, r["realized_triages"])


if __name__ == "__main__":
    unittest.main()
