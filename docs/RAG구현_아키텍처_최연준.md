# 미리(Miri) — RAG 구현 아키텍처

> 작성: 2026-06-10 · 최연준(팀장·백엔드)
> 목적: 나중에 **클린 코드**로 구현할 수 있도록 RAG 설계를 미리 확정한다. 벡터 DB 선택·임베딩·레이어 추상화·Pydantic AI 통합까지.
> 기반: 검증된 Pydantic AI API (`pydantic_ai.Embedder`, `pydantic_ai.embeddings.*`).
> 관련: [시스템 아키텍처](시스템아키텍처_최연준.md) · [백엔드 로드맵](백엔드_작업로드맵_최연준.md)

---

## 0. 가장 중요한 경계 — RAG는 "매처"가 아니다

미리의 금융지원 매칭은 **결정적 룰 엔진**이다(`matching.py`: 자격필터 → 등급게이트 → 자금용도 정렬). **RAG는 이 결정을 절대 대체하지 않는다.**

| | 담당 | 성격 |
|---|------|------|
| **무엇을 추천/차단할지 결정** | 룰 엔진 (`matching.py`) | 결정적 · fail-closed |
| **왜 그게 맞는지 말로 설명** | RAG + LLM | 보조 · 근거 grounding |
| **고객이 자유질문한 제도 찾기** | RAG + LLM | 의미검색 |

> ⚠️ **클린코드 원칙 #1**: RAG 검색 결과가 등급게이트(D 신규대출 차단)를 무력화하면 안 된다. RAG는 "이미 룰이 통과시킨 후보"의 설명을 풍부하게 하거나, "제도 안내" 질문에 답할 뿐이다. 자격·차단 판단은 항상 룰 엔진이 최종.

---

## 1. RAG의 두 가지 용도 (이것만 한다)

**용도 A — 추천 사유 grounding (직원·고객 추천 화면)**
룰 엔진이 고른 상품의 원문(`eligibility_text_raw`·`customer_summary` 등)을 가져와 LLM이 **지어내지 않고** 근거 위에서 추천 사유를 쓴다.

**용도 B — 제도 Q&A (고객 챗봇)**
고객이 "임대료 지원되는 거 있어요?"처럼 **자유 자연어**로 물으면, 21개 상품(+향후 정책문서·FAQ) 코퍼스에서 **의미검색**으로 관련 제도를 찾아 답한다.

> A는 사실상 product_id로 원문을 **조회(lookup)**, B가 진짜 **의미검색(semantic retrieval)**. 둘 다 같은 코퍼스·같은 RagService를 쓴다.

---

## 2. 코퍼스 설계 — 무엇을 임베딩하나

### 2-1. 1차 코퍼스 (예선) — `products.json` 21개

상품 1건 = 문서(chunk) 1개. 검색용 본문과 필터용 메타데이터를 분리한다.

```
임베딩 본문(검색 대상) = name + support_type_label + customer_summary
                         + eligibility_text_raw + keywords(join)
메타데이터(필터·grounding) = product_id · product_type · debt_category
                         · fund_purpose[] · triage_policy · source · apply_url
```

- `eligibility_text_raw`는 `products.py:9` 주석이 명시한 **RAG 임베딩 대상 원문**.
- 메타데이터는 임베딩하지 않고 **그대로 보관** → 검색 후 룰 게이트 재확인·grounding에 사용.

### 2-2. 2차 코퍼스 (본선 확장) — 정책 원문·FAQ
소진공/기업마당 공고 원문, 상담 FAQ, 거버넌스 안내문. 이때는 상품 단위가 아니라 **문단 단위 청킹**으로 전환(아래 §5 청킹 정책).

---

## 3. 임베딩 모델 결정 — 로컬 한국어 SBERT (거버넌스 이유)

Pydantic AI는 `EmbeddingModel` 구현체를 네이티브로 제공한다. 미리는 **로컬 모델**을 1순위로 한다.

| 옵션 | 모델 | 장점 | 단점 |
|------|------|------|------|
| **로컬 ★추천** | `SentenceTransformerEmbeddingModel('BAAI/bge-m3')` | **데이터 외부 유출 없음(정보차단벽)** · 무료 · 오프라인 데모 · 한국어 강함(다국어) | 최초 모델 다운로드, CPU 추론 |
| 로컬(경량) | `...('jhgan/ko-sroberta-multitask')` | 한국어 특화 · 가벼움(768d) | bge-m3보다 일반성↓ |
| API(관리형) | `Embedder('voyage:voyage-3')` 또는 `'openai:text-embedding-3-small'` | 품질·운영 편함 | **차주·상품 텍스트가 외부로 나감 → 거버넌스 충돌** · 비용 · 키 |

> **결정**: 예선·본선 모두 **`BAAI/bge-m3` 로컬 임베딩**. 이유: ①차주/상품 텍스트가 서버를 떠나지 않아 **정보차단벽 원칙과 정합** ②무료·오프라인 데모 안정성 ③한국어 품질. 의존성은 `sentence-transformers`만 추가.
> Anthropic은 자체 임베딩 API가 없다(Voyage 제휴). LLM은 Claude, **임베딩은 로컬**로 분리하는 게 깔끔.

---

## 4. 벡터 DB 결정 — 단계별 (인터페이스 뒤에 숨긴다)

코퍼스가 **21건**이다. 무거운 벡터 DB는 예선엔 과하다. 핵심은 **구현을 인터페이스 뒤에 숨겨, 규모가 커지면 교체만** 하는 것.

| 단계 | 백엔드 | 왜 |
|------|--------|-----|
| **예선 ★추천** | **In-memory (numpy 코사인 유사도)** | 21벡터 = 즉시 · 의존성 0 · Windows 안전 · 데모 무결 |
| 예선(영속 원하면) | **SQLite + `sqlite-vec`** | 프로젝트 SQLite 스택과 일치 · 영속 · 재기동 시 재임베딩 불필요 |
| 본선/실데이터 | **pgvector** 또는 **Qdrant** | 수천~수만 문서·필터링 검색·운영 |

> **결정**: 예선은 **In-memory `NumpyVectorStore`**. 단 반드시 **`VectorStore` Protocol 뒤에** 둔다 → 본선에 `SqliteVecVectorStore`/`PgVectorStore`로 **에이전트·서비스 코드 변경 없이 교체**.
> **클린코드 원칙 #2**: 에이전트·RagService는 "벡터 DB가 무엇인지" 몰라야 한다. `VectorStore` 인터페이스만 안다.

---

## 5. 청킹·인덱싱 정책

- **예선(상품)**: 상품 1건 = 1 청크 (위 §2-1 본문). 21청크.
- **본선(정책문서)**: 문단/조항 단위, 300~500 토큰 + 50 토큰 overlap. 각 청크에 `source_doc`·`section` 메타.
- **정규화**: 임베딩 전 `products_adapter`로 정규화된 canonical 상품을 입력(원본 json의 오타·TODO 값이 코퍼스에 새지 않게).
- **재인덱싱 트리거**: `products.json` 변경 시에만 빌드 배치 재실행(런타임 임베딩 아님). 메타로 `content_hash` 저장해 변경분만 재임베딩.

---

## 6. 클린 아키텍처 — 레이어와 인터페이스

```
backend/
└── rag/
    ├── corpus.py          # products.json → RagDocument[] (본문+메타 생성)
    ├── embeddings.py      # Embedder 래퍼 (모델 1회 상주, embed_query/documents)
    ├── vector_store.py    # VectorStore Protocol + NumpyVectorStore 구현
    ├── index.py           # 인덱싱 파이프라인 (빌드타임 배치 CLI)
    ├── rag_service.py     # 검색 진입점 (retrieve) — 에이전트가 보는 유일한 면
    └── tools.py           # @agent.tool 등록부 (오케스트레이터 연결)
```

**레이어 의존 방향** (단방향, 역류 금지):
```
tools.py → rag_service.py → {embeddings.py, vector_store.py} → corpus.py
(에이전트)   (검색 오케스트레이션)   (임베딩·저장)               (데이터 정규화)
```

---

## 7. 코드 스켈레톤 (인터페이스만 — 구현은 나중에)

> 검증된 Pydantic AI API 기준. 아래는 **계약**이고, 본문 구현은 STAGE 2에서.

```python
# vector_store.py — 백엔드 교체 지점 (Protocol)
from typing import Protocol
from dataclasses import dataclass

@dataclass
class RagDocument:
    id: str                  # = product_id
    text: str                # 임베딩 본문
    metadata: dict           # product_type·fund_purpose·triage_policy·apply_url …

@dataclass
class RagHit:
    document: RagDocument
    score: float             # 코사인 유사도

class VectorStore(Protocol):
    def upsert(self, docs: list[RagDocument], vectors: list[list[float]]) -> None: ...
    def search(self, query_vector: list[float], *, top_k: int = 5,
               where: dict | None = None) -> list[RagHit]: ...
    #            └ where = 메타데이터 필터(예: fund_purpose 포함, triage 노출가능)

# NumpyVectorStore(예선) / SqliteVecVectorStore(본선) 가 이 Protocol을 구현
```

```python
# embeddings.py — 임베딩 모델 1회 상주
from pydantic_ai import Embedder
from pydantic_ai.embeddings.sentence_transformers import SentenceTransformerEmbeddingModel

class MiriEmbedder:
    def __init__(self, model: str = "BAAI/bge-m3") -> None:
        # 로컬 모델 1회 로드(상주). instrument=True → Logfire 자동계측
        self._embedder = Embedder(SentenceTransformerEmbeddingModel(model), instrument=True)

    async def embed_query(self, q: str) -> list[float]:
        return (await self._embedder.embed_query(q)).embeddings[0]

    async def embed_documents(self, docs: list[str]) -> list[list[float]]:
        return list((await self._embedder.embed_documents(docs)).embeddings)
```

```python
# rag_service.py — 에이전트가 보는 유일한 검색 면
class RagService:
    def __init__(self, embedder: MiriEmbedder, store: VectorStore) -> None:
        self._embedder, self._store = embedder, store

    async def retrieve(self, query: str, *, top_k: int = 3,
                       where: dict | None = None) -> list[RagHit]:
        qvec = await self._embedder.embed_query(query)
        return self._store.search(qvec, top_k=top_k, where=where)
```

```python
# tools.py — 오케스트레이터 연결 (RunContext.deps 로 RagService 주입)
from pydantic_ai import RunContext

@orchestrator.tool
async def search_support_programs(ctx: RunContext[MiriDeps], query: str) -> list[dict]:
    """고객 자유질문 → 관련 금융지원 제도 의미검색(용도 B)."""
    hits = await ctx.deps.rag.retrieve(query, top_k=3)
    # 반환 전 거버넌스/표시정책 통과(고객 트랙: 차단상품 제외) — 룰이 최종
    return [{"product_id": h.document.id, **h.document.metadata,
             "snippet": h.document.text[:200], "score": h.score} for h in hits]
```

> `embed_documents`/`embed_query`는 가이드 검증 메서드. `EmbeddingResult.embeddings`는 입력당 벡터 리스트, `.usage.input_tokens`로 토큰 관측 가능.

---

## 8. 런타임 검색 파이프라인 (하이브리드 — 필터 먼저, 시맨틱 나중)

fail-closed를 깨지 않으려면 **구조화 필터를 먼저, 의미검색을 나중에** 한다.

```
질의(고객 질문 또는 상품 grounding 요청)
   │
   ▼
① 메타데이터 사전필터 (결정적)  ← triage 노출가능·자격 region/industry
   │   (where 절: 차단상품 제외)
   ▼
② 의미검색 (임베딩 코사인 top_k)  ← 필터 통과 문서 안에서만
   │
   ▼
③ 거버넌스/표시정책 후필터 (고객 트랙: 점수·D 노출 금지)
   │
   ▼
LLM grounding → 추천사유/제도안내 자연어 생성
```

> **클린코드 원칙 #3**: ①·③(결정적 게이트)은 RagService 밖 또는 `where` 인자로 명시. 의미검색이 게이트를 우회할 수 없게 한다.

---

## 9. 거버넌스·관측

- **정보차단벽**: 로컬 임베딩이므로 차주·상품 텍스트가 외부 API로 나가지 않는다.
- **감사로그**: RAG 검색도 거버넌스 미들웨어를 통과 — 누가·무슨 질의를·어떤 문서를 받았는지 기록.
- **관측성**: `Embedder(..., instrument=True)` → Logfire에 임베딩 호출·토큰·지연 자동계측.
- **출처 표기**: grounding 시 `source`·`apply_url`·`last_verified_at`를 함께 노출(지어낸 제도 금지).

---

## 10. 구현 로드맵 (STAGE 2 내부 순서)

```
1) corpus.py     products.json(정규화) → RagDocument[] 생성·검증
2) embeddings.py  MiriEmbedder (bge-m3 로컬 1회 로드)
3) vector_store.py NumpyVectorStore(Protocol 구현) — 예선
4) index.py       빌드 배치: 임베딩 → upsert (content_hash 변경분만)
5) rag_service.py retrieve(query, top_k, where)
6) tools.py       search_support_programs / ground_recommendation 등록
7) (본선) SqliteVecVectorStore 또는 PgVectorStore로 교체 — 5·6 무수정
```

---

## 11. 결정 요약

| 항목 | 결정 | 비고 |
|------|------|------|
| RAG 역할 | **grounding·제도 Q&A 전용** (매칭 아님) | 룰 엔진이 자격·차단 최종 |
| 임베딩 | **로컬 `BAAI/bge-m3`** (SentenceTransformer) | 정보차단벽·무료·한국어 |
| 벡터 DB(예선) | **In-memory NumpyVectorStore** | 21건, 의존성 0 |
| 벡터 DB(본선) | sqlite-vec / pgvector / Qdrant | Protocol 뒤 교체 |
| 코퍼스(예선) | products.json 21건 (상품=1청크) | `eligibility_text_raw` 중심 |
| 청킹(본선) | 문단 300~500토큰+overlap | 정책문서·FAQ |
| 검색 | **필터(결정적) → 시맨틱 → 후필터** | fail-closed 보존 |
| Pydantic AI | `Embedder` + `@agent.tool retrieve` + `ctx.deps.rag` | instrument=True |
| 추상화 핵심 | **`VectorStore` Protocol** | DB 무지(無知) · 교체 자유 |

> **한 줄**: 임베딩은 로컬(bge-m3), 저장은 예선 in-memory·본선 교체(인터페이스 뒤), 역할은 grounding·제도검색에 한정 — **매칭의 결정적 룰은 RAG가 절대 침범하지 않는다.**
