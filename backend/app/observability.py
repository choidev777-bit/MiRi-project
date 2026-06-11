"""Logfire 관측 셋업 — configure() + instrument_pydantic_ai() + instrument_fastapi().

방침:
- 토큰(LOGFIRE_TOKEN) 없으면 send_to_logfire='if-token-present'로 **로컬 무전송** 기동
  → 오프라인 데모/CI에서도 에러 없이 동작.
- 관측은 보조 기능이다. pydantic-ai/fastapi 계측 실패가 **서버 기동을 막지 않도록**
  각 계측을 broad-guard로 감싼다(부재는 경고만, 흐름은 유지).
- configure는 프로세스당 1회만(중복 호출 무해하나 멱등 가드로 명확화).
"""
from __future__ import annotations

import logging

from app import config

logger = logging.getLogger("miri.observability")

_configured = False


def configure_observability(app=None) -> bool:
    """Logfire 활성화. 성공 시 True, 셋업 실패(라이브러리 부재 등) 시 False(기동 계속)."""
    global _configured
    if _configured:
        return True
    try:
        import logfire
    except Exception as e:  # noqa: BLE001 — 라이브러리 부재도 비치명
        logger.warning("Logfire 미설치/로드 실패 → 관측 비활성화(서버는 정상): %s", e)
        return False

    try:
        logfire.configure(
            service_name=config.SERVICE_NAME,
            send_to_logfire=config.LOGFIRE_SEND,
        )
    except Exception as e:  # noqa: BLE001
        logger.warning("logfire.configure 실패 → 관측 비활성화(서버는 정상): %s", e)
        return False

    # Pydantic AI 계측 (STAGE 1 오케스트레이터부터 트레이스 수집)
    try:
        logfire.instrument_pydantic_ai()
    except Exception as e:  # noqa: BLE001
        logger.warning("instrument_pydantic_ai 생략(pydantic-ai 부재 가능): %s", e)

    # FastAPI 요청 계측
    if app is not None:
        try:
            logfire.instrument_fastapi(app, capture_headers=False)
        except Exception as e:  # noqa: BLE001
            logger.warning("instrument_fastapi 생략: %s", e)

    _configured = True
    logger.info("Logfire 관측 활성화 (send=%s)", config.LOGFIRE_SEND)
    return True
