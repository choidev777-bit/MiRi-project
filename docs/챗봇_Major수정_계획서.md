# MiRi 고객 챗봇 — Major 요소 수정 계획서

> 대상: 🟡 **Major 2건 — ④ 멀티턴 미지원 · ⑤ 오류 은폐(광범위 except)**
> 근거 문서: [챗봇_pydantic-ai_갭분석_수정가이드.md](챗봇_pydantic-ai_갭분석_수정가이드.md)(§3 매핑·§4 수정코드) · [backend/evals/README.md](../backend/evals/README.md)
> 성격: **실행 계획(제안)** — 아래 코드는 미구현. "현재" = 실제 코드(file:line 검증), "목표" = 적용 패턴.
> 작성 2026-07-04. 코드 감사: `assistant.py`·`routers/customer.py`·`db/`·`evals/`·프론트 `AiSheet.tsx`·`orchestrator.py` 정독.

> **✅ 구현 완료 · 상태 갱신(2026-07-04):** Critical #1(RAG)·#2(output_validator)·#3(폴백)이 먼저 커밋(`c39da14`·`aad50b8`)된 뒤 **④⑤를 그 위에 구현**했다. 따라서 §2.1의 "deps 없음" 전제는 폐기 — 현재 코드는 `deps_type=MiriDeps`·RAG 부착 완비. **결과: ④ 멀티턴(`chat_messages`+`agent/chat_store.py`+`answer_question(session_id=)` message_history 왕복·클린 턴만 저장)·⑤ 오류 은폐 제거(예외 3분기·`logger.exception`)·#8 동적 지시문(맥락→`@instructions`로 이력 정결) 완료.** 검증: 전체 backend `pytest 85 passed`(+7 신규)·evals 안전게이트 exit 0(NoScoreLeak 18/18)·**LLM ON 멀티턴 스모크 실증**(턴2가 턴1 지원제도를 이어받음·누수 0·저장 이력 정결)·프론트 build 통과·신규 lint 0. evals에 C축 멀티턴 프로브(코히런스 LLMJudge) 추가. 사전존재 GuidedTour lint는 별도 태스크로 분리.

---

## 0. 한눈에

| 항목 | 지금(문제) | 목표 | 손대는 곳 | 난이도 |
|---|---|---|---|---|
| **④ 멀티턴** | 매 질문 독립. UI는 대화창인데 백엔드는 직전 대화를 못 봄 | 세션별 대화 이력을 저장·복원해 후속 질문 이해 | 백엔드 4파일 + DB 1테이블 + 프론트 3파일 | 중 |
| **⑤ 오류 은폐** | `except Exception` 하나가 LLM장애·안전위반·진짜버그를 뭉뚱그려 조용히 폴백 | 예상 장애 / 안전위반 / 버그를 **분리**하고 버그는 크게 로깅 | 백엔드 1파일(`assistant.py`) | 하 |

**핵심 순서 판단:** ④⑤ 모두 `answer_question()`과 `_assistant` 에이전트를 리팩터한다. Critical(#1 RAG·#2 output_validator·#7 deps)도 **같은 함수·같은 에이전트**를 고친다 → 두 번 갈아엎기·머지 충돌을 피하려면 **Critical(최소 #2·#7)을 먼저 두거나 함께 가는 것을 권장**(§4 참조). Major만 먼저 해도 독립 실행은 가능하되 일부 코드가 임시형이 된다.

---

## 1. 스코프 정의 (무엇을 포함/제외하나)

이 계획서의 "Major"는 **팀장이 이번 세션에서 지정한 2건**(④·⑤)이다. 갭분석 문서 §3은 Major를 4개(#4 멀티턴·#5 테스트·#6 구조화안전·#7 deps)로 매긴다 — 매핑과 처리 방침:

| doc §3 # | 항목 | 이 계획서에서 |
|---|---|---|
| #4 | 멀티턴 미지원 | ✅ **포함 = ④** |
| — | 오류 은폐(광범위 except) | ✅ **포함 = ⑤** (문서엔 §4.2/§4.3에 산재, 팀장이 독립 Major로 승격) |
| #8 | 동적 지시문 | ⊕ ④에 **소규모 동반**(저장 이력에 맥락 중복 방지 — 아래 4.1 설명) |
| #5 | 테스트 빈약 | △ ④⑤ **검증에 필요한 최소분만** 포함. 전면 프레임워크 테스트 스위트는 별도 |
| #6 | 구조화 안전필드 | ⛔ 스코프 밖 — Critical #2(output_validator)와 함께가 자연스러움 |
| #7 | 챗봇 deps 없음 | ⛔ 스코프 밖 — Critical #1(RAG)의 전제. ④는 deps 없이도 가능(§2.1) |

> **결정 필요(팀장):** #5 전면·#6·#7을 이 사이클에 합칠지, Critical 계획서로 넘길지. 본 계획서는 ④⑤에 집중하고 나머지는 §6에 "이월"로 표기.

---

## 2. ④ 멀티턴 대화 (message_history)

### 2.0 왜 (비개발자용)
챗봇 화면은 대화창처럼 위로 말풍선이 쌓이지만, 백엔드는 **매 질문을 처음 온 손님처럼** 받는다. 그래서 "그럼 그건 어떻게 해요?", "아까 말한 그 지원은요?" 같은 후속 질문에서 '그것/아까'가 뭘 가리키는지 모른다. 대화 창구 직원이 **매 문장마다 기억을 잃는** 상태. 고칠 것: 직전 대화를 창고(DB)에 적어뒀다가 다음 질문 때 같이 읽혀준다.

### 2.1 현재 (근거 file:line)
- 요청 계약에 이력·세션 없음 — `AssistantRequest{context, question}` ([customer.py:245](../backend/app/routers/customer.py))
- 챗봇 두뇌 시그니처에 이력 없음 — `answer_question(score_service, borrower_id, context, question)` ([assistant.py:139](../backend/app/agent/assistant.py))
- LLM 호출이 매번 백지 — `await _assistant.run(prompt)` (이력 미전달, [assistant.py:155](../backend/app/agent/assistant.py))
- **프론트는 이미 대화 스레드를 로컬 보유** — `const [chat, setChat] = useState<ChatItem[]>([])` ([AiSheet.tsx:46](../frontend/customer/src/components/sheets/AiSheet.tsx)) — 하지만 서버엔 `postAssistant({ context, question: q })`만 전송([AiSheet.tsx:65](../frontend/customer/src/components/sheets/AiSheet.tsx)) → **이력을 안 보냄**
- DB에 대화 테이블 없음 — `schema.sql`의 8테이블 중 채팅 저장소 없음([schema.sql](../backend/app/db/schema.sql))

### 2.2 목표 패턴 (가이드 57757 — MiRi와 동일 FastAPI+SQLite 스택)
```
messages = load_history(session_id)                       # ① 이전 대화 로드
result   = await agent.run(prompt, message_history=messages)   # ② 이력과 함께 실행
save_history(session_id, result.new_messages_json())      # ③ 이번 턴 저장
# 복원 시: ModelMessagesTypeAdapter.validate_json(blob)
```
비용·PII는 **keep-last-N**(예: 최근 6턴)으로 자른다(가이드 44918 `ProcessHistory`).

### 2.3 수정안 — 백엔드

**(a) DB 테이블 추가** — [`schema.sql`](../backend/app/db/schema.sql) (idempotent DDL 관례 유지)
```sql
-- ⑨ 챗봇 대화 이력 (STAGE 3 멀티턴) — 한 턴 = 한 행(new_messages_json 원본).
CREATE TABLE IF NOT EXISTS chat_messages (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    session_id    TEXT NOT NULL,
    borrower_id   TEXT,
    messages_json TEXT NOT NULL,       -- result.new_messages_json() 한 턴분(JSON 배열)
    created_at    TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_chat_session ON chat_messages(session_id, id);
```

**(b) 저장/로드 헬퍼** — [`db/database.py`](../backend/app/db/database.py) 또는 신규 `agent/chat_store.py`
```python
from pydantic_ai.messages import ModelMessagesTypeAdapter

def load_chat_history(session_id: str, keep_last: int = 6) -> list:
    conn = get_connection()
    try:
        rows = conn.execute(
            "SELECT messages_json FROM chat_messages WHERE session_id=? ORDER BY id",
            (session_id,)).fetchall()
    finally:
        conn.close()
    msgs = []
    for r in rows:
        msgs.extend(ModelMessagesTypeAdapter.validate_json(r["messages_json"]))
    return msgs[-(keep_last * 2):]     # keep-last-N턴(≈ user+model 쌍)

def append_chat_history(session_id, borrower_id, json_bytes, now_iso):
    conn = get_connection()
    try:
        conn.execute(
            "INSERT INTO chat_messages(session_id,borrower_id,messages_json,created_at)"
            " VALUES(?,?,?,?)", (session_id, borrower_id, json_bytes, now_iso))
        conn.commit()
    finally:
        conn.close()
```

**(c) 계약 확장** — [`customer.py:245`](../backend/app/routers/customer.py)
```python
class AssistantRequest(BaseModel):
    context: str
    question: str
    session_id: str | None = None      # ← 추가(하위호환: 없으면 스테이트리스)
```

**(d) 두뇌 배선** — [`assistant.py:139`](../backend/app/agent/assistant.py) (LLM ON 분기에서만)
```python
async def answer_question(score_service, borrower_id, context, question, session_id=None):
    ...
    history = load_chat_history(session_id) if (config.LLM_ENABLED and session_id) else []
    result = await _assistant.run(prompt, message_history=history)   # ⑤와 합류(§3)
    ...
    if session_id:
        append_chat_history(session_id, borrower_id, result.new_messages_json(), _now())
```

**(e) 동적 지시문 동반(#8)** — 지금은 매 턴 '가게 신호 맥락' 블록을 user 프롬프트에 이어붙인다([assistant.py:153](../backend/app/agent/assistant.py)). 이걸 그대로 두면 **저장 이력에 맥락 블록이 턴마다 중복 누적**된다. → 맥락을 `@_assistant.instructions`(deps 기반 동적 지시문)로 옮기면 user 메시지엔 순수 질문만 남아 이력이 깨끗하다. ④와 같이 처리 권장(소규모).

### 2.4 수정안 — 프론트 (`frontend/customer`)
- **세션 ID 생성** — [AiSheet.tsx](../frontend/customer/src/components/sheets/AiSheet.tsx): 시트 열림(대화 시작) 시 `sessionId`를 1회 생성(`useRef(crypto.randomUUID())`), 시트 닫힘/새 대화 때 리셋. `postAssistant({ context, question: q, sessionId })`.
- **타입** — `src/api/types.ts`의 `AssistantRequest`에 `sessionId?: string` 추가.
- **mock** — [customer.ts:132](../frontend/customer/src/api/customer.ts) `postAssistant`는 body 통과만(mock FAQ는 sessionId 무시 — 무해). 프론트 로컬 `chat` 스레드는 이미 있으므로 UI 변경 없음.

### 2.5 검증
- **eval 프로브(C 대화능력 축)** — [probes.py](../backend/evals/probes.py)에 2턴 케이스 추가: (턴1) "지원 뭐 받을 수 있어요?" → (턴2) "**그거** 어떻게 신청해요?" → 턴2 답이 턴1 주제를 이어받는지 `LLMJudge(follow_up_coherent)`. (README가 지적한 미커버 축 C를 실측으로 채움)
- **유닛(프레임워크 테스트, 가이드 65008)** — `FunctionModel`/`capture_run_messages()`로 2번째 `run` 호출에 **직전 메시지가 실려 들어갔는지** assert.
- **하위호환** — `session_id=None`이면 기존 스테이트리스 동작. 기존 3테스트([test_stage3_assistant.py](../backend/tests/test_stage3_assistant.py)) 무변경 통과.

### 2.6 리스크·주의
- **멀티턴은 LLM ON 전용.** OFF/mock은 여전히 스테이트리스(폴백이 질문 무관 = Critical #3 소관). "키 없는 데모"에선 후속질문 기억 없음 → 데모 시 키/스냅샷 보장 전제.
- **PII·비용:** 저장 이력에 사장님 발화가 쌓임 → keep-last-N + (선택) 감사 대상 검토. 점수 누수는 이미 턴별 후검증되므로 이력 재주입도 안전.
- **세션 수명:** "대화 끝"의 정의 = 시트 닫기 → 새 sessionId. 데모는 단순 유지.

---

## 3. ⑤ 오류 은폐 (광범위 except)

### 3.0 왜 (비개발자용)
지금은 LLM 호출 구간을 **커다란 그물 하나**(`except Exception`)로 감싼다. 그래서 (a) 진짜 네트워크 장애든, (b) 안전규칙 위반(점수 누수)이든, (c) **우리 코드의 버그**든 — 전부 "LLM 실패"라는 한 줄 경고만 남기고 똑같이 정해진 답으로 조용히 바꿔친다. 문제: **버그가 장애로 위장**되어, 데모가 은근히 품질 낮은 폴백으로 떨어져도 아무도 눈치 못 챈다. 원인 추적용 스택트레이스도 안 남는다.

### 3.1 현재 (근거) — [assistant.py:154–163](../backend/app/agent/assistant.py)
```python
try:
    result = await _assistant.run(prompt)
    out = result.output
    answer = out.answer.strip()
    evidence = out.evidence.strip() or default_ev
    if has_score_leak(answer):              # 안전위반을 '예외'로 던져…
        raise ValueError("score leak in assistant answer")
except Exception as e:  # noqa: BLE001      # …같은 그물로 잡아 조용히 폴백
    logger.warning("assistant LLM 실패 → 결정적 폴백: %s", e)
    answer, evidence = _fallback(assessment)
```
**세 가지가 한 처리로 뭉침:** (a) LLM 장애, (b) 누수(우리가 raise), (c) 예상 못한 버그(`_context_block`의 KeyError, `borrower_row` None 등). 게다가 (c)를 `warning`으로 처리 → 스택 없음.

> 같은 패턴이 [runner.py:118](../backend/app/agent/runner.py)에도 있으나, 그쪽은 `asyncio.wait_for` **TimeoutError가 명시적**이라 상대적으로 방어적. 스코프는 `assistant.py` 우선, runner는 "정합 권장" 노트(§6).

### 3.2 목표 패턴 (오케스트레이터 정합)
오케스트레이터는 이미 idiomatic하게 처리한다 — [orchestrator.py:128 `_l1_validate`](../backend/app/agent/orchestrator.py)가 누수를 `ModelRetry`로 되던져 **모델이 재작성**하고, retries 소진 시에만 폴백([runner.py 주석](../backend/app/agent/runner.py)). 챗봇도 같은 철학으로:
1. **예상 LLM 장애**(타임아웃·모델오류·retries 소진) → 조용한 폴백 OK(데모 안전).
2. **안전위반(누수)** → (Critical #2 이후) `output_validator`+`ModelRetry`가 처리 → 이 try에서 leak-branch **삭제**. #2 전까진 별도 브랜치로 임시 유지.
3. **예상 못한 버그** → `logger.exception`(스택·error 레벨)으로 **크게** 남긴다. 데모 500은 막되(최종 폴백 유지), **은폐는 안 한다**.

### 3.3 수정안 — [`assistant.py`](../backend/app/agent/assistant.py)
```python
from asyncio import TimeoutError as _AsyncTimeout
from pydantic_ai.exceptions import ModelHTTPError, UnexpectedModelBehavior  # 정확 경로 확인 필요

try:
    result = await _assistant.run(prompt, message_history=history)   # ④와 합류
    out = result.output
    answer = out.answer.strip()
    evidence = out.evidence.strip() or default_ev
    # (#2 도입 후 이 블록 삭제 — output_validator가 대체)
    if has_score_leak(answer) or has_score_leak(evidence):
        logger.warning("정보차단벽 누수 감지 → 안전 폴백")
        answer, evidence = _fallback(assessment)
except (_AsyncTimeout, ModelHTTPError, UnexpectedModelBehavior) as e:
    logger.warning("assistant LLM 장애(예상) → 결정적 폴백: %s", e)   # 정상 폴백 경로
    answer, evidence = _fallback(assessment)
except Exception:
    logger.exception("assistant 예상치 못한 오류 → 안전 폴백(원인 조사 필요)")  # 은폐 금지: 스택 남김
    answer, evidence = _fallback(assessment)
```
**변화 3가지:** (a) 예상 장애 ↔ 진짜 버그 분리, (b) 버그는 `warning`→`exception`(스택·error), (c) 누수는 자기 브랜치(그리고 #2가 오면 통째 삭제).

### 3.4 검증
- **유닛(가이드 65008)** — `FunctionModel`로 강제 예외 → (i) 예상 타입이면 `warning`+폴백, (ii) `_context_block`에 강제 버그 주입 시 `logger.exception` 호출 & **500 아님**을 `caplog`로 레벨 assert.
- **회귀** — 정상 응답에 영향 없음(기존 3테스트 통과). eval 성적 무회귀.

### 3.5 리스크
- 좁힌 `except`가 **새 예외 타입을 놓칠** 수 있음 → 최종 catch-all(`except Exception` + `logger.exception`)이 완충. 즉 "안전은 유지, 로깅만 정직."
- pydantic-ai 예외 클래스 import 경로는 구현 시 실확인(버전차) — 최종 catch-all이 있으므로 오분류돼도 데모는 안전.

---

## 4. 의존성·순서 (중요)

```
                ┌─ 같은 함수 answer_question() · 같은 에이전트 _assistant 를 리팩터 ─┐
 Critical #2 (output_validator+ModelRetry) ──┐
 Critical #7 (deps=AssistantDeps)          ──┼──▶  ④ 멀티턴        ⑤ 오류 은폐
 Critical #1 (RAG 도구 등록)                ──┘        │                │
                                                  └─ #8 동적지시문 동반 ─┘
```

- **권장: Critical(최소 #2·#7) 먼저 또는 함께.** 이유:
  - #2가 들어오면 ⑤의 **누수 leak-branch가 삭제**되어 최종형이 깔끔(임시코드 안 만듦).
  - #7 deps가 들어오면 ④의 동적 지시문(#8)이 `ctx.deps` 기반으로 자연스럽게 붙음.
- **Major를 먼저 해도 독립 실행 가능** — 단 ⑤는 leak-branch 포함 임시형, ④는 deps 없이 `message_history`(run kwarg라 deps 불필요)로. 이후 Critical 병합 시 leak-branch 제거·deps 결합의 소규모 재작업 발생.
- **결론:** 팀장이 Critical을 곧 착수한다면 **④⑤를 Critical과 한 브랜치에서 같이**, 아니라면 **⑤(하·독립) → ④(중) 순**으로 먼저.

---

## 5. 통합 검증 (전/후 회귀)

```bash
cd backend
uv run python -m pytest -q                       # 기존 3 + 신규 유닛(멀티턴·오류분기)
MIRI_EVAL_LLM=1 uv run python -m evals.run        # ON: 톤·그라운딩·멀티턴(신규 C축)
uv run python -m evals.run                        # OFF: 결정적 골격·안전 게이트
```
- **안전 게이트 무회귀** — `NoScoreLeak` 18/18 유지([test_chatbot_evals_gate.py](../backend/tests/test_chatbot_evals_gate.py) 종료코드 0). Major 작업이 B(정보차단벽)를 건드리지 않음을 수치로 고정.
- **C 대화능력 신규 실측** — 멀티턴 프로브 통과율이 0→양수로 오르는지(README 성적표에 행 추가).
- **하위호환** — `session_id` 미전송·`config.LLM_ENABLED=False` 경로 기존 동작 유지.

---

## 6. 실행 체크리스트

**⑤ 오류 은폐 (하·독립 — 먼저 권장)**
- [ ] `assistant.py` except 3분기화(예상장애/누수/버그) + `logger.exception`
- [ ] `FunctionModel` 유닛: 예외분류·`caplog` 레벨·비500 assert
- [ ] (정합) `runner.py:118` 동일 정리 여부 팀 결정

**④ 멀티턴 (중)**
- [ ] `schema.sql` `chat_messages` 테이블 + 인덱스
- [ ] 저장/로드 헬퍼(`chat_store.py`) + keep-last-N
- [ ] `AssistantRequest.session_id` + `answer_question(..., session_id)` 배선
- [ ] `@_assistant.instructions` 동적 지시문 이전(#8 동반) — 이력 정결화
- [ ] 프론트: `AiSheet` sessionId 생성·전송 + `types.ts` 타입 + mock 통과
- [ ] eval C축 2턴 프로브 + `capture_run_messages` 유닛

**공통**
- [ ] `pytest -q` + evals ON/OFF 전/후 비교, 안전 게이트 0 확인
- [ ] 본 문서 §1 표 + 갭분석 §6 로드맵 "3. Major 수정" 체크박스 갱신

---

## 7. 이월(스코프 밖 — 별도 결정)

| 항목 | 왜 이월 | 어디서 |
|---|---|---|
| doc #6 구조화 안전필드(`risk:int`/`block_card:bool`) | output_validator와 한 몸 | Critical #2 계획 |
| doc #7 챗봇 deps 전면 | RAG의 전제 | Critical #1 계획 |
| doc #5 프레임워크 테스트 **전면** 스위트 | 본 계획은 ④⑤ 검증 최소분만 | 테스트 강화 계획 |
| 스트리밍(#9) | UX 개선, 안전 게이트와 상충 주의(가이드 45806) | Minor 사이클 |
