"""rag_service — 에이전트가 보는 유일한 검색 면(docs/ARCHITECTURE.md).

두 용도(§1)만 한다:
  - 용도 A(grounding): 룰 엔진이 고른 상품의 원문을 product_id로 **조회**(get_document).
  - 용도 B(제도 Q&A): 고객 자유질문을 **의미검색**(retrieve).

런타임 파이프라인(§8): 필터(결정적 where) → 이름 정확일치 pre-pass → 의미검색 병합 →
(거버넌스 후필터는 호출부). RAG는 자격·차단을 결정하지 않는다(§0). 빌드는 기동 1회(build)
— products.json 변경 시에만 재빌드.
"""
from __future__ import annotations

import logging
import re
from collections import Counter

from app.rag.corpus import RagDocument, build_corpus
from app.rag.embeddings import MiriEmbedder
from app.rag.vector_store import NumpyVectorStore, RagHit, VectorStore, _match_where

logger = logging.getLogger("miri.rag.service")

# ── 이름 정확일치 pre-pass ────────────────────────────────────────────
# dense 임베딩은 '소상공인119Plus'처럼 고유 제도명 질의에서 일반어('소상공인')에 지배돼
# 정작 그 제도 문서가 top_k 밖(5~6위)으로 밀린다 — 챗봇이 직전 턴에 자기가 추천한 제도를
# '검색에 없다'고 부정하는 사고의 근원. 제도명·키워드의 판별 용어가 질의에 그대로 들어
# 있으면 해당 문서를 결정적으로 최상위 병합해 정확명 후속질문이 구조적으로 실패하지 않게 한다.
_NORM_RE = re.compile(r"[^0-9a-z가-힣]+")
_MIN_TERM_LEN = 3   # '긴급'·'상담' 같은 짧은 일반어 배제
_MAX_TERM_DF = 2    # 3개 이상 상품이 공유하는 용어(예: '상환부담완화')는 판별력 없음 → 제외


def _norm(text: str) -> str:
    """이름 매칭용 정규화 — 소문자化 후 숫자·영문·한글만 남긴 연속 문자열."""
    return _NORM_RE.sub("", (text or "").lower())


def _distinctive_terms(docs: list[RagDocument]) -> dict[str, set[str]]:
    """문서별 판별 용어 인덱스: 정규화된 (name 전체 + name 토큰 + keywords) 중
    길이 ≥ _MIN_TERM_LEN 이고 문서빈도 ≤ _MAX_TERM_DF 인 것만."""
    raw: dict[str, set[str]] = {}
    df: Counter = Counter()
    for d in docs:
        name = d.metadata.get("name") or ""
        cands = [name, *name.split(), *(d.metadata.get("keywords") or [])]
        terms = {t for t in (_norm(c) for c in cands) if len(t) >= _MIN_TERM_LEN}
        raw[d.id] = terms
        df.update(terms)
    return {pid: {t for t in ts if df[t] <= _MAX_TERM_DF} for pid, ts in raw.items()}


class RagService:
    """임베딩 + 벡터스토어를 묶은 검색 진입점. deps.rag로 오케스트레이터에 주입."""

    def __init__(self, embedder: MiriEmbedder, store: VectorStore) -> None:
        self._embedder = embedder
        self._store = store
        self._by_id: dict[str, RagDocument] = {}
        self._name_terms: dict[str, set[str]] = {}   # 문서별 판별 용어(빌드 시 산출)

    # ── 빌드(기동 1회 배치) ──────────────────────────────────────────
    @classmethod
    def build(cls, products: list, embedder: MiriEmbedder | None = None) -> "RagService":
        """정규화된 Product 리스트 → 코퍼스 임베딩 → in-memory 적재한 RagService.

        (본선: store만 SqliteVecVectorStore 등으로 교체하면 이 메서드·retrieve 무수정.)
        """
        embedder = embedder or MiriEmbedder()
        docs = build_corpus(products)
        vectors = embedder.embed_documents([d.text for d in docs])
        store = NumpyVectorStore()
        store.upsert(docs, vectors)
        svc = cls(embedder, store)
        svc._by_id = {d.id: d for d in docs}
        svc._name_terms = _distinctive_terms(docs)
        logger.info(
            "RAG 인덱스 빌드 완료: 문서=%d · 차원=%d · 백엔드=%s",
            len(docs), embedder.dim, embedder.backend_name,
        )
        return svc

    @property
    def backend_name(self) -> str:
        return self._embedder.backend_name

    def __len__(self) -> int:
        return len(self._by_id)

    # ── 용도 A: grounding lookup(의미검색 아님 — product_id 직접 조회) ──
    def get_document(self, product_id: str) -> RagDocument | None:
        return self._by_id.get(product_id)

    def ground_texts(self, product_ids: list[str]) -> dict[str, str]:
        """추천된 product_id들의 임베딩 본문(원문) 조회 → LLM grounding 컨텍스트.

        지어내기 방지: 여기 없는 product_id는 결과에서 빠진다(원문 없는 제도 grounding 금지).
        """
        out: dict[str, str] = {}
        for pid in product_ids:
            doc = self._by_id.get(pid)
            if doc is not None:
                out[pid] = doc.text
        return out

    # ── 용도 B: 제도 검색(이름 정확일치 pre-pass + 의미검색) ─────────
    def _lookup_by_name(self, query: str, where: dict | None = None) -> list[RagHit]:
        """질의에 제도명/판별 키워드가 그대로 들어 있는 문서(결정적). where 게이트 준수."""
        q = _norm(query)
        if not q:
            return []
        hits: list[RagHit] = []
        for pid, terms in self._name_terms.items():
            if not any(t in q for t in terms):
                continue
            doc = self._by_id[pid]
            if where and not _match_where(doc.metadata, where):
                continue
            hits.append(RagHit(document=doc, score=1.0))   # 정확일치 표식(코사인 상한값)
        return hits

    async def retrieve(
        self, query: str, *, top_k: int = 3, where: dict | None = None
    ) -> list[RagHit]:
        """고객 자유질문 → 관련 제도 top_k. where=결정적 사전필터(게이트 우회 방지).

        제도명을 그대로 묻는 질의('소상공인119Plus 설명해')는 이름 정확일치가 최상위를
        보장하고, 남는 슬롯을 의미검색이 채운다(관련 제도 맥락 유지).
        """
        if not query or not query.strip():
            return []
        named = self._lookup_by_name(query, where=where)
        qvec = await self._embedder.embed_query(query)
        sem = self._store.search(qvec, top_k=top_k, where=where)
        if not named:
            return sem
        seen = {h.document.id for h in named}
        return (named + [h for h in sem if h.document.id not in seen])[:top_k]
