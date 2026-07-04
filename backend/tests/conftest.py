"""테스트 공용 픽스처(STAGE 2·5·6·7).

- LLM 강제 OFF: 결정적 경로만 검증(네트워크·키 무관, 헤르메틱·빠름). LLM grounding은 별도
  수동 스모크로 확인(이 스위트는 결정적 골격의 정합을 고정한다).
- 헤르메틱 DB: config.DB_PATH를 **시드된 임시 SQLite**로 돌린다 → 클린 체크아웃/CI에서
  borrowers·consents·model_runs가 항상 존재(커밋 안 되는 dev miri.db 의존 제거 + 비파괴).
- TestClient: 실제 lifespan을 돌려 ScoreService·products·RAG·Governance 상주분을 빌드(통합 검증).
"""
from __future__ import annotations

import pytest

from app import config


@pytest.fixture(scope="session", autouse=True)
def _seed_db(tmp_path_factory):
    """config.DB_PATH → 시드된 임시 SQLite(세션 1회). 공유 dev DB 비의존·비파괴."""
    from app.db.seed import seed_all

    db = tmp_path_factory.mktemp("miri_db") / "test.db"
    original = config.DB_PATH
    original_snap = config.LLM_SNAPSHOT_PATH
    config.DB_PATH = db
    # 사전계산 스냅샷을 부재 경로로 돌려 lifespan이 로드하지 않게 한다 → 캐시 비움·결정적 경로
    # 강제(작업 폴더에 생성된 llm_cache_snapshot.json이 테스트를 오염시키지 않도록).
    config.LLM_SNAPSHOT_PATH = db.parent / "no_snapshot.json"
    seed_all(str(db))           # init_db(스키마, model_runs 포함) + 더미데이터 적재
    yield db
    config.DB_PATH = original
    config.LLM_SNAPSHOT_PATH = original_snap


@pytest.fixture(autouse=True)
def _llm_off(monkeypatch):
    """모든 테스트에서 결정적 경로 강제(LLM 호출 차단)."""
    monkeypatch.setattr(config, "LLM_ENABLED", False)


@pytest.fixture(scope="session", autouse=True)
def _lexical_rag():
    """RAG 임베딩을 lexical로 강제(세션 1회) — 헤르메틱·결정적.

    auto 모드는 bge-m3가 로컬에 다운로드된 머신에서만 ST 백엔드를 골라 테스트 소요·결과가
    머신마다 달라진다(같은 스위트가 어디서나 같게 돌아야 한다는 conftest 철학 위반).
    """
    mp = pytest.MonkeyPatch()
    mp.setattr(config, "RAG_EMBEDDINGS", "lexical")
    yield
    mp.undo()


@pytest.fixture(scope="session")
def products():
    from app.action.products_store import load_products

    return load_products()


@pytest.fixture(scope="session")
def score_service():
    from app.credit_service import build_score_service

    return build_score_service()


@pytest.fixture(scope="session")
def rag(products):
    from app.rag import RagService

    return RagService.build(products)


@pytest.fixture(scope="session")
def client(_seed_db):
    """lifespan 포함 TestClient(상주 리소스 빌드). 세션 1회. 시드 DB 선행 보장(_seed_db)."""
    from starlette.testclient import TestClient

    from app.main import app

    with TestClient(app) as c:
        yield c
