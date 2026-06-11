"""더미데이터 시드 — 김설빈 data/ CSV·products.json을 SQLite로 적재.

목적:
  · STAGE 0 스키마를 **실제 데이터로 검증**(컬럼 정합·타입·참조무결성).
  · 이후 스테이지(거버넌스 동의체크·개입추적·상품매칭)의 읽기 기반 마련.

원천:
  · borrowers          ← portfolio_dummy.csv(전체 100명 마스터) + heroes_profile.csv(스파인 5명 보강)
                         · portfolio = 90곳 포트폴리오 + heroes 5(단일 스냅샷)
                         · heroes_profile = 척추 5명의 풍부한 필드(opened_at·마스킹번호·주소) 오버레이
                         · consents가 B-PORT-001~010을 참조 → 마스터에 포트폴리오 포함해야 FK 해소
  · consents           ← data/governance/consents.csv
  · intervention_cases ← data/interventions/intervention_cases.csv
  · products           ← data/products.json (21종)

멱등: INSERT OR REPLACE → 반복 실행 안전(최신 CSV로 덮어씀). app_requests/prep_records는
런타임 생성 테이블이라 시드하지 않는다.

실행: backend에서 `uv run python -m app.db.seed`
"""
from __future__ import annotations

import csv
import json
import logging

from app import config
from app.db.database import get_connection, init_db

logger = logging.getLogger("miri.seed")


def _to_bool(v) -> int:
    return 1 if str(v).strip().lower() in {"1", "true", "y", "yes", "t"} else 0


def _f(v):
    """빈 문자열/None → None, 그 외 float."""
    s = str(v).strip()
    return float(s) if s not in {"", "nan", "none", "null"} else None


_BORROWER_STR_COLS = [
    "borrower_id", "business_name", "borrower_name", "masked_business_no",
    "food_subtype", "city", "province", "address", "opened_at",
    "rm_id", "rm_name", "scenario_tag",
]


def _upsert_borrower(conn, r: dict) -> None:
    """차주 1행 upsert. status는 INSERT 시에만 'new'로 두고 충돌 시 보존(상태변경 유지).

    풍부한 필드(opened_at·masked·address)는 COALESCE로 보강 → portfolio(빈값) 위에
    heroes_profile 오버레이가 덮어쓰되, 기존 비어있지 않은 값은 잃지 않는다.
    """
    vals = {c: (str(r[c]).strip() or None if r.get(c) is not None else None)
            for c in _BORROWER_STR_COLS}
    vals["biz_age_years"] = _f(r.get("biz_age_years"))
    conn.execute(
        """INSERT INTO borrowers
             (borrower_id, business_name, borrower_name, masked_business_no,
              food_subtype, city, province, address, opened_at, biz_age_years,
              rm_id, rm_name, scenario_tag, status)
           VALUES
             (:borrower_id, :business_name, :borrower_name, :masked_business_no,
              :food_subtype, :city, :province, :address, :opened_at, :biz_age_years,
              :rm_id, :rm_name, :scenario_tag, 'new')
           ON CONFLICT(borrower_id) DO UPDATE SET
              business_name      = excluded.business_name,
              borrower_name      = excluded.borrower_name,
              masked_business_no = COALESCE(excluded.masked_business_no, borrowers.masked_business_no),
              food_subtype       = COALESCE(excluded.food_subtype, borrowers.food_subtype),
              city               = COALESCE(excluded.city, borrowers.city),
              province           = COALESCE(excluded.province, borrowers.province),
              address            = COALESCE(excluded.address, borrowers.address),
              opened_at          = COALESCE(excluded.opened_at, borrowers.opened_at),
              biz_age_years      = COALESCE(excluded.biz_age_years, borrowers.biz_age_years),
              rm_id              = excluded.rm_id,
              rm_name            = excluded.rm_name,
              scenario_tag       = excluded.scenario_tag""",
        vals,
    )


def seed_borrowers(conn) -> int:
    """portfolio_dummy(전체 마스터) → heroes_profile(스파인 보강) 순서로 upsert."""
    seen: set[str] = set()
    portfolio = list(csv.DictReader(open(config.PORTFOLIO_CSV, encoding="utf-8-sig")))
    for r in portfolio:
        _upsert_borrower(conn, r)
        seen.add(r["borrower_id"])
    profile = list(csv.DictReader(open(config.PROFILE_CSV, encoding="utf-8-sig")))
    for r in profile:
        _upsert_borrower(conn, r)
        seen.add(r["borrower_id"])
    return len(seen)


def seed_consents(conn) -> int:
    rows = list(csv.DictReader(open(config.CONSENTS_CSV, encoding="utf-8-sig")))
    for r in rows:
        conn.execute(
            """INSERT OR REPLACE INTO consents
               (borrower_id, consent_scope, consent_name, required, granted,
                updated_at, source_screen, withdrawal_policy)
               VALUES (?,?,?,?,?,?,?,?)""",
            (
                r["borrower_id"], r["consent_scope"], r["consent_name"],
                _to_bool(r.get("required")), _to_bool(r.get("granted")),
                r.get("updated_at"), r.get("source_screen"),
                r.get("withdrawal_policy"),
            ),
        )
    return len(rows)


def seed_interventions(conn) -> int:
    rows = list(csv.DictReader(open(config.INTERVENTION_CASES_CSV, encoding="utf-8-sig")))
    for r in rows:
        conn.execute(
            """INSERT OR REPLACE INTO intervention_cases
               (intervention_id, borrower_id, intervention_type, recommended_product_id,
                intervention_at, approved_by_rm, rm_id, rm_name, outcome_status,
                next_action, score_merge_status, before_score_12m, after_score_12m,
                delta_score_12m, score_note)
               VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)""",
            (
                r["intervention_id"], r["borrower_id"], r.get("intervention_type"),
                r.get("recommended_product_id"), r.get("intervention_at"),
                _to_bool(r.get("approved_by_rm")), r.get("rm_id"), r.get("rm_name"),
                r.get("outcome_status"), r.get("next_action"),
                r.get("score_merge_status"), _f(r.get("before_score_12m")),
                _f(r.get("after_score_12m")), _f(r.get("delta_score_12m")),
                r.get("score_note"),
            ),
        )
    return len(rows)


def seed_products(conn) -> int:
    products = json.load(open(config.PRODUCTS_JSON, encoding="utf-8"))
    for p in products:
        conn.execute(
            """INSERT OR REPLACE INTO products
               (product_id, name, source, product_type, debt_category,
                fund_purpose, raw_json)
               VALUES (?,?,?,?,?,?,?)""",
            (
                p["product_id"], p.get("name"), p.get("source"),
                p.get("product_type"), p.get("debt_category"),
                json.dumps(p.get("fund_purpose", []), ensure_ascii=False),
                json.dumps(p, ensure_ascii=False),
            ),
        )
    return len(products)


def seed_demo_care(conn) -> int:
    """데모용 상담신청·상담기록 — fresh DB에서도 직원 큐가 비지 않게(멱등 INSERT OR IGNORE).

    런타임 테이블(app_requests·prep_records)이라 보통 시드 대상이 아니지만, 고객 상담 플로우를
    먼저 돌리지 않아도 직원 데모가 성립하도록 소량 시드한다(고정 demo id → 재시드 안전).
    """
    from datetime import datetime, timedelta, timezone

    kst = timezone(timedelta(hours=9))
    now = datetime.now(kst)

    app_reqs = [
        ("REQ-DEMO-001", "B-HERO-001", "상환조정", "전화", "내일 오전",
         "상환 일정 조정 문의", "이번 달 결제가 몰려서 상환 일정을 조정할 수 있을지 문의드립니다.",
         (now - timedelta(minutes=29)).isoformat()),
        ("REQ-DEMO-002", "B-PORT-002", "정책자금", "비대면", "이번 주 중",
         "정책자금 가능성 문의", "업종·지역 기준으로 신청 가능한 정책자금이 있는지 알고 싶어요.",
         (now - timedelta(hours=1)).isoformat()),
        ("REQ-DEMO-003", "B-PORT-003", "비용점검", "지점", "내일 오후",
         "비용 구조 점검 문의", "임대료·재료비 부담이 커져서 비용 구조를 함께 점검하고 싶습니다.",
         (now - timedelta(hours=3)).isoformat()),
    ]
    for r in app_reqs:
        conn.execute(
            """INSERT OR IGNORE INTO app_requests
                 (id, borrower_id, purpose, method, time_pref, topic, msg, status, created_at)
               VALUES (?,?,?,?,?,?,?, 'received', ?)""",
            r,
        )

    prep_snapshot = {
        "id": "rec_demo_hero", "caseId": "B-HERO-001", "name": "정읍 한식당", "owner": "박진철",
        "region": "정읍", "biz": "한식", "rm": "최연준", "grade": "D", "score": 83,
        "horizon": "3개월 내",
        "reasons": ["주계좌 평잔 부담 가중 · 고정비 미납", "동네평균 대비 매출 둔화"],
        "actions": ["상담 일정 제안", "상환 일정 조정 검토"],
        "finance": [
            {"title": "개인사업자대출119", "type": "extend", "org": "서민금융진흥원",
             "limit": "기존 잔액 유지", "rate": "저리 전환", "term": "6~12개월",
             "reason": "현금경색 구간 부담완화 · 신규대출 아님", "lead": True},
        ],
        "script": "① 인사 · 흐름 공유\n② 상황 짚기 — 결제 집중으로 단기 자금 공백\n③ 부담완화 안내\n④ 마무리",
        "draft": "박진철 사장님, 안녕하세요. 전북은행 최연준입니다. 결제가 한 주에 몰리는 시점이라 함께 살펴보면 좋겠습니다.",
        "memo": "", "status": "ready", "completedAt": int(now.timestamp() * 1000),
    }
    conn.execute(
        """INSERT OR IGNORE INTO prep_records
             (id, case_id, snapshot_json, memo, status, completed_at)
           VALUES (?,?,?,?,?,?)""",
        ("rec_demo_hero", "B-HERO-001", json.dumps(prep_snapshot, ensure_ascii=False),
         "", "ready", prep_snapshot["completedAt"]),
    )
    return len(app_reqs) + 1


def seed_all(db_path=None) -> dict[str, int]:
    init_db(db_path)
    conn = get_connection(db_path)
    try:
        counts = {
            "borrowers": seed_borrowers(conn),
            "consents": seed_consents(conn),
            "intervention_cases": seed_interventions(conn),
            "products": seed_products(conn),
            "demo_care": seed_demo_care(conn),
        }
        conn.commit()
    finally:
        conn.close()
    return counts


def main() -> None:
    logging.basicConfig(level=logging.INFO, format="%(levelname)s %(name)s | %(message)s")
    counts = seed_all()
    logger.info("시드 완료: %s", counts)
    print("시드 완료:", counts)


if __name__ == "__main__":
    main()
