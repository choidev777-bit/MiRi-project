"""LLM 캐시 스냅샷 생성 — 전 차주 판단·추천을 1회 계산해 JSON으로 영속화.

부팅 시 app.main 프리웜이 이 스냅샷을 캐시에 로드 → 첫 순간부터 모든 차주가 웜(~1.4s),
데모 중 라이브 LLM 호출 0(키·네트워크 장애에도 안전). 데이터/프롬프트가 바뀌면 재생성한다.

실행:
  uv run python -m app.precompute                          # 전 차주 staff + 영웅 customer
  $env:MIRI_PRECOMPUTE_CONCURRENCY=6; uv run python -m app.precompute   # 동시성 상향(빠르게)
필요: ANTHROPIC_API_KEY (실제 LLM 출력으로 생성). 산출물: config.LLM_SNAPSHOT_PATH.
"""
from __future__ import annotations

import asyncio
import json
import logging
import sys
import time

from app import assess_cache
from app import config
from app import miri_credit_bridge as mc
from app.action import recommend
from app.assess_cache import assess_cache_items
from app.action.products_store import load_products
from app.action.recommend import prime_reco_cache, reco_cache_items
from app.adapters import portfolio_batch
from app.agent import runner as _runner
from app.agent.runner import (
    deterministic_narration_for,
    narration_cache_items,
    prime_narration_cache,
    run_judge,
)
from app.credit_service import build_score_service
from app.db.database import init_db
from app.governance import GovernanceService
from app.rag import RagService

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s | %(message)s")
logger = logging.getLogger("miri.precompute")


async def _warm(svc, products, rag, gov, tracks: list[tuple[str, str]], concurrency: int) -> None:
    """tracks=[(borrower_id, audience)] 를 동시성 제한으로 판단+추천 워밍(모듈 캐시에 적재).

    full 예산(LLM_BUDGET_SECONDS)으로 호출 — 데드라인 없이 풀 LLM 그라운딩을 받아 저장한다.
    """
    sem = asyncio.Semaphore(max(1, concurrency))
    total = len(tracks)
    done = 0

    async def one(bid: str, audience: str) -> None:
        nonlocal done
        async with sem:
            try:
                await asyncio.gather(
                    run_judge(svc, bid, audience=audience, governance=gov),
                    recommend.recommend_for_borrower(svc, products, bid, audience=audience, rag=rag),
                )
            except Exception as e:  # noqa: BLE001 — 1건 실패 비치명(스냅샷에서 빠지고 런타임 라이브 폴백)
                logger.warning("precompute 실패 %s/%s: %s", bid, audience, e)
            finally:
                done += 1
                if done % 10 == 0 or done == total:
                    logger.info("  진행 %d/%d", done, total)

    await asyncio.gather(*(one(b, a) for b, a in tracks))


def _fill_missing_narrations(svc, tracks: list[tuple[str, str]]) -> int:
    """위기유형이 없어 LLM이 폴백 처리한(=캐시 안 된) 차주의 narration을 결정적 서술로 채운다.

    → 전 차주가 캐시 히트가 되어 런타임에 콜드/라이브 LLM 0, 모달 항상 ~1.4s(<3s). LLM 미사용.
    """
    filled = 0
    for bid, audience in tracks:
        if (bid, audience) in _runner._NARRATION_CACHE:
            continue
        a = assess_cache.get(svc, bid)          # 평가 캐시도 함께 채움(side effect)
        if isinstance(a, mc.DataUnavailable):
            continue
        _runner._NARRATION_CACHE[(bid, audience)] = deterministic_narration_for(a, audience)
        filled += 1
    return filled


def main() -> None:
    fill = "--fill" in sys.argv     # 기존 스냅샷의 누락 narration만 결정적 보강(LLM 재실행 없음)
    if not config.LLM_ENABLED and not fill:
        raise SystemExit("ANTHROPIC_API_KEY 가 필요합니다 — 스냅샷은 실제 LLM 출력으로 생성됩니다.")

    init_db()
    svc = build_score_service()
    products = load_products()
    rag = RagService.build(products)
    gov = GovernanceService()
    panel = portfolio_batch.build_panel(svc)

    staff_ids = panel.ids()
    customer_ids = [b for b in staff_ids if str(b).startswith("B-HERO")]   # 고객앱 대상(영웅)
    tracks = [(b, "staff") for b in staff_ids] + [(b, "customer") for b in customer_ids]
    path = config.LLM_SNAPSHOT_PATH
    t0 = time.time()

    if fill:
        if not path.exists():
            raise SystemExit(f"스냅샷 없음 — --fill 전에 먼저 전체 생성하세요: {path}")
        data = json.loads(path.read_text(encoding="utf-8"))
        nn = prime_narration_cache(data.get("narration", []))
        nr = prime_reco_cache(data.get("reco", []))
        logger.info("--fill: 기존 스냅샷 로드(narration=%d · reco=%d)", nn, nr)
    else:
        logger.info(
            "precompute 시작 — staff %d · customer %d · 트랙 %d (동시 %d · 모델 %s)",
            len(staff_ids), len(customer_ids), len(tracks), config.PRECOMPUTE_CONCURRENCY, config.LLM_MODEL,
        )
        asyncio.run(_warm(svc, products, rag, gov, tracks, config.PRECOMPUTE_CONCURRENCY))

    # 누락 narration(위기 없는 안정 차주)을 결정적 서술로 보강 → 전 차주 캐시 히트.
    filled = _fill_missing_narrations(svc, tracks)
    if filled:
        logger.info("결정적 narration 보강: %d건(위기 없는 안정 차주)", filled)

    # 전 차주 평가(점수·SHAP)를 캐시에 적재 → 런타임 상세 모달이 SHAP 라이브 0(모달 ~200ms).
    for bid in staff_ids:
        assess_cache.get(svc, bid)
    logger.info("평가(SHAP) 캐시 적재: %d명", len(staff_ids))

    snapshot = {
        "meta": {
            "anchor_month": config.ANCHOR_MONTH,
            "model": config.LLM_MODEL,
            "staff": len(staff_ids),
            "customer": len(customer_ids),
            "elapsed_s": round(time.time() - t0, 1),
        },
        "assess": assess_cache_items(),
        "narration": narration_cache_items(),
        "reco": reco_cache_items(),
    }
    path = config.LLM_SNAPSHOT_PATH
    path.write_text(json.dumps(snapshot, ensure_ascii=False), encoding="utf-8")
    logger.info(
        "스냅샷 저장 완료 → %s (assess=%d · narration=%d · reco=%d · %.0fs)",
        path, len(snapshot["assess"]), len(snapshot["narration"]), len(snapshot["reco"]), time.time() - t0,
    )


if __name__ == "__main__":
    main()
