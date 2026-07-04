"""embeddings — 임베딩 모델 1회 상주 + degrade 폴백.

docs/ARCHITECTURE.md 결정 = 로컬 `BAAI/bge-m3`(정보차단벽: 차주·상품 텍스트가 외부로 안 나감).
단 백엔드 전체 철학(LLM_ENABLED·Logfire if-token-present)과 동일하게 **의존성/모델이 없어도
데모는 굴러간다**:

  RAG_EMBEDDINGS = auto    → sentence-transformers 설치돼 있으면 bge-m3, 아니면 lexical 폴백
                 = st      → bge-m3 강제(미설치면 명확한 에러 — 명시 요청은 조용히 강등 안 함)
                 = lexical → 의존성 0 결정적 lexical 강제(오프라인 데모 기본)

lexical 폴백 = numpy만 쓰는 결정적 해싱 BoW(단어 + 한글 char bigram). bge-m3와 같은
'코사인 유사도 위 L2 정규화 벡터'를 내므로 NumpyVectorStore·RagService는 백엔드를 모른다
(§4 추상화 — 저장·검색 코드는 임베딩이 무엇인지 무지).
"""
from __future__ import annotations

import hashlib
import importlib.util
import logging
import re

import numpy as np

from app import config

logger = logging.getLogger("miri.rag.embeddings")

_TOKEN_RE = re.compile(r"[0-9a-z]+|[가-힣]+")


def _l2_normalize(mat: np.ndarray) -> np.ndarray:
    """행별 L2 정규화(영벡터는 그대로). 코사인 유사도 = 정규화 후 내적."""
    norms = np.linalg.norm(mat, axis=1, keepdims=True)
    norms[norms == 0.0] = 1.0
    return (mat / norms).astype(np.float32)


def _st_available() -> bool:
    """sentence-transformers + torch가 import 가능한가(모델 구현이 torch를 즉시 import)."""
    return (
        importlib.util.find_spec("sentence_transformers") is not None
        and importlib.util.find_spec("torch") is not None
    )


# ── lexical 폴백 백엔드 (numpy만) ─────────────────────────────────────
class _LexicalBackend:
    """결정적 해싱 BoW 임베딩. 단어 + 한글 char bigram을 고정 차원에 해싱·L2 정규화.

    의미검색은 아니지만 21문서 제도검색/lookup엔 충분한 어휘 매칭. 무엇보다 의존성 0·
    오프라인·결정적(같은 입력→같은 벡터)이라 데모가 항상 동작한다.
    """

    name = "lexical-hash"

    def __init__(self, dim: int) -> None:
        self.dim = dim

    @staticmethod
    def _grams(text: str) -> list[str]:
        toks: list[str] = []
        for w in _TOKEN_RE.findall(text.lower()):
            toks.append(w)
            if len(w) >= 2:  # 한글 형태 변형 흡수용 char bigram
                toks.extend(w[i : i + 2] for i in range(len(w) - 1))
        return toks

    def _vector(self, text: str) -> np.ndarray:
        vec = np.zeros(self.dim, dtype=np.float32)
        for tok in self._grams(text):
            h = int(hashlib.md5(tok.encode("utf-8")).hexdigest()[:8], 16)
            vec[h % self.dim] += 1.0
        return vec

    def embed(self, texts: list[str]) -> np.ndarray:
        if not texts:
            return np.zeros((0, self.dim), dtype=np.float32)
        return _l2_normalize(np.vstack([self._vector(t) for t in texts]))


# ── bge-m3 백엔드 (pydantic_ai Embedder · sentence-transformers) ──────
class _SentenceTransformerBackend:
    """로컬 bge-m3. pydantic_ai.Embedder로 1회 상주, instrument=True → Logfire 자동계측."""

    def __init__(self, model_name: str) -> None:
        from pydantic_ai import Embedder
        from pydantic_ai.embeddings.sentence_transformers import (
            SentenceTransformerEmbeddingModel,
        )

        self.name = f"sentence-transformers:{model_name}"
        self._embedder = Embedder(SentenceTransformerEmbeddingModel(model_name), instrument=True)
        self.dim = 0  # 첫 임베딩에서 확정

    def embed(self, texts: list[str]) -> np.ndarray:
        if not texts:
            return np.zeros((0, self.dim or 1), dtype=np.float32)
        result = self._embed_documents_sync_safe(list(texts))
        mat = np.asarray(list(result.embeddings), dtype=np.float32)
        if self.dim == 0:
            self.dim = int(mat.shape[1])
        return _l2_normalize(mat)

    def _embed_documents_sync_safe(self, texts: list[str]):
        """pydantic_ai 동기 API를 실행 중 이벤트루프 안에서도 안전하게 호출.

        RagService.build는 lifespan(async) 안에서 불린다 — embed_documents_sync가 내부에서
        이벤트루프를 돌리므로 러닝 루프 위에서 직접 부르면 'event loop is already running'으로
        기동이 죽는다(bge-m3 설치 환경에서만 발현하는 잠복 버그). 러닝 루프가 감지되면
        전용 스레드(루프 없음)에서 실행한다.
        """
        import asyncio
        import concurrent.futures

        try:
            asyncio.get_running_loop()
        except RuntimeError:                      # 루프 없음 — 그대로 동기 호출
            return self._embedder.embed_documents_sync(texts)
        with concurrent.futures.ThreadPoolExecutor(max_workers=1) as ex:
            return ex.submit(self._embedder.embed_documents_sync, texts).result()


def _make_backend():
    """config.RAG_EMBEDDINGS + 설치여부로 백엔드 선택(없으면 lexical 폴백)."""
    mode = (config.RAG_EMBEDDINGS or "auto").lower()
    if mode == "lexical":
        return _LexicalBackend(config.RAG_LEXICAL_DIM)
    if mode == "st":
        if not _st_available():
            raise RuntimeError(
                "RAG_EMBEDDINGS=st 인데 sentence-transformers/torch 미설치. "
                'pip install "pydantic-ai-slim[sentence-transformers]" 또는 '
                "MIRI_RAG_EMBEDDINGS=lexical 로 폴백하세요."
            )
        return _SentenceTransformerBackend(config.RAG_EMBED_MODEL)
    # auto
    if _st_available():
        try:
            return _SentenceTransformerBackend(config.RAG_EMBED_MODEL)
        except Exception as e:  # noqa: BLE001 — 모델 로드 실패도 비치명(데모는 폴백으로)
            logger.warning("bge-m3 로드 실패 → lexical 폴백: %s", e)
    return _LexicalBackend(config.RAG_LEXICAL_DIM)


class MiriEmbedder:
    """임베딩 진입점(백엔드 1회 상주). RagService가 보는 유일한 임베딩 면.

    - embed_documents: 인덱싱(기동 배치). 동기 — 상주 1회.
    - embed_query: 검색(요청). bge-m3는 CPU 추론이라 to_thread로 이벤트루프 비차단.
    """

    def __init__(self) -> None:
        self._backend = _make_backend()
        # 폴백은 dim 즉시 확정, ST는 첫 임베딩 후 확정.
        self.dim = getattr(self._backend, "dim", 0)
        logger.info("임베딩 백엔드=%s", self._backend.name)

    @property
    def backend_name(self) -> str:
        return self._backend.name

    def embed_documents(self, texts: list[str]) -> np.ndarray:
        mat = self._backend.embed(texts)
        self.dim = mat.shape[1] if mat.size else getattr(self._backend, "dim", self.dim)
        return mat

    def embed_query_sync(self, text: str) -> np.ndarray:
        return self._backend.embed([text])[0]

    async def embed_query(self, text: str) -> np.ndarray:
        import asyncio

        return await asyncio.to_thread(self.embed_query_sync, text)
