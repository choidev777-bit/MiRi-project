"""vector_store — VectorStore Protocol + 예선 NumpyVectorStore.

docs/ARCHITECTURE.md 결정·클린코드 원칙 #2: 에이전트·RagService는 '벡터 DB가 무엇인지' 모른다.
이 Protocol만 안다 → 본선에 SqliteVecVectorStore/PgVectorStore로 service·tool 무수정 교체.

예선 = In-memory numpy 코사인 유사도(21벡터, 의존성 0, Windows 안전). 임베딩이 L2 정규화
벡터를 주므로 유사도 = 행렬·질의벡터 내적(정규화 불필요).

`where`(메타데이터 사전필터)는 §8 ① 결정적 게이트의 자리 — 의미검색이 게이트를 우회하지
못하게 호출부가 명시한다(클린코드 원칙 #3). 본 구현은 등가/포함 매칭만 지원(충분).
"""
from __future__ import annotations

from dataclasses import dataclass
from typing import Any, Protocol

import numpy as np

from app.rag.corpus import RagDocument


@dataclass
class RagHit:
    document: RagDocument
    score: float                         # 코사인 유사도(정규화 내적)


class VectorStore(Protocol):
    """벡터 저장·검색 계약(교체 지점). 구현은 이 면만 노출한다."""

    def upsert(self, docs: list[RagDocument], vectors: np.ndarray) -> None: ...

    def search(
        self, query_vector: np.ndarray, *, top_k: int = 5, where: dict | None = None
    ) -> list[RagHit]: ...


def _match_where(meta: dict[str, Any], where: dict[str, Any]) -> bool:
    """결정적 메타 필터. where의 모든 키를 만족해야 통과.

    규칙(등가/포함):
      - where 값이 list  → meta 값(스칼라/리스트)과 **교집합이 있어야** 통과(예: fund_purpose).
      - meta 값이 list   → where 값이 그 안에 포함되어야 통과.
      - 그 외            → 등가(==) 비교.
    None 값 키는 무시(필터 미적용).
    """
    for key, want in where.items():
        if want is None:
            continue
        have = meta.get(key)
        if isinstance(want, (list, tuple, set)):
            have_set = set(have) if isinstance(have, (list, tuple, set)) else {have}
            if have_set.isdisjoint(set(want)):
                return False
        elif isinstance(have, (list, tuple, set)):
            if want not in have:
                return False
        elif have != want:
            return False
    return True


class NumpyVectorStore:
    """예선 in-memory 저장소(numpy). VectorStore Protocol 구현."""

    def __init__(self) -> None:
        self._docs: list[RagDocument] = []
        self._matrix: np.ndarray | None = None     # (n, dim) float32 L2-정규화

    def __len__(self) -> int:
        return len(self._docs)

    def upsert(self, docs: list[RagDocument], vectors: np.ndarray) -> None:
        """문서+벡터 적재(전량 재빌드 가정 — 21건, 부분 upsert 불필요)."""
        if len(docs) != len(vectors):
            raise ValueError(f"docs({len(docs)})와 vectors({len(vectors)}) 길이 불일치")
        self._docs = list(docs)
        self._matrix = np.asarray(vectors, dtype=np.float32)

    def search(
        self, query_vector: np.ndarray, *, top_k: int = 5, where: dict | None = None
    ) -> list[RagHit]:
        if self._matrix is None or not self._docs:
            return []
        q = np.asarray(query_vector, dtype=np.float32)
        sims = self._matrix @ q                      # 정규화 벡터 → 내적=코사인

        # ① 메타 사전필터(결정적): 통과 인덱스만 후보(§8 ①, 게이트 우회 방지)
        if where:
            allowed = [i for i, d in enumerate(self._docs) if _match_where(d.metadata, where)]
            if not allowed:
                return []
            order = sorted(allowed, key=lambda i: -float(sims[i]))[:top_k]
        else:
            order = np.argsort(-sims)[:top_k].tolist()

        return [RagHit(document=self._docs[i], score=float(sims[i])) for i in order]
