# backend/ — FastAPI 통합 허브

miri_credit(결정엔진)을 **wrap**하고 오케스트레이터·RAG·거버넌스·검증/개선·화면 어댑터를 얹는다.
**점수 로직 재구현 금지.** 전체 구조·파급 경로는 [docs/ARCHITECTURE.md](../docs/ARCHITECTURE.md), STAGE별 상세는 [README.md](README.md).

## 레이어 규칙 (새 코드를 어디에 두나)

- `app/routers/` — 얇은 HTTP 경계만. 빌더·변환 로직은 넣지 않는다.
- `app/adapters/` — 결정값 → 화면 계약(프론트 `types.ts`) 변환. 화면 필드가 바뀌면 여기.
- `app/agent/`(판단·챗봇) · `app/action/`(추천·대본) · `app/verification/` · `app/improve/` · `app/governance/` · `app/rag/` — 도메인 서비스.
- miri_credit 접근은 **`from app import miri_credit_bridge as mc` 단일 관문만** (`miri_credit_bridge.py`가 sys.path 부트스트랩).

## 수정 시 주의

- 데이터 접근 엔드포인트는 `governance/gate.py`의 `guard_and_audit`로 감쌀 것 — 필수동의 철회 시 503(fail-closed)이 대회 요구사항.
- LLM 경로는 항상 결정적 폴백과 쌍으로: 키 없음/오류 시에도 데모가 동작해야 한다(`agent/runner.py` 패턴).
- 고객 응답에 점수·등급 어휘 금지 — `masking.py` 순수함수 SSOT + L1 validator + `has_score_leak`.
- 상주 리소스(모델·상품·RAG·거버넌스)는 lifespan에서 1회 로드(`main.py`) — 요청마다 재로드 금지.

## 관련 파일 5

`app/main.py`(기동·라우터 등록) · `app/miri_credit_bridge.py`(관문) · `app/credit_service.py`(ScoreService 상주+앵커월) · `app/governance/gate.py` · `app/adapters/schemas_screen.py`(화면 계약)

## 테스트

```bash
cd backend && uv run python -m pytest -q   # bare pytest 금지. LLM OFF·시드 tmp DB·헤르메틱
```

사전 준비(최초 1회): `cd ../miri_credit && uv run python src/build_artifacts.py`
