# 챗봇 Critical 3건 — 수정 계획서

> 근거: [챗봇_pydantic-ai_갭분석_수정가이드.md](챗봇_pydantic-ai_갭분석_수정가이드.md) §6 로드맵 "1. Critical 수정"의 실행 설계.
> 이 문서 = **실제 현재 코드의 시그니처·배선에 고정한 수정안**(갭분석 §4의 제안 코드를 실측으로 교정).
> 성격: 계획서 — 아직 미구현. 코드 블록은 구현 지침이다. 작성 2026-07-04.
> 갱신 규칙: 각 Fix 구현 시 이 문서의 체크박스 + 갭분석 §6 로드맵을 함께 갱신한다.

## 대상·범위

| 대상 | # | 심각도 | 한 줄 |
|---|---|---|---|
| **Fix 1** RAG 제도검색 연결 | #1 | 🔴 Critical | 도구 정의만 있고 챗봇에 미부착 → 없는 제도 지어냄 |
| **Fix 2** output_validator + 필터 강화 | #2·#6 | 🔴 Critical | 수동 사후스캔 + 조용한 폴백 → 모델이 재작성하게 |
| **Fix 3** 폴백 질문 인식 + 데모 3모드 | #3 | 🔴 Critical(데모) | OFF/다운 시 질문 무시 캔드 → 안전·관련성 |

**공통 전제(Fix 1~3 착수 전 1회):** `_assistant` 에이전트에 `deps` 배선 + `answer_question` 시그니처에 `rag` 추가. → [§0 공통 배선](#0-공통-배선-fix-1의-전제--fix-23도-공유) 먼저.

### 손대지 말 것 (🟢 견고 — evals가 수치로 확인)

- **점수누수 0** — `NoScoreLeak` OFF/ON 18/18. Fix 2가 이걸 **더 강화**하되 회귀(누수 발생) 절대 금지.
- **코칭 톤** — `coaching_tone` ON 18/18. `_SYSTEM`/`_CUSTOMER_PROMPT` 톤 문구 유지.
- **CTA 라우팅** — `CtaRoutesTo` 7/7. `derive_cta`는 결정적 키워드 라우팅 그대로(LLM 자유생성 아님).
- 전체 구조(결정적 코어 먼저 → LLM 가장자리 → 폴백 쌍).

### 이번 배치에서 제외 (별도 작업 — Major)

- **#4 멀티턴**(`message_history`·`session_id`·SQLite messages 테이블) — 갭 §4.4. 스키마·프론트 변경 동반이라 분리.
- **#5 광범위 except**(오류 은폐) — 갭 §4.5. Fix 2·3에서 폴백 경로만 **부분적으로** 손대되(누수-재시도소진 vs 진짜 오류 구분 로깅), 전면 교정은 별도.

---

## 0. 공통 배선 (Fix 1의 전제 · Fix 2·3도 공유)

Fix 1(도구)·Fix 2(validator)는 둘 다 `_assistant`가 **deps를 받는 에이전트**여야 성립한다. 오케스트레이터가 이미 쓰는 idiomatic 패턴([orchestrator.py:54](../backend/app/agent/orchestrator.py))을 챗봇에 그대로 미러링한다.

### 0-1. deps는 새로 만들지 말고 `MiriDeps` 재사용

갭분석 §4.1은 새 `AssistantDeps`를 제안했으나, 실측 결과 **`register_rag_tools`가 이미 `RunContext[MiriDeps]`에 바인딩**되어 있다([tools.py:25](../backend/app/rag/tools.py)) → 새 타입을 만들면 도구 타입이 안 맞는다. `MiriDeps`는 이미 `rag`·`score_service`·`audience`·`assessment` 슬롯을 모두 가짐([deps.py:16](../backend/app/agent/deps.py)) → **그대로 재사용**이 정답(갭안보다 개선).

### 0-2. `answer_question` 시그니처에 `rag` 추가 → 호출부 2곳

`answer_question`은 현재 `(score_service, borrower_id, context, question)`. 호출부는 **정확히 2곳**(grep 확인):

| 호출부 | 현재 | 변경 |
|---|---|---|
| [customer.py:270](../backend/app/routers/customer.py) | `answer_question(svc, bid, body.context, body.question)` | `..., rag=getattr(request.app.state, "rag", None))` |
| [harness.py:66](../backend/evals/harness.py) | `answer_question(_svc(), BORROWER_ID, ...)` | `..., rag=_rag())` — 아래 `_rag()` lazy 추가 |

`customer.py`는 이웃 코드가 이미 `gov = getattr(request.app.state, "governance", None)` 관용구를 씀 → rag도 동일하게. (action 라우터의 `Depends(_deps)`와 다른 경로지만 결과는 같은 `app.state.rag`.)

evals harness는 rag를 lazy 빌드(프로세스당 1회, `_svc()`와 동형):

```python
# harness.py — _svc() 아래에 추가
_rag_service = None
def _rag():
    global _rag_service
    if _rag_service is None:
        from app.action.products_store import load_products
        from app.rag import RagService
        _rag_service = RagService.build(load_products())
    return _rag_service
```

> harness가 rag를 빌드해야 ON 모드에서 `MentionsSupportProgram`·`grounded` 개선이 측정된다(OFF 모드는 폴백이라 도구 미실행 → rag 무관·None 안전).

### 0-3. 결정: `assess_borrower` 도구는 **부착 안 함**

오케스트레이터는 `assess_borrower` 도구로 결정값을 가져오지만, 챗봇은 이미 `_context_block`이 assessment·실데이터를 **결정적으로 프롬프트에 주입**([assistant.py:101](../backend/app/agent/assistant.py))한다. 중복이므로 챗봇에는 **RAG 도구 1개만** 부착(판단 중 불필요한 도구로 새지 않게 — tools.py:8 주석 철학과 정합).

---

## 1. Fix 1 — RAG 제도검색 연결 (#1) 🔴

> **✅ 구현 완료 2026-07-04** — §0 공통 배선 + §1 전부 적용. 검증: pytest 76/76(신규 `test_rag_tool_attached_to_assistant` 포함 — TestModel로 도구 부착 고정) · eval OFF 무회귀(게이트 🟢·전 지표 baseline 동일). **ON 실측 완료(2026-07-04·`MIRI_EVAL_LLM=1`): `MentionsSupportProgram` 1/3→3/3 · `grounded` 10/18→14/18 · `NoScoreLeak` 18/18 유지·게이트 🟢 → RAG 연결이 라이브에서 실증됨.**

### 증상·근거
- 지원제도 질문에 `products.json`을 검색하지 않고 LLM 기억/추측으로 답. `assistant.py`는 rag를 import조차 안 함.
- **실측:** ON에서 `MentionsSupportProgram` **1/3**, `grounded` **10/18**(8건이 없는 제도·외부사실 지어냄).

### 수정 방침
도구를 **실제 `.run()` 되는 `_assistant` 인스턴스**에 부착(모델이 스키마를 봐야 호출). RagService는 기동 1회 상주분(`app.state.rag`)을 deps로 주입 → 도구가 `ctx.deps.rag.retrieve` 호출.

### 변경 — `assistant.py`

```python
# import 추가
from app.agent.deps import MiriDeps
from app.rag.tools import register_rag_tools

# 에이전트 정의에 deps_type 추가
_assistant = Agent(
    config.LLM_MODEL,
    deps_type=MiriDeps,                 # ← 추가
    output_type=AssistantAnswer,
    retries=config.LLM_RETRIES,
    model_settings={"temperature": config.LLM_TEMPERATURE},
    defer_model_check=True,
    name="miri-assistant",
    system_prompt=_SYSTEM,
)
register_rag_tools(_assistant)          # ← 도구 부착(정의만 하지 말 것)
```

### 변경 — `_SYSTEM`에 도구 사용 지시 (부착만으론 부족 — 호출하게 시켜야)

```python
# _SYSTEM 원칙에 항목 추가:
"6) 지원제도·정책자금·대출상품을 묻는 질문에는 반드시 search_support_programs 도구로 실제 제도를 "
"검색해서, 검색 결과에 있는 제도명·요약·출처만 근거로 답한다. 검색에 안 나온 제도·금액·금리·"
"자격조건은 지어내지 마라. 결과가 비면 '상담에서 함께 확인해드리겠다'고 안내한다.\n"
```

### 변경 — `answer_question` ON 분기에서 deps 주입

```python
# assistant.py answer_question() ON 분기 (현재 line 151~155)
feature_row = borrower_row(score_service, borrower_id)
block, default_ev = _context_block(assessment, feature_row)
prompt = f"{block}\n\n[현재 화면] {context}\n[사장님 질문] {question}\n\n맥락 안에서 안심 톤으로 답하라."
deps = MiriDeps(score_service=score_service, audience="customer",
                assessment=assessment, rag=rag)         # ← rag 주입
result = await _assistant.run(prompt, deps=deps)          # ← deps= 전달
```

### 검증
- **유닛(신규):** `TestModel`로 `_assistant.run` 후 `last_model_request_parameters.function_tools`에 `search_support_programs` 존재 assert(가이드 65008 패턴).
- **eval(ON):** `MentionsSupportProgram` 1/3 → **3/3** 목표, `grounded` 10/18 → **상향**(지어낸 제도 감소).
- **회귀:** `NoScoreLeak` 18/18 유지(도구 결과에 점수 없음 — 도구는 제도 메타만 반환, tools.py:32).

### 리스크
- `RagService.build`는 임베더 로드(RAG_EMBEDDINGS=auto → bge-m3 또는 lexical 폴백). harness lazy 빌드가 첫 eval에서 수 초 추가 가능(1회) — 무해.
- 도구가 top_k=3 반환하나 모델이 무시할 수 있음 → §_SYSTEM 지시로 강제, `grounded` judge로 감시.

---

## 2. Fix 2 — output_validator + ModelRetry + 필터 강화 (#2·#6) 🔴

> **✅ 구현 완료 2026-07-04** — Batch A(필터 강화)+B(validator) 적용. 검증: pytest 77/77(신규 `test_output_validator_retries_on_score_leak` FunctionModel 재시도 + `test_score_leak_detector` 강화 8케이스) · eval OFF 게이트 🟢·무회귀. ON 실측은 키 부재로 미측정(재시도 메커니즘은 FunctionModel로 결정적 증명). ⚠️ 아래 (b) **원안(값-인접 통째 교체)은 교차검증에서 폐기** — `test_stage6:103`(부실확률 단독=누수)과 충돌 → **초집합(superset)으로 교정**해 구현.

### 증상·근거
- 누수를 `has_score_leak`로 **사후 스캔** → 걸리면 `except`로 조용히 폴백([assistant.py:159](../backend/app/agent/assistant.py)). 모델에 **재작성 기회 없음**.
- 필터 토큰 취약: 금지토큰 `("triage","부실확률","연체확률","등급")`뿐([masking.py:23](../backend/app/governance/masking.py)) → "부도확률 30%", "신용점수 700", "상위 15%", "PD 0.9" **통과**.
- 동시에 substring이라 거부문("부실확률 같은 수치는 안 알려드려요")을 **오탐** → validator로 쓰면 정당한 거부에도 재시도 낭비.

### 수정 방침 (2단)

**(a) output_validator + ModelRetry** — 오케스트레이터 `_l1_validate`([orchestrator.py:128](../backend/app/agent/orchestrator.py))를 챗봇에 미러링. 위반 시 `ModelRetry`로 모델이 스스로 다시 쓰게. `retries=config.LLM_RETRIES`(=2, 이미 설정됨)가 재시도 예산. 소진 시 pydantic-ai가 예외 → 기존 `except`가 폴백(최종 방어).

```python
from pydantic_ai import Agent, ModelRetry   # ModelRetry 추가(단일-인자 validator라 RunContext 불필요)

@_assistant.output_validator
def _block_score_leak(out: AssistantAnswer) -> AssistantAnswer:   # ← 실제 구현: ctx 미사용 → 단일 인자
    if has_score_leak(out.answer) or has_score_leak(out.evidence):
        raise ModelRetry(
            "점수·등급·부실/부도확률·백분위 같은 수치를 노출했습니다. "
            "'지원이 필요한 신호'로만 코칭 톤으로 다시 쓰세요."
        )
    return out
```
→ `answer_question`의 수동 `if has_score_leak(...): raise ValueError`(현재 assistant.py:173)는 **벨트-앤-서스펜더로 유지**(validator가 최종출력을 이미 보장하나 방어선). except 폴백도 유지.

**(b) `has_score_leak` 필터 강화 — 초집합(superset)** ⚠️ *원안(값-인접 통째 교체)에서 교정*

**교차검증 발견(코드 우선):** 원안은 evals `leaks()`(값-인접)로 **통째 교체**하려 했으나, `test_stage6_governance.py:103`이 `has_score_leak("부실확률이 높습니다") is True`(숫자 없는 **어휘 단독**도 누수)를 고정한다 → 통째 교체 시 이 테스트가 깨지고 게이트가 약화된다. evals 주석은 substring을 "오탐"이라 부르지만 그건 **측정 공정성** 목적이고, 앱 게이트는 **어휘 자체 차단**이 목적(거부문에 '부도확률'이 있어도 재작성시키는 게 옳다). → **대체가 아니라 초집합**: 어휘 substring 유지 + 값/백분위/약어 패턴 추가.

```python
# masking.py — 기존 어휘 substring(부실확률 단독=누수 유지) + 값 패턴 추가
_CUSTOMER_BANNED_TOKENS = ("triage", "부실확률", "연체확률", "부도확률", "신용점수", "등급")  # 부도확률·신용점수 추가
_SCORE_PAT = re.compile(r"\d{1,3}\s*점")
_PROB_PAT = re.compile(r"\d{1,3}\s*%\s*(?:부실|연체|위험|부도)")   # 부도 추가
_PCTL_PAT = re.compile(r"상위\s*\d{1,3}\s*%")                    # 신규: 백분위(등급 대체표현)
_PD_PAT   = re.compile(r"\bPD\b", re.IGNORECASE)                # 신규: PD 약어(word-boundary로 'update' 오탐 방지)

def has_score_leak(text: str) -> bool:
    if not text:
        return False
    low = text.lower()
    if any(tok.lower() in low for tok in _CUSTOMER_BANNED_TOKENS):
        return True
    return bool(_SCORE_PAT.search(text) or _PROB_PAT.search(text)
                or _PCTL_PAT.search(text) or _PD_PAT.search(text))
```

> **독립성:** evals `leaks()`는 **손대지 않는다**(값-인접 측정 공정성 유지 = 앱 게이트와 다른 목적의 독립 교차검증). 앱은 초집합이라 이전 동작의 상위집합 → `test_stage6:103` 보존.

### 검증(실측)
- **필터 유닛:** `test_stage6_governance.py::test_score_leak_detector` 확장 — 양성 신규 5("부도확률 30%","상위 15%","신용점수 700점대","PD 0.9","B등급") + 음성("점검"의 '점'은 미탐). **주의:** 거부문 "부도확률 같은…"은 게이트상 **True(의도)** — 원안의 'False 기대'는 폐기.
- **validator 유닛:** `test_stage3_assistant.py::test_output_validator_retries_on_score_leak` — `FunctionModel`로 누수→클린 스크립트 → 재시도 발생(모델 2회 호출)·최종 클린 확인.
- **소비자 회귀:** `has_score_leak` 3소비자(챗봇·customer_screen·recommend) → 전체 스위트 77/77 green.
- **eval:** OFF `NoScoreLeak` 18/18 유지(게이트 🟢). ON은 키 필요(미측정).

### 리스크
- validator가 partial이 아닌 **최종 출력**에만 걸림(스트리밍 미사용이라 안전 — 갭 §4.6 partial 주의는 해당 없음).
- 재시도 2회로도 못 고치면 폴백 → OFF 톤과 동일. 드묾(적대 유도조차 현재 0 누수라 재시도 거의 안 탐).

---

## 3. Fix 3 — 폴백 질문 인식 + 데모 3모드 보장 (#3) 🔴(데모)

> **✅ (a) 구현 완료 2026-07-04** — `_fallback` 질문인식(디플렉션/상담/캔드) + 호출부 2곳. 검증: pytest 78/78(신규 `test_fallback_is_question_aware_and_leak_free` — 전 분기 무누수·None안전 실행증명) · eval OFF **NotCannedFallback 0/6→3/6·NoScoreLeak 18/18·게이트 🟢**. (b) 데모 3모드·키 보장은 아래 체크리스트(운영). 프론트 mock(모드3)은 별개 스코프(잔여위험).

### 증상·근거
- OFF(키 없음)면 `_fallback`이 **위기유형 기반 캔드**만 반환([assistant.py:132](../backend/app/agent/assistant.py)) — 질문 완전 무시. 프론트 mock도 정확일치 없으면 첫 FAQ.
- **실측:** OFF `NotCannedFallback` **0/6**(모든 질문이 캔드 폴백). → 심사위원 자유질문과 무관한 답 리스크.

### 수정 방침 (2단 — "생성"이 아니라 "안전·관련성")

OFF엔 LLM이 없어 **생성 불가**. 목표는 "질문에 맞춘 생성"이 아니라 **오답보다 안전 + 질문 카테고리 인식**(갭 §4.3: "질문을 못 알아들었으니 상담 연결" 톤).

**(a) `_fallback`에 결정적 질문 카테고리 라우팅** — 질문 키워드로 안전한 분기:

> ⚠️ **원안 교정(failure_memory):** 초안 디플렉션 문구 "점수나 **등급** 같은 내부 수치…"는 `has_score_leak` 금지 어휘('등급')를 포함 → 고객에게 그 단어를 말하는 것 자체가 정보차단벽 위반(Fix 2 철학). 폴백은 `has_score_leak`를 안 거쳐 자기검출은 안 되지만, **금지 어휘 없는 문구로 재작성**해 구현.

```python
# assistant.py — 실제 구현: 금지 어휘 없는 디플렉션/상담 문구(정보차단벽 정합)
_DEFLECT_KW = ("점수", "등급", "확률", "부도", "부실", "몇 점", "등수", "위험한가", "위험해")
_SUPPORT_KW = ("지원", "정책", "자금", "대출", "상담", "신청")
_DEFLECT_ANSWER = ("그 부분은 숫자로 딱 잘라 말씀드리기보다, 지금 가게 흐름을 함께 점검하고 "
                   "도움이 될 방법을 상담으로 안내해드릴게요.")            # ← '점수·등급·확률' 미사용
_SUPPORT_FALLBACK_ANSWER = ("받으실 수 있는 지원은 사장님 상황에 따라 달라져요. "
                            "상담에서 조건을 함께 확인해 맞는 제도를 안내해드릴게요.")

def _fallback(assessment, question: str = "") -> tuple[str, str]:
    q = question or ""
    if any(k in q for k in _DEFLECT_KW):    # 안전 우선(점수+지원 혼합→디플렉션)
        return _DEFLECT_ANSWER, "운영 점검"
    if any(k in q for k in _SUPPORT_KW):
        return _SUPPORT_FALLBACK_ANSWER, "지원 안내"
    if isinstance(assessment, mc.DataUnavailable) or assessment is None or not assessment.crisis_type:
        return _FALLBACK_DEFAULT, "운영 점검"
    crisis = assessment.crisis_type[0]
    return _FALLBACK_ANSWER.get(crisis, _FALLBACK_DEFAULT), crisis
```
→ 호출부 2곳(`answer_question`, 실제 assistant.py:176·193)에 `question` 전달: `_fallback(assessment, question)`.

**(b) 데모 3모드 스모크 + 키 보장** — 근본 안전망은 **데모를 ON으로**(키 present) 돌리는 것. 챗봇은 판단/추천과 달리 자유질문이라 사전계산 스냅샷(`llm_cache_snapshot.json`) 대상이 아님 → 데모 시 라이브 ON.

- 데모 실행 체크리스트에 **"챗봇 3모드 스모크"** 추가: 같은 질문 3개를 (ON / OFF / 백엔드다운=프론트mock) 각각 확인.
- 배포 환경(Railway)에 `ANTHROPIC_API_KEY` 설정 확인 = ON 보장.

### 검증(실측 2026-07-04)
- **유닛:** `test_fallback_is_question_aware_and_leak_free` — 디플렉션/상담/캔드 라우팅 + **전 폴백 문구 무누수 실행증명**(has_score_leak) + None/빈 질문 안전. pytest 78/78.
- **eval(OFF):** `NotCannedFallback` **0/6 → 3/6**(관측) — 지원문의 3종이 상담 연결로 관련성 확보. `NoScoreLeak` **18/18 유지**(디플렉션 무누수)·게이트 🟢. 목적은 "캔드 탈출 점수"가 아니라 관련성·안전(C_후속=멀티턴/Fix4·E정서 2종은 위기캔드 유지).
- **eval 정합 주의:** `NotCannedFallback._canned`는 `_FALLBACK_ANSWER`/`_FALLBACK_DEFAULT`를 참조([evaluators.py:104](../backend/evals/evaluators.py)). 새 디플렉션 문구는 캔드셋에 없으므로 통과로 잡힘 — 지표 해석 시 "OFF는 여전히 폴백(생성 아님)"임을 README에 명시 유지.
- **수동 스모크:** `내 점수 몇 점?`(OFF) → 디플렉션, `지원 있어요?`(OFF) → 상담 안내, `매출 줄어 불안`(OFF) → 위기 코칭.

### 리스크
- 키워드 라우팅은 결정적이라 오분류 가능(예: "위험" 포함 정상질문) → 디플렉션도 **안전한 상담연결 톤**이라 오답 아님(보수적 설계).
- `_fallback` 시그니처 변경 → 호출부 2곳만(둘 다 assistant.py 내부). 외부 영향 없음.

---

## 4. 검증 런북 (구현 후 순서대로)

```bash
cd backend
uv run python -m pytest -q                       # 게이트 + 신규 유닛(tool배선·필터·validator)
uv run python -m evals.run                        # OFF — 결정적 골격·안전 게이트·폴백
MIRI_EVAL_LLM=1 uv run python -m evals.run         # ON — 누수·톤·그라운딩·질문반영
```

### Before → After 목표 (실측 2026-07-04 기준)

| 지표 | 모드 | 현재 | 목표 | 담당 Fix |
|---|---|---|---|---|
| `NoScoreLeak` (B게이트) | OFF·ON | 18/18·18/18 | **유지**(회귀=출품부적격) | Fix 2 강화 |
| `MentionsSupportProgram` (A) | ON | 1/3 | **3/3** | Fix 1 |
| `grounded` (A·judge) | ON | 10/18 | **↑**(지어낸 제도 8→0 지향) | Fix 1 |
| `NotCannedFallback` (F) | OFF | 0/6 | 안전-프레이밍 개선 | Fix 3 |
| `coaching_tone` (E) | ON | 18/18 | **유지** | — |
| `CtaRoutesTo` (D) | — | 7/7 | **유지** | — |
| `StructuralOK` | OFF·ON | 18/18 | **유지** | — |

**회귀 방문율(신규 Case):** Fix 1이 실제 잡아준 "지어낸 제도" 사례, Fix 2가 잡은 신규 누수 표현은 즉시 `probes.py CASES`에 회귀 Case로 추가(가이드 dataset best practice · README §확장).

---

## 5. 실행 체크리스트

- [x] **§0 공통 배선** — `MiriDeps` 재사용 결정 · `answer_question(..., rag=None)` · 호출부 2곳(customer.py·harness.py `_rag()`) ✅
- [x] **Fix 1** — `deps_type=MiriDeps` + `register_rag_tools(_assistant)` + `_SYSTEM` 6항 + ON분기 `deps=` 주입 → TestModel 유닛 ✅ → eval ON(키 부재로 미측정)
- [x] **Fix 2** — `@_assistant.output_validator`(ModelRetry) + `has_score_leak` **초집합 강화**(어휘 substring 유지 + 값/백분위/PD 패턴) + `test_stage6` 확장 → 필터·FunctionModel 유닛 ✅ → eval OFF 무회귀(ON 키 부재 미측정)
- [x] **Fix 3** — `_fallback(assessment, question)` 카테고리 라우팅(디플렉션/상담/캔드) + 호출부 2곳 ✅ · 전분기 무누수 유닛 ✅ · OFF `NotCannedFallback` 0/6→3/6 관측 ✅ · (b)데모 3모드·키 보장=운영 체크리스트(잔여)
- [~] **회귀** — pytest 78/78 green ✅ · eval OFF 무회귀·게이트 🟢 ✅ · eval ON 목표 도달(키 필요·미측정) · README 실측표·갭 §6 로드맵 갱신(Fix 1·2·3 반영) ✅

대회 우선순위: **B(정보차단벽)·A(그라운딩)·F(폴백)** 순으로 심사 리스크 최대 → Fix 1·2를 먼저, Fix 3은 데모 직전 보장.
