"""직원 보조 엔드포인트 — 고객앱 상담신청(③) + 상담준비 기록(⑥) CRUD.

  GET   /api/staff/app-requests          고객앱이 적재한 상담신청(app_requests) 노출
  GET   /api/staff/prep-records          상담준비 기록 목록(prep_records)
  GET   /api/staff/prep-records/{id}     1건
  POST  /api/staff/prep-records          저장(상담 대기) — finance[]는 저장시점 스냅샷
  PATCH /api/staff/prep-records/{id}     수정(memo·status·완료시각 등)

DB 테이블은 STAGE 0(schema.sql)에서 생성됨. prep_records는 전체 레코드를 snapshot_json으로
보관하고, 가변 필드(memo·status·completed_at)는 컬럼에도 미러해 조회/정렬을 돕는다.
"""
from __future__ import annotations

import json
from datetime import datetime, timezone, timedelta

from fastapi import APIRouter, HTTPException, Request

from app.adapters.schemas_screen import (
    AppRequest,
    AppRequestsResponse,
    PrepRecord,
    PrepRecordsResponse,
)
from app.db.database import get_connection

router = APIRouter(prefix="/api/staff", tags=["staff-extra"])

_KST = timezone(timedelta(hours=9))


def _friendly_time(iso: str | None) -> str:
    """ISO datetime → '오늘 HH:MM' / '어제 HH:MM' / 'MM/DD' (고객앱 상담신청 표시 톤)."""
    if not iso:
        return ""
    try:
        dt = datetime.fromisoformat(iso)
    except ValueError:
        return iso
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=_KST)
    now = datetime.now(_KST)
    days = (now.date() - dt.astimezone(_KST).date()).days
    hm = dt.astimezone(_KST).strftime("%H:%M")
    if days == 0:
        return f"오늘 {hm}"
    if days == 1:
        return f"어제 {hm}"
    return dt.astimezone(_KST).strftime("%m/%d")


# ── ③ 고객앱 상담신청 ─────────────────────────────────────────────────
@router.get("/app-requests", response_model=AppRequestsResponse)
def get_app_requests(request: Request, limit: int = 50):
    """고객 POST /api/customer/consult 적재분을 직원 큐에 노출(최신순)."""
    conn = get_connection()
    try:
        cur = conn.execute(
            """SELECT borrower_id, purpose, topic, msg, created_at
                 FROM app_requests ORDER BY created_at DESC LIMIT ?""",
            (limit,),
        )
        rows = cur.fetchall()
    finally:
        conn.close()
    items = [
        AppRequest(
            borrowerId=r["borrower_id"] or "",
            at=_friendly_time(r["created_at"]),
            topic=r["topic"] or r["purpose"] or "상담 신청",
            msg=r["msg"] or "",
        )
        for r in rows
    ]
    return AppRequestsResponse(items=items)


# ── ⑥ 상담준비 기록 ───────────────────────────────────────────────────
def _record_from_row(row) -> PrepRecord:
    """snapshot_json 복원 + 가변 컬럼(memo·status·completed_at) 오버레이."""
    data = json.loads(row["snapshot_json"])
    data["memo"] = row["memo"] if row["memo"] is not None else data.get("memo", "")
    data["status"] = row["status"] or data.get("status", "ready")
    if row["completed_at"] is not None:
        data["completedAt"] = row["completed_at"]
    return PrepRecord.model_validate(data)


@router.get("/prep-records", response_model=PrepRecordsResponse)
def list_prep_records(request: Request):
    conn = get_connection()
    try:
        rows = conn.execute(
            "SELECT * FROM prep_records ORDER BY completed_at DESC"
        ).fetchall()
    finally:
        conn.close()
    return PrepRecordsResponse(items=[_record_from_row(r) for r in rows])


@router.get("/prep-records/{record_id}", response_model=PrepRecord)
def get_prep_record(record_id: str, request: Request):
    conn = get_connection()
    try:
        row = conn.execute(
            "SELECT * FROM prep_records WHERE id = ?", (record_id,)
        ).fetchone()
    finally:
        conn.close()
    if row is None:
        raise HTTPException(status_code=404, detail=f"상담기록 없음: {record_id}")
    return _record_from_row(row)


@router.post("/prep-records", response_model=PrepRecord)
def create_prep_record(body: PrepRecord, request: Request):
    """상담준비 저장(상담 대기). finance[]는 저장시점 조건 스냅샷."""
    conn = get_connection()
    try:
        conn.execute(
            """INSERT OR REPLACE INTO prep_records
                 (id, case_id, snapshot_json, memo, status, completed_at)
               VALUES (?,?,?,?,?,?)""",
            (
                body.id, body.caseId,
                body.model_dump_json(), body.memo, body.status, body.completedAt,
            ),
        )
        conn.commit()
    finally:
        conn.close()
    return body


@router.patch("/prep-records/{record_id}", response_model=PrepRecord)
def patch_prep_record(record_id: str, patch: dict, request: Request):
    """상담기록 수정(memo·status·completedAt 등 부분 갱신). 스냅샷 병합 후 저장."""
    conn = get_connection()
    try:
        row = conn.execute(
            "SELECT * FROM prep_records WHERE id = ?", (record_id,)
        ).fetchone()
        if row is None:
            raise HTTPException(status_code=404, detail=f"상담기록 없음: {record_id}")
        data = json.loads(row["snapshot_json"])
        data.update({k: v for k, v in patch.items() if k != "id"})
        merged = PrepRecord.model_validate(data)
        conn.execute(
            """UPDATE prep_records
                  SET snapshot_json = ?, memo = ?, status = ?, completed_at = ?
                WHERE id = ?""",
            (merged.model_dump_json(), merged.memo, merged.status, merged.completedAt, record_id),
        )
        # 직원 "상담 완료 처리"(prep status=done) → 같은 차주(case_id=borrower_id)의 고객
        # 상담신청(app_requests)도 '상담 완료'로 연동. 고객 상담내역(get_consult_history)은
        # app_requests를 읽으므로, 이 연쇄가 없으면 직원이 완료해도 고객 화면은 '접수됨'에
        # 머문다 — 양방향 상담 루프(고객 신청 → 직원 완료 → 고객 확인)의 마지막 고리.
        if merged.status == "done":
            conn.execute(
                "UPDATE app_requests SET status = 'done' "
                "WHERE borrower_id = ? AND status != 'done'",
                (merged.caseId,),
            )
        conn.commit()
    finally:
        conn.close()
    return merged
