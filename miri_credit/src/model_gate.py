"""
model_gate — 검증 게이트: 재학습 후보가 시험을 통과해야만 상주 모델을 교체 (개선루프 1).

왜: 재학습이 항상 개선은 아니다(편향 표본·오염 데이터 → 더 나쁜 모델 가능).
후보(candidate) 아티팩트를 기준(baseline=model_latest)과 **같은 라벨된 평가셋**으로 비교해
4과목 시험을 통과할 때만 promote(원자적 폴더 교체+백업)한다. 결과는 GateReport(감사 기록용).

시험 4과목 [설계 — 개선루프 설계안 §루프1 검증 게이트]:
  ① AUC(12m)      : 변별력이 기준 대비 AUC_DROP_MAX 넘게 떨어지면 탈락.
  ② Brier(12m)    : 캘리브레이션(점수=실제 확률) — 기준의 BRIER_RATIO_MAX배 초과 악화 시 탈락.
  ③ D등급 비율 이동 : |후보 D비율 − 기준 D비율| > D_RATE_SHIFT_MAX 면 탈락(RM 큐 폭증/증발 방지).
  ④ PSI(점수 분포) : 기준 점수 분포 대비 후보 분포 이동 — PSI_MAX 초과 시 탈락
                     (업계 관행: <0.1 안정 / 0.1~0.25 주의 / >0.25 불안정 [통계]).
평가 기준 호라이즌 = PRIMARY_HORIZON(12m, triage·SHAP 대표와 동일) [설계].
임계값은 정책 파라미터(운영 시 조정) — 판정 로직이 아니라 값만 바꾼다.

사용:
    report = evaluate_gate(candidate_dir, baseline_dir, eval_df)   # eval_df: FEATURE_COLS+default_12m
    if report.passed:
        promote(candidate_dir)          # model_latest ← 후보, 기존은 *_prev 백업(롤백용)

CLI(데모): uv run python src/model_gate.py --candidate artifacts/model_v2
  (평가셋 미지정 시 고정 CSV의 20% 홀드아웃 — random_state=42 재현성)
"""
from __future__ import annotations

import shutil
from pathlib import Path

import numpy as np
import pandas as pd
from pydantic import BaseModel, Field
from sklearn.metrics import roc_auc_score

import model as M
import persist

DEFAULT_LATEST = M.ROOT / "artifacts" / "model_latest"

# 게이트 임계 [설계] — 정책 파라미터(운영 시 RM 캐파·리스크 성향에 맞춰 조정)
AUC_DROP_MAX = 0.01
BRIER_RATIO_MAX = 1.10
D_RATE_SHIFT_MAX = 0.10
PSI_MAX = 0.25

TARGET = M.HORIZONS[M.PRIMARY_HORIZON]          # default_12m
SCORE = f"score_{M.PRIMARY_HORIZON}"            # score_12m


class GateCheck(BaseModel):
    name: str
    baseline: float | None = None
    candidate: float | None = None
    value: float                                 # 판정에 쓴 값(차이·비율·PSI)
    threshold: float
    ok: bool


class GateReport(BaseModel):
    """게이트 판정 결과 — manifest와 함께 감사 이력의 근거."""

    passed: bool
    n_eval: int
    checks: list[GateCheck] = Field(default_factory=list)
    candidate_dir: str
    baseline_dir: str


def _psi(base: np.ndarray, cand: np.ndarray, bins: int = 10) -> float:
    """점수 분포 PSI. 기준 분포 분위 경계(중복 제거) 기준 — 경계 부족 시 0(비교 불능=이동 없음 취급)."""
    edges = np.unique(np.quantile(base, np.linspace(0, 1, bins + 1)))
    if len(edges) < 3:
        return 0.0
    edges[0], edges[-1] = -np.inf, np.inf
    b = np.histogram(base, edges)[0] / len(base)
    c = np.histogram(cand, edges)[0] / len(cand)
    b, c = np.clip(b, 1e-6, None), np.clip(c, 1e-6, None)
    return float(np.sum((c - b) * np.log(c / b)))


def evaluate_gate(candidate_dir, baseline_dir=DEFAULT_LATEST,
                  eval_df: pd.DataFrame | None = None) -> GateReport:
    """후보 vs 기준을 같은 평가셋으로 4과목 판정. eval_df 필수 컬럼: FEATURE_COLS + default_12m."""
    if eval_df is None or eval_df.empty:
        raise ValueError("라벨된 평가셋(eval_df)이 필요합니다 — FEATURE_COLS + default_12m")
    if TARGET not in eval_df.columns:
        raise ValueError(f"평가셋에 타깃 {TARGET} 없음")

    base_res = persist.load_artifacts(baseline_dir)
    cand_res = persist.load_artifacts(candidate_dir)
    base = M.score(eval_df, base_res)
    cand = M.score(eval_df, cand_res)
    y = eval_df[TARGET].astype(int).to_numpy()
    bp, cp = base[SCORE].to_numpy(), cand[SCORE].to_numpy()

    checks: list[GateCheck] = []

    # ① AUC — 라벨이 단일 클래스면 판정 불능 → 통과 취급 대신 명시적 실패가 안전(평가셋 문제)
    if len(set(y)) < 2:
        raise ValueError("평가셋 라벨이 단일 클래스 — AUC 판정 불능(평가셋 구성 재확인)")
    b_auc, c_auc = float(roc_auc_score(y, bp)), float(roc_auc_score(y, cp))
    drop = b_auc - c_auc
    checks.append(GateCheck(name="auc_12m", baseline=round(b_auc, 6), candidate=round(c_auc, 6),
                            value=round(drop, 6), threshold=AUC_DROP_MAX,
                            ok=drop <= AUC_DROP_MAX))

    # ② Brier(캘리브레이션)
    b_brier = float(np.mean((bp - y) ** 2))
    c_brier = float(np.mean((cp - y) ** 2))
    ratio = c_brier / b_brier if b_brier > 0 else 1.0
    checks.append(GateCheck(name="brier_12m", baseline=round(b_brier, 6),
                            candidate=round(c_brier, 6), value=round(ratio, 6),
                            threshold=BRIER_RATIO_MAX, ok=ratio <= BRIER_RATIO_MAX))

    # ③ D등급 비율 이동
    b_d = float((base["triage"] == "D").mean())
    c_d = float((cand["triage"] == "D").mean())
    shift = abs(c_d - b_d)
    checks.append(GateCheck(name="d_rate_shift", baseline=round(b_d, 6), candidate=round(c_d, 6),
                            value=round(shift, 6), threshold=D_RATE_SHIFT_MAX,
                            ok=shift <= D_RATE_SHIFT_MAX))

    # ④ 점수 분포 PSI
    psi = _psi(bp, cp)
    checks.append(GateCheck(name="score_psi", value=round(psi, 6), threshold=PSI_MAX,
                            ok=psi <= PSI_MAX))

    return GateReport(passed=all(c.ok for c in checks), n_eval=len(eval_df),
                      checks=checks, candidate_dir=str(candidate_dir),
                      baseline_dir=str(baseline_dir))


def promote(candidate_dir, latest_dir=DEFAULT_LATEST) -> Path:
    """게이트 통과 후보를 상주 모델로 교체. 기존은 <latest>_prev 백업(1세대 롤백).

    ⚠️ 판정 없이 교체만 한다 — 반드시 evaluate_gate 통과 후 호출(호출부 책임).
    """
    candidate_dir, latest_dir = Path(candidate_dir), Path(latest_dir)
    if not (candidate_dir / persist.MANIFEST_FILE).exists():
        raise ValueError(f"후보 아티팩트 불완전(manifest 없음): {candidate_dir}")
    backup = latest_dir.with_name(latest_dir.name + "_prev")
    if backup.exists():
        shutil.rmtree(backup)
    if latest_dir.exists():
        latest_dir.rename(backup)
    candidate_dir.rename(latest_dir)
    return latest_dir


def _holdout_eval(frac: float = 0.2) -> pd.DataFrame:
    """CLI 데모용 평가셋 — 고정 CSV의 20% 홀드아웃(random_state=42 재현)."""
    df = M.load_dataset(regenerate=False)
    return df.sample(frac=frac, random_state=42).reset_index(drop=True)


if __name__ == "__main__":
    import argparse
    ap = argparse.ArgumentParser(description="검증 게이트 — 후보 vs model_latest 4과목 판정")
    ap.add_argument("--candidate", required=True, help="후보 아티팩트 디렉터리")
    ap.add_argument("--baseline", default=str(DEFAULT_LATEST))
    ap.add_argument("--eval-csv", default=None, help="라벨된 평가셋 CSV(미지정=고정CSV 20% 홀드아웃)")
    ap.add_argument("--promote", action="store_true", help="통과 시 model_latest 교체(백업 생성)")
    args = ap.parse_args()

    eval_df = (pd.read_csv(args.eval_csv, encoding="utf-8-sig") if args.eval_csv
               else _holdout_eval())
    report = evaluate_gate(args.candidate, args.baseline, eval_df)
    print(f"[게이트] 평가 {report.n_eval}행 · 판정: {'통과' if report.passed else '탈락'}")
    for c in report.checks:
        print(f"  {'OK ' if c.ok else 'FAIL'} {c.name:14s} 기준={c.baseline} 후보={c.candidate} "
              f"판정값={c.value} (임계 {c.threshold})")
    if report.passed and args.promote:
        path = promote(args.candidate, args.baseline)
        print(f"[승격] {path} 교체 완료(기존 → {path.name}_prev 백업)")
    elif not report.passed:
        print("[유지] 후보 폐기 대상 — 상주 모델 무변경")
