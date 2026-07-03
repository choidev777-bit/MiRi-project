"""RAG 레이어 (STAGE 2 · 행동) — grounding·제도 Q&A 전용.

docs/ARCHITECTURE.md 정합:
- 역할 경계(§0): RAG는 '매처'가 아니다. 무엇을 추천/차단할지는 **결정적 룰 엔진**(matching)이
  최종 결정한다. RAG는 ①룰이 고른 상품의 추천사유 grounding(용도 A) ②고객 자유질문 제도검색
  (용도 B)에만 쓴다. 자격·차단 판단을 RAG가 침범하지 않는다(fail-closed 보존).
- 추상화 핵심(§4): 에이전트·RagService는 '벡터 DB가 무엇인지' 모른다. `VectorStore` Protocol만
  안다 → 본선에 sqlite-vec/pgvector로 교체 시 service·tool 코드 무수정.
- 임베딩(§3): 로컬 bge-m3 1순위. 단 설치 전/오프라인 데모에서도 굴러가도록 의존성 0 lexical
  폴백으로 degrade(LLM_ENABLED·Logfire if-token-present와 동일 철학).

레이어 의존(단방향, 역류 금지): tools → rag_service → {embeddings, vector_store} → corpus.
"""
from __future__ import annotations

from app.rag.corpus import RagDocument, build_corpus
from app.rag.embeddings import MiriEmbedder
from app.rag.rag_service import RagHit, RagService
from app.rag.vector_store import NumpyVectorStore, VectorStore

__all__ = [
    "RagDocument",
    "build_corpus",
    "MiriEmbedder",
    "RagService",
    "RagHit",
    "VectorStore",
    "NumpyVectorStore",
]
