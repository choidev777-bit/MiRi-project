"""products_store — 정규화된 금융지원 상품 카탈로그 로더(기동 1회 상주).

김설빈 products.json(21개) → products_adapter.load_normalized로 canonical Product 리스트.
매칭엔진·RAG 코퍼스의 단일 입력원. 원본 json의 서술형 어휘·TODO 값은 어댑터 경계에서 흡수되어
이 함수를 통과한 상품만 로직(필터·게이트·임베딩)에 들어간다(products_adapter 정합).
"""
from __future__ import annotations

import logging

from app import config
from app import miri_credit_bridge as mc  # noqa: F401 — sys.path 부트스트랩(products_adapter import 전)

logger = logging.getLogger("miri.action.products")


def load_products() -> list:
    """products.json → 검증·정규화된 Product 리스트. 흡수 이슈는 경고 로그로 남긴다."""
    import products_adapter as pa

    report: list = []
    products = pa.load_normalized(str(config.PRODUCTS_JSON), report)
    if report:
        logger.info("products 정규화 흡수 %d건(설빈 피드백 후보): 예) %s",
                    len(report), report[:3])
    logger.info("상품 카탈로그 로드: %d개 (%s)", len(products), config.PRODUCTS_JSON.name)
    return products
