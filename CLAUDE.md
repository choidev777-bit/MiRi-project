# 미리(Miri) — 프로젝트 루트 (백엔드 팀장 작업 컨텍스트)

> JB금융그룹 Fin:AI Challenge 출품작. 이 파일은 **최연준(팀장·백엔드)** 관점의 세션 시작용 요약이다.
> 백엔드 상세 로드맵: [docs/백엔드_작업로드맵_최연준.md](docs/백엔드_작업로드맵_최연준.md)

---

## 0. 이게 뭐하는 프로젝트인가 (3줄)

- **무엇을**: 전북·전남 요식업 소상공인의 부실(연체)을 **미리** 예측하고 선제 개입하는 AI Agent 서비스.
- **왜**: 지방은행 무수익여신 급증 문제(파이낸셜뉴스 2026-05-25) → 관계금융을 AI로 규모화.
- **레퍼런스**: 우리은행 '시그널'(2025 금융AI챌린지 대상작)을 벤치마크, 양방향·검증·거버넌스로 차별화.

## 1. 서비스 구조 — AI Agent 4단계 루프

```
판단(Judge) → 행동(Act) → 검증(Verify) → 개선(Improve)
  점수·위기     추천·자금     개입 전후      재학습
  유형 진단     매칭·자연어    효과 추적      판단 정교화
```

- **양방향 2트랙**: 고객앱(모바일, JB뱅크앱 임베드) + 직원앱(데스크탑, HITL 승인 게이트)
- **하이브리드 판단**: 정형(숫자)=룰/ML(LightGBM), 비정형(리뷰)=LLM

## 2. 팀 구성·산출물 (작업 루트 `C:\Users\KDA 6\Documents\MiRi-Project\`)

| 팀원 | 역할 | 산출물 | 상태 |
|------|------|--------|------|
| **최연준**(나) | 팀장·백엔드 | `backend/`(예정) FastAPI 통합 허브 | 로드맵 확정, 스키마 어댑터 착수 전 |
| 이재용 | 평가모델 | `miri_credit/` (LightGBM+SHAP, Pydantic 계약) | ✅ ML·추론계약 거의 완성 |
| 김설빈 | 데이터 | `data/` (차주·상품·거버넌스·리뷰 더미) | ✅ 완성, `demo_*` 실점수 병합대기 |
| 김민기 | UI/UX | `MIRI Design System/` (React 18 컴포넌트+클릭스루) | ✅ 완성 |
| 안치수 | 프론트 | GitHub `choidev777-bit/project-miri` (재작성 예정) | 🔄 |

## 3. 백엔드(나)의 역할 = 통합 허브

이재용이 **판단·행동의 결정적 로직을 Pydantic 계약까지 완성**해 둠.
백엔드는 그 위에 얹는다 (점수 로직 재구현 ❌, wrap·오케스트레이션만 ⭕):

1. **Pydantic AI 오케스트레이터** + LLM 자연어화 + RAG (Claude Sonnet 4.6)
2. **FastAPI** 서버 (SQLite, Logfire 관측)
3. **거버넌스** (동의 체크·감사로그·마스킹/정보차단벽)
4. **검증/개선 루프** (개입 전후 추적, 인과 분리)
5. **스키마 어댑터** ★1순위 — 모델 출력 ↔ 화면 데이터 변환

### 이재용이 만든 "내가 감쌀" 핵심 진입점
- `assessment.py` → `assess_borrower(service, id)` → **`RiskAssessment`** (★단일 진입점, @orchestrator.tool)
- `score_service.py` → `ScoreService.load_model()`(기동1회) / `score_borrower` / `explain_borrower` / `contribs_borrower`
- `crisis_type.py` → `shap_to_crisis_type()` (위기유형 6종)
- `funding.py` → `funding_plan()` / `matching.py` → `match_for_borrower()` (LLM Top2~3 압축은 내 몫)

## 4. ★1순위 과제 — 스키마 어댑터 (왜 1순위인가)

이재용 모델과 김민기 화면이 **다른 어휘**를 씀. 어댑터가 팀원 변경을 한 곳에서 흡수하는 완충재.

| 개념 | 이재용 모델 | 김민기 화면 | 변환 |
|------|-------------|-------------|------|
| 점수 | `score_12m` 0~1 | `score` 0~100 | `round(×100)` |
| 등급 | `triage` A/B/C/D | `grade` | 그대로, 라벨만 |
| 위험유형 | `crisis_type` 6종 | `arche` 8종 | **6↔8 매핑 (1:1 아님 → 김민기 협의 필요)** |
| 근거 | SHAP feature/value/dir | `shap{name,impact,dir}` | 피처명→한글 라벨 |

> 위기유형6: 현금경색·매출위기·부채과다·창업초기·운영불안·입지위기
> arche8: cashgap·sales·cost·settle·seasonal·card·newstore·stable
> **권장: 모델 crisis_type을 SSOT로 삼고 화면 arche를 맞춘다.**

## 5. 작업 진행 순서

```
STAGE 0(서버 셋업) → 1(판단/오케스트레이터) → 2(행동/RAG) → 3(챗봇)
→ 4(검증) → 5(개선) → 6(거버넌스) → 7(리뷰 하이브리드)
스키마 어댑터는 STAGE 0 직후, 프론트 연결 전 단계.
```

**프론트(안치수) 연결 시점**: 스키마 어댑터 완성 + API 엔드포인트 확정 후 API 계약 전달.
**팀원이 산출물 수정해도 STAGE 0(서버 틀)은 재작업 불필요** — 스키마 어댑터만 고치면 됨.

## 6. 확정 기술 결정

| 항목 | 결정 |
|------|------|
| AI Agent | Pydantic AI |
| LLM | Claude Sonnet 4.6 |
| 백엔드 | **FastAPI** |
| DB | SQLite (예선 데모) |
| 관측성 | Logfire (`configure()` + `instrument_pydantic_ai()`) |
| Python | **uv + Python 3.11** (`uv run python` 필수, bare python 금지) |
| 프론트 | PWA 통합 (고객 모바일 / 직원 데스크탑) |

## 7. 데모 척추 — 박진철 앵커 (절대 기준, 모든 데모 이 차주로)

- B-HERO-001 박진철 / 정읍 한식당 / 전북 정읍 / 한식 / RM-001(최연준)
- **앵커월(데모 today) = 2025-10** (위기 피크 · 데이터·백엔드 `ANCHOR_MONTH` 정합. ※구 "2026-02"는 28피처 재학습 전 stale 표기)
- 점수: 3m 0.88 / 6m 0.91 / **12m 0.90, triage D**, 현금경색 (28피처 재고정, D6)
- SHAP top3: ①고정비 미납 4건 ②**리뷰: 양·메뉴 축소(현금경색 신호)** ③주계좌 평잔 55만원 (동네평균 대비 매출 −54%는 4위로 밀림)
- 개입 2025-11-15: `loan119`(구제성, **신규대출 아님**) → before 0.900(D) → after 0.148(A), Δ−0.752
- ⚠️ "통장 −180만원/D-5"는 **UX 현금흐름 카드(예시 레이어)**, 모델은 일별 잔고예측 없음.

## 8. 심사 기준 (5개 항목 × 20점)

판단·행동·검증 **필수 포함**. 검증가능성·윤리·설명가능성(거버넌스)이 20점 → 거버넌스 중요.

## 9. 리뷰 하이브리드 채점 (2026-06-13 갱신, D1)

- 리뷰(비정형) → Pydantic AI agent가 **5개 이진신호(rv_*)로 수치화** → LightGBM **28피처**에 직접 반영(23→28).
- 박진철 위기월 SHAP 위험사유에 **"리뷰: 양·메뉴 축소(현금경색 신호)"** 표시 = 머니샷(12m SHAP #2).
- 구현: `review_llm_extract.py`(0/1 추출) + `model.py` FEATURE_COLS rv_* 5종 + `synthetic_data.py` 잠재 파생.
- 🚫 (폐기 D1) 리뷰 **1~5 운영건강도 채점 트랙 폐기** → `review_score.py`는 `src/_deprecated/`로 이동, 화면 추세차트(C2/E3)도 폐기.
- 계획: [docs/리뷰_하이브리드_통합_계획서_최연준.md](docs/리뷰_하이브리드_통합_계획서_최연준.md)

---

## 환경 주의

- **Python 단독 호출 금지. `uv run python` 사용** (miri_credit 정합).
- 플랫폼: Windows 11 / PowerShell.
- 자동 메모리: `C:\Users\KDA 6\.claude\projects\C--Users-KDA-6-Documents-MiRi-Project\memory\` (세션 간 유지).
