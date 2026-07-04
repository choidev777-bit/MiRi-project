# MiRi — 소상공인 부실 선제예방 AI 에이전트 (JB Fin:AI Challenge 출품작)

관계금융의 AI 규모화. **결정적 코어(모델·룰) + LLM 가장자리(서술·코칭)**, 양방향 2트랙(고객/직원).
**구조 전체 지도 = [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)** — 서브시스템 15개·의존 흐름·"X를 바꾸면" 파급 표.

## 모듈 지도

| 경로 | 역할 | 진입점 · 상세 |
|---|---|---|
| `backend/` | FastAPI 통합 허브 — 판단·행동·검증·개선·거버넌스·RAG·화면 어댑터 | `app/main.py` · [backend/CLAUDE.md](backend/CLAUDE.md) |
| `frontend/customer/` | 고객앱(React+TS+Vite) — 점수·등급 비노출, 코칭 톤 | `src/api/customer.ts` · [CLAUDE.md](frontend/customer/CLAUDE.md) |
| `frontend/employee/` | 직원 콘솔 — 위험점수 0~100·SHAP 사유 노출 | `src/api/staff.ts` · [CLAUDE.md](frontend/employee/CLAUDE.md) |
| `miri_credit/` | 조기경보 모델(LightGBM+SHAP 28피처) + 결정적 매칭 룰 | `src/model.py` · [miri_credit/CLAUDE.md](miri_credit/CLAUDE.md) |
| `data/` | 김설빈 원천 CSV·products.json — DB 시드·시연 데이터 원천 | `data/README.md` |

## 자주 하는 작업 → 시작 지점

- 점수·위기유형·SHAP 사유 → `miri_credit/src/model.py`·`crisis_type.py` (백엔드는 wrap만 — **점수 로직 재구현 금지**)
- API 응답·화면 필드 → `backend/app/adapters/` (계약 SSOT = 프론트 `src/api/types.ts`)
- 추천·차단 규칙 → `miri_credit/src/matching.py` + `backend/app/action/`
- 동의·감사·마스킹 → `backend/app/governance/`

## 핵심 명령

```bash
cd miri_credit && uv run python src/build_artifacts.py    # 최초 1회 — artifacts/는 gitignore
cd backend && uv sync && uv run python -m app.db.seed && uv run uvicorn app.main:app --reload --port 8000
cd backend && uv run python -m pytest -q                  # 테스트 (LLM OFF 결정적)
cd frontend/customer && npm run dev                        # employee도 동일 (dev/build/lint)
```

## 가처스 (위반 시 조용히 깨지는 것)

- Python은 반드시 `uv run`(3.11). bare `pytest` 금지 — app 경로를 못 잡는다.
- 백엔드→miri_credit 접근은 `from app import miri_credit_bridge as mc` **단일 관문만** (miri_credit 내부는 bare import 관례 — 직접 import하면 ModuleNotFoundError).
- **고객 트랙에 점수·등급·PD 노출 금지** — 정보차단벽(`governance/masking.py`)·L1 validator·`has_score_leak` 후검증이 3중 차단. 고객 화면 어휘는 건강도 4축·4단계 상태만.
- 앵커 서사 고정: 박진철=`B-HERO-001`, 피크 2025-10(D) → 개입 → 회복(A). `config.ANCHOR_MONTH` 임의 변경 금지(데모 전체가 이 서사에 정합).
- 프론트 `tryApi`는 백엔드 부재 시 mock 폴백(시연 100% 동작 설계) — mock 파일은 데드코드가 아니다.

건강 점검·정리 후보 목록: [docs/ai-ready/step1-health-notes.md](docs/ai-ready/step1-health-notes.md)
