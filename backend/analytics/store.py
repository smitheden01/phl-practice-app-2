"""
store.py -- practice history in a local SQLite file (backend/data/cadence.db).

Three tables:
  sessions -- one practice session of one piece. Uploads less than
              SESSION_GAP_MINUTES apart belong to the same session.
  uploads  -- one uploaded/recorded file (its length and active playing time).
  takes    -- one evaluated attempt at the piece. A long practice recording
              becomes several takes from one upload.
"""
from __future__ import annotations

import json
import os
import sqlite3
import time
from contextlib import contextmanager
from datetime import datetime, timezone

DB_PATH = os.getenv("CADENCE_DB", os.path.join(os.path.dirname(__file__), "..", "data", "cadence.db"))
SESSION_GAP_MINUTES = float(os.getenv("SESSION_GAP_MINUTES", "30"))

SCHEMA = """
CREATE TABLE IF NOT EXISTS sessions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    score_id TEXT NOT NULL,
    started_at REAL NOT NULL,
    last_at REAL NOT NULL
);
CREATE TABLE IF NOT EXISTS uploads (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    session_id INTEGER NOT NULL REFERENCES sessions(id),
    created_at REAL NOT NULL,
    source TEXT,
    mode TEXT,
    duration_s REAL,
    active_s REAL
);
CREATE TABLE IF NOT EXISTS takes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    session_id INTEGER NOT NULL REFERENCES sessions(id),
    upload_id INTEGER NOT NULL REFERENCES uploads(id),
    score_id TEXT NOT NULL,
    created_at REAL NOT NULL,
    kind TEXT,
    start_bar INTEGER,
    end_bar INTEGER,
    accuracy REAL,
    avg_bpm REAL,
    stability REAL,
    on_time_pct REAL,
    summary_json TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS takes_score ON takes(score_id, created_at);
"""


def iso(ts: float) -> str:
    return datetime.fromtimestamp(ts, timezone.utc).isoformat()


@contextmanager
def db():
    os.makedirs(os.path.dirname(os.path.abspath(DB_PATH)), exist_ok=True)
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    conn.executescript(SCHEMA)
    try:
        yield conn
        conn.commit()
    finally:
        conn.close()


def session_for(conn, score_id: str, recorded_from: float) -> int:
    """Session this recording belongs to. `recorded_from` is when playing started
    (upload time minus the recording's length)."""
    row = conn.execute(
        "SELECT id, last_at FROM sessions WHERE score_id = ? ORDER BY last_at DESC LIMIT 1", (score_id,)
    ).fetchone()
    if row and recorded_from - row["last_at"] <= SESSION_GAP_MINUTES * 60:
        return row["id"]
    return conn.execute(
        "INSERT INTO sessions (score_id, started_at, last_at) VALUES (?, ?, ?)",
        (score_id, recorded_from, recorded_from),
    ).lastrowid


def add_upload(conn, session_id, now, source, mode, duration_s, active_s) -> int:
    conn.execute("UPDATE sessions SET last_at = MAX(last_at, ?) WHERE id = ?", (now, session_id))
    return conn.execute(
        "INSERT INTO uploads (session_id, created_at, source, mode, duration_s, active_s) VALUES (?,?,?,?,?,?)",
        (session_id, now, source, mode, duration_s, active_s),
    ).lastrowid


def add_take(conn, session_id, upload_id, score_id, now, summary) -> int:
    tempo, rhythm, att = summary.get("tempo") or {}, summary.get("rhythm") or {}, summary["attempt"]
    return conn.execute(
        """INSERT INTO takes (session_id, upload_id, score_id, created_at, kind, start_bar, end_bar,
                              accuracy, avg_bpm, stability, on_time_pct, summary_json)
           VALUES (?,?,?,?,?,?,?,?,?,?,?,?)""",
        (session_id, upload_id, score_id, now, summary["kind"], att.get("start_bar"), att.get("end_bar"),
         summary["pitch"]["accuracy"], tempo.get("average_bpm"), tempo.get("stability"),
         rhythm.get("on_time_pct"), json.dumps(summary)),
    ).lastrowid


def _take(row) -> dict:
    d = dict(row)
    d["summary"] = json.loads(d.pop("summary_json"))
    d["created_at"] = iso(d["created_at"])
    return d


def takes_for_score(conn, score_id: str, limit: int = 500) -> list[dict]:
    rows = conn.execute(
        "SELECT * FROM takes WHERE score_id = ? ORDER BY created_at, id LIMIT ?", (score_id, limit)
    ).fetchall()
    return [_take(r) for r in rows]


def sessions_for_score(conn, score_id: str) -> list[dict]:
    rows = conn.execute(
        """SELECT s.*, COALESCE(SUM(u.duration_s), 0) AS recorded_s, COALESCE(SUM(u.active_s), 0) AS active_s,
                  COUNT(u.id) AS uploads
           FROM sessions s LEFT JOIN uploads u ON u.session_id = s.id
           WHERE s.score_id = ? GROUP BY s.id ORDER BY s.started_at""",
        (score_id,),
    ).fetchall()
    return [dict(r) for r in rows]


def delete_score_history(conn, score_id: str) -> None:
    ids = [r["id"] for r in conn.execute("SELECT id FROM sessions WHERE score_id = ?", (score_id,))]
    for sid in ids:
        conn.execute("DELETE FROM takes WHERE session_id = ?", (sid,))
        conn.execute("DELETE FROM uploads WHERE session_id = ?", (sid,))
        conn.execute("DELETE FROM sessions WHERE id = ?", (sid,))
