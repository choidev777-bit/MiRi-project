"""
intended_triage(데모 의도등급) ↔ scores.csv(모델 월별 등급) 정합 검증 — 1번 미해결 처리.

[배경]
heroes_profile.csv 의 `intended_triage`는 데모 시나리오 작가가 손으로 지정한 등급이다.
정의를 **'위기 피크월의 의도 등급'**으로 명문화한다(최신월이 아님).
박진철·최은영처럼 위기→개입→회복 히어로는 점수가 회복해 **최신월 등급이 C**라
프로필 D와 달라 보이지만, 이는 **버그가 아니라 시점 차이**다 — 위기 피크월엔 모델도 D였다.

[이 모듈이 하는 일]
각 히어로의 intended_triage가 그 차주의 **월별 모델 등급 집합에 실재**하는지 대조한다.
- realized : intended 가 어느 한 달엔 실제 모델 등급으로 나옴 → '불일치=시점차이'를 코드로 보증.
- mismatch : intended 가 어느 달에도 안 나옴 → **진짜 불일치**(데모 의도가 모델로 재현 불가).
            → 데이터 합의 사항(김설빈·안치수). 코드는 드러내기만 하고 점수는 무수정.

모델·scores.csv·heroes_profile.csv 는 **읽기만** 한다(동결). 산출물 없음(검증 전용).
실행: uv run python src/reconcile_intended_triage.py
"""
from __future__ import annotations

import sys
from pathlib import Path

import pandas as pd

ROOT = Path(__file__).resolve().parents[1]
SCORES_PATH = ROOT / "data" / "scores.csv"
PROFILE_PATH = ROOT.parent / "data" / "borrowers" / "heroes_profile.csv"

# scores.csv 의 triage 등급 직렬(약→강). '어느 달에도 미재현'일 때 방향 진단용.
TRIAGE_ORDER = {"A": 0, "B": 1, "C": 2, "D": 3}


def reconcile(profile: pd.DataFrame, scores: pd.DataFrame) -> list[dict]:
    """intended_triage ↔ 월별 모델 등급 집합 대조. 차주별 정합 레코드 리스트 반환.

    profile: heroes_profile.csv (borrower_id, intended_triage, scenario_tag 필요)
    scores : scores.csv (borrower_id, as_of_month, triage 필요)
    """
    by_id: dict[str, pd.DataFrame] = {
        bid: g.sort_values("as_of_month") for bid, g in scores.groupby("borrower_id")
    }
    out: list[dict] = []
    for _, row in profile.iterrows():
        bid = row["borrower_id"]
        intended = str(row["intended_triage"]).strip()
        g = by_id.get(bid)
        if g is None or g.empty:
            out.append({
                "borrower_id": bid, "intended_triage": intended,
                "realized_triages": [], "matched_months": [],
                "latest_month": None, "latest_triage": None,
                "status": "no_scores",
                "scenario_tag": row.get("scenario_tag"),
            })
            continue
        realized = list(g["triage"])
        matched = list(g.loc[g["triage"] == intended, "as_of_month"])
        latest = g.iloc[-1]
        out.append({
            "borrower_id": bid,
            "intended_triage": intended,
            "realized_triages": sorted(set(realized), key=lambda t: TRIAGE_ORDER.get(t, 9)),
            "matched_months": matched,                 # intended 가 실재한 달들(피크 포함)
            "latest_month": latest["as_of_month"],     # 화면 최신월 기준 등급
            "latest_triage": latest["triage"],
            "status": "realized" if matched else "mismatch",
            "scenario_tag": row.get("scenario_tag"),
        })
    return out


def load_inputs() -> tuple[pd.DataFrame, pd.DataFrame]:
    """실 산출물 로드(한국어 CSV = utf-8-sig)."""
    profile = pd.read_csv(PROFILE_PATH, encoding="utf-8-sig")
    scores = pd.read_csv(SCORES_PATH, encoding="utf-8-sig")
    return profile, scores


def _format_report(recs: list[dict]) -> str:
    lines = ["borrower_id   intended  latest        realized        status",
             "-" * 64]
    for r in recs:
        latest = f"{r['latest_triage']}@{r['latest_month']}" if r["latest_triage"] else "-"
        lines.append(
            f"{r['borrower_id']:<13} {r['intended_triage']:<8} {latest:<13} "
            f"{'/'.join(r['realized_triages']):<15} {r['status']}"
        )
    mism = [r for r in recs if r["status"] == "mismatch"]
    if mism:
        lines.append("")
        lines.append("[!] 진짜 불일치(어느 달에도 의도등급 미재현 - 데이터 합의 필요):")
        for r in mism:
            lines.append(f"  - {r['borrower_id']} intended={r['intended_triage']} "
                         f"but realized={'/'.join(r['realized_triages'])} ({r['scenario_tag']})")
    return "\n".join(lines)


def main() -> int:
    if not SCORES_PATH.exists() or not PROFILE_PATH.exists():
        print(f"[skip] 입력 없음: {SCORES_PATH} / {PROFILE_PATH}")
        return 0
    profile, scores = load_inputs()
    recs = reconcile(profile, scores)
    print(_format_report(recs))
    return 0


if __name__ == "__main__":
    sys.exit(main())
