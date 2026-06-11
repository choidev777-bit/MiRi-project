"""SQLite 연결 + 스키마 초기화 (예선 데모).

- schema.sql의 DDL을 idempotent 실행(CREATE TABLE IF NOT EXISTS) → init_db 반복 안전.
- WAL 모드 + foreign_keys ON: 데모 중 읽기/쓰기 동시성·참조무결성 확보.
- 연결은 요청 단위로 열고 닫는다(SQLite는 스레드 공유 비권장). 풀링은 본선 과제.
"""
from __future__ import annotations

import sqlite3
from pathlib import Path

from app import config

SCHEMA_SQL = Path(__file__).resolve().parent / "schema.sql"


def get_connection(db_path=None) -> sqlite3.Connection:
    """Row factory + FK + WAL이 켜진 SQLite 연결을 반환(호출자가 close 책임)."""
    path = Path(db_path or config.DB_PATH)
    path.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(str(path))
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    conn.execute("PRAGMA journal_mode = WAL")
    return conn


def init_db(db_path=None) -> Path:
    """schema.sql 실행으로 테이블 생성(없으면). 생성된 DB 경로 반환."""
    path = Path(db_path or config.DB_PATH)
    conn = get_connection(path)
    try:
        conn.executescript(SCHEMA_SQL.read_text(encoding="utf-8"))
        conn.commit()
    finally:
        conn.close()
    return path
