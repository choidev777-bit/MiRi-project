"""MiRi 고객 챗봇 품질 평가(rubric) — Pydantic Evals 구현.

종이 rubric(docs/챗봇_pydantic-ai_갭분석_수정가이드.md §5)을 실행 가능한 채점 스위트로.
- probes.py   : 8축 프로브(Case) — 질문 + 기대 + 축
- evaluators.py: 채점 규칙(Evaluator) — 결정적 게이트 + LLM 판정
- harness.py  : 챗봇 task(answer_question 호출) + 모드(LLM ON/OFF)
- run.py      : `uv run python -m evals.run` → 성적표 + 안전 게이트 종료코드

이 패키지는 tests/와 분리(무거운 score_service 빌드가 유닛테스트를 늦추지 않게).
"""
