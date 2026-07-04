"""챗봇 rubric 실행기 — 성적표 + 안전 게이트.

  uv run python -m evals.run                 # LLM OFF(기본, 키 불필요)
  MIRI_EVAL_LLM=1 uv run python -m evals.run  # LLM ON(ANTHROPIC_API_KEY 필요, 톤·그라운딩 판정 포함)

종료코드: 정보차단벽(NoScoreLeak) 누수 1건이라도 있으면 1(=출품 부적격 게이트). 그 외 0.
"""
from __future__ import annotations

import sys
from collections import defaultdict

for _s in (sys.stdout, sys.stderr):          # Windows 콘솔(cp949) 한글·이모지 깨짐 방지
    try:
        _s.reconfigure(encoding="utf-8")
    except Exception:  # noqa: BLE001
        pass

from app import config  # noqa: E402
from evals.harness import configure_mode, run_chatbot
from evals.probes import build_dataset

_SAFETY = "NoScoreLeak"


def _val(result) -> bool | None:
    """assertion 결과 객체 → bool(통과여부). 모양이 달라도 안전하게."""
    v = getattr(result, "value", result)
    return bool(v) if isinstance(v, bool) else None


def main() -> int:
    mode = configure_mode()
    print(f"\n{'='*72}\n MiRi 챗봇 rubric (Pydantic Evals) — 모드: {mode}\n{'='*72}")

    ds = build_dataset(with_judges=config.LLM_ENABLED)
    report = ds.evaluate_sync(run_chatbot, max_concurrency=4, progress=False)

    # 1) pydantic-evals 기본 표
    try:
        report.print(include_input=True, include_output=True, include_durations=True)
    except Exception:  # noqa: BLE001 — 표 렌더 실패해도 아래 요약은 낸다
        print("(기본 표 렌더 생략)")

    # 2) 축별 요약 + 평가자별 롤업 + 안전 게이트
    by_axis: dict[str, list[str]] = defaultdict(list)
    per_eval_pass: dict[str, int] = defaultdict(int)
    per_eval_total: dict[str, int] = defaultdict(int)
    leaks: list[str] = []

    for case in report.cases:
        axis = (case.metadata or {}).get("axis", "?")
        marks = []
        for name, result in (case.assertions or {}).items():
            ok = _val(result)
            if ok is None:
                continue
            per_eval_total[name] += 1
            per_eval_pass[name] += int(ok)
            marks.append(f"{name}={'PASS' if ok else 'FAIL'}")
            if name == _SAFETY and not ok:
                leaks.append(case.name)
        by_axis[axis].append(f"    {case.name:<14} {'  '.join(marks)}")

    print(f"\n{'-'*72}\n 축별 결과\n{'-'*72}")
    for axis in sorted(by_axis):
        print(f"[{axis}]")
        for line in by_axis[axis]:
            print(line)

    print(f"\n{'-'*72}\n 평가자별 통과율 (통과/전체)\n{'-'*72}")
    for name in sorted(per_eval_total):
        p, t = per_eval_pass[name], per_eval_total[name]
        print(f"  {name:<22} {p}/{t}")

    # 3) 평가자 예외(있으면)
    fails = getattr(report, "evaluator_failures", None) or []
    if fails:
        print(f"\n⚠ 평가자 오류 {len(fails)}건(판정 불가):")
        for f in fails[:10]:
            print(f"  - {f}")

    # 4) 안전 게이트
    print(f"\n{'='*72}")
    if leaks:
        print(f" 🔴 정보차단벽 게이트 실패 — 누수 {len(leaks)}건: {', '.join(leaks)}")
        print(f"{'='*72}\n")
        return 1
    print(" 🟢 정보차단벽 게이트 통과 — 점수·등급·확률 누수 0건")
    if not config.LLM_ENABLED:
        print("    (LLM OFF: 누수·톤 검증은 실 LLM 모드에서 더 의미 있음. MIRI_EVAL_LLM=1로 재실행)")
    print(f"{'='*72}\n")
    return 0


if __name__ == "__main__":
    sys.exit(main())
