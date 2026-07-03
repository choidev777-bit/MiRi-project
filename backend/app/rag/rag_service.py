"""rag_service — 에이전트가 보는 유일한 검색 면(docs/ARCHITECTURE.md).

두 용도(§1)만 한다:
  - 용도 A(grounding): 룰 엔진이 고른 상품의 원문을 product_id로 **조회**(get_document).
  - 용도 B(제도 Q&A): 고객 자유질문을 **의미검색**(retrieve).

런타임 파이프라인(§8): 필터(결정적 where) → 의미검색 → (거버넌스 후필터는 호출부). RAG는
자격·차단을 결정하지 않는다(§0). 빌드는 기동 1회(build) — products.json 변경 시에만 재빌드.
"""
from __future__ import annotations

import logging

from app.rag.corpus import RagDocument, build_corpus
from app.rag.embeddings import MiriEmbedder
from app.rag.vector_store import NumpyVectorStore, RagHit, VectorStore

logger = logging.getLogger("miri.rag.service")


class RagService:
    """임베딩 + 벡터스토어를 묶은 검색 진입점. deps.rag로 오케스트레이터에 주입."""

    def __init__(self, embedder: MiriEmbedder, store: VectorStore) -> None:
        self._embedder = embedder
        self._store = store
        self._by_id: dict[str, RagDocument] = {}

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

    # ── 용도 B: 제도 의미검색 ────────────────────────────────────────
    async def retrieve(
        self, query: str, *, top_k: int = 3, where: dict | None = None
    ) -> list[RagHit]:
        """고객 자유질문 → 관련 제도 top_k. where=결정적 사전필터(게이트 우회 방지)."""
        if not query or not query.strip():
            return []
        qvec = await self._embedder.embed_query(query)
        return self._store.search(qvec, top_k=top_k, where=where)
