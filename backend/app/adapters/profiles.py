"""차주 프로필 로더 — borrowers DB 행 → 화면 프로필 dict (목록·상세·고객 공용).

화면 표시 필드(name/owner/store/biz/region/rm/status)와 마스킹 원천(masked_business_no·
address)을 한 dict로 정규화한다. 거버넌스 마스킹은 고객 트랙에서 별도 적용(customer_screen).
"""
from __future__ import annotations

import sqlite3

_BIZ_DEFAULT = "외식업"


def _short_region(city: str | None, province: str | None = None) -> str:
    """'정읍시'→'정읍', '완주군'→'완주'. 시/군/구 접미사 제거(화면 region 관례)."""
    c = (city or "").strip()
    for suffix in ("특별자치시", "광역시", "특별시", "시", "군", "구"):
        if c.endswith(suffix) and len(c) > len(suffix):
            return c[: -len(suffix)]
    return c or (province or "")


def _profile_from_row(r: sqlite3.Row | dict) -> dict:
    g = (lambda k: r[k] if k in r.keys() else None) if isinstance(r, sqlite3.Row) else r.get
    city = g("city")
    return {
        "id": g("borrower_id"),
        "name": g("business_name") or g("borrower_id"),
        "owner": g("borrower_name") or "",
        "store": city or g("province") or "",
        "biz": g("food_subtype") or _BIZ_DEFAULT,
        "region": _short_region(city, g("province")),
        "rm": g("rm_name") or "",
        "rm_id": g("rm_id") or "",
        "status": g("status") or "new",
        # 마스킹/상세 원천(고객 트랙·me에서 사용)
        "masked_business_no": g("masked_business_no"),
        "address": g("address"),
        "opened_at": g("opened_at"),
        "biz_age_years": g("biz_age_years"),
        "province": g("province"),
        "city": city,
        "food_subtype": g("food_subtype"),
    }


def load_profiles(conn: sqlite3.Connection) -> dict[str, dict]:
    """전 차주 프로필 dict(borrower_id 키)."""
    cur = conn.execute("SELECT * FROM borrowers")
    return {str(row["borrower_id"]): _profile_from_row(row) for row in cur.fetchall()}


def load_profile(conn: sqlite3.Connection, borrower_id: str) -> dict | None:
    cur = conn.execute("SELECT * FROM borrowers WHERE borrower_id = ?", (borrower_id,))
    row = cur.fetchone()
    return _profile_from_row(row) if row else None
