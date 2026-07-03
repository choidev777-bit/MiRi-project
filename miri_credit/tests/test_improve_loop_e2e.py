"""
개선루프 1 엔드투엔드 — 적재→성숙→마스킹→재학습→게이트→승격 전 체인(본선 배관 검증).

한 체인으로 검증(부품 단위 테스트와 별개로 '스며듦'을 본다):
  ① label_store.append/ingest → mature: 성숙 라벨 학습셋
  ② intervention_mask: 개입 차주(B-HERO-001) 제외 확인
  ③ model.train(마스킹된 학습분) → persist.save_artifacts: 후보 아티팩트
  ④ model_gate.evaluate_gate(후보 vs 기준, 홀드아웃): 4과목 판정
  ⑤ model_gate.promote: model_latest 교체 + *_prev 백업 (전부 tmp — 실제 아티팩트 불가침)

실행: uv run python -m unittest tests.test_improve_loop_e2e
"""
import shutil
import sys
import tempfile
import unittest
from pathlib import Path

import pandas as pd

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "src"))

import model as M
import persist
from intervention_mask import exclude_intervened
from label_store import append_snapshots, ingest_outcomes, mature
from model_gate import evaluate_gate, promote
from synthetic_data import generate


class ImproveLoopE2ETest(unittest.TestCase):
    def test_full_chain(self):
        with tempfile.TemporaryDirectory() as t:
            t = Path(t)

            # ① 적재: 합성 500행 → 성숙월 스냅샷 + 타깃 재현 이벤트(최초 발생월)
            df = generate(500)
            df["borrower_id"] = [f"SYN-{i:04d}" for i in range(len(df))]
            df.loc[:4, "borrower_id"] = "B-HERO-001"        # 개입 차주 행(마스킹 대상)
            df = df.drop_duplicates(subset="borrower_id").reset_index(drop=True)
            df["as_of_month"] = "2025-01"
            store = t / "label_store"
            append_snapshots(df, store)
            events = []
            for _, r in df.iterrows():
                if int(r["default_3m"]):
                    events.append({"borrower_id": r["borrower_id"], "event_month": "2025-03"})
                elif int(r["default_6m"]):
                    events.append({"borrower_id": r["borrower_id"], "event_month": "2025-06"})
                elif int(r["default_12m"]):
                    events.append({"borrower_id": r["borrower_id"], "event_month": "2025-12"})
            ingest_outcomes(pd.DataFrame(events), store)

            labeled = mature(store, today="2026-06")
            self.assertEqual(len(labeled), len(df))          # 전량 성숙(2025-01 + 12M ≤ 2026-06)
            # 성숙 라벨이 원 타깃을 재현(이벤트 재구성 왕복 일관성)
            merged = labeled.merge(df[["borrower_id", "default_12m"]],
                                   on="borrower_id", suffixes=("", "_orig"))
            self.assertTrue((merged["default_12m"] == merged["default_12m_orig"]).all())

            # ② 마스킹: 개입 차주 제외
            masked = exclude_intervened(labeled, {"B-HERO-001"})
            self.assertEqual(masked.attrs["masked_rows"], 1)
            self.assertNotIn("B-HERO-001", set(masked["borrower_id"]))

            # ③ 재학습: 홀드아웃 분리 후 학습 → 기준·후보 아티팩트(후보=동일 복사)
            eval_df = masked.sample(frac=0.2, random_state=42)
            train_df = masked.drop(eval_df.index).reset_index(drop=True)
            eval_df = eval_df.reset_index(drop=True)
            latest = t / "model_latest"
            persist.save_artifacts(M.train(train_df, n_folds=2), latest)
            cand = t / "candidate"
            shutil.copytree(latest, cand)

            # ④ 게이트: 동일 모델 후보 → 4과목 통과(결정적)
            report = evaluate_gate(cand, latest, eval_df)
            self.assertTrue(report.passed)
            self.assertEqual(len(report.checks), 4)

            # ⑤ 승격: 교체 + 백업
            out = promote(cand, latest)
            self.assertTrue((out / persist.MANIFEST_FILE).exists())
            self.assertTrue((t / "model_latest_prev" / persist.MANIFEST_FILE).exists())
            self.assertFalse(cand.exists())

            # 승격본이 즉시 서빙 가능(load→score 왕복)
            res = persist.load_artifacts(out)
            scored = M.score(eval_df.head(3), res)
            self.assertIn("triage", scored.columns)


if __name__ == "__main__":
    unittest.main()
