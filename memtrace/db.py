"""SQLite 数据层：连接、建表与轻量查询辅助。"""

from __future__ import annotations

import json
import os
import sqlite3
from datetime import datetime
from pathlib import Path

APP_DIR_ENV = "MEMTRACE_HOME"


def default_home() -> Path:
    raw = os.environ.get(APP_DIR_ENV)
    base = Path(raw).expanduser() if raw else Path.home() / ".memtrace"
    return base


def now_iso() -> str:
    return datetime.now().isoformat(timespec="seconds")


def today_start_iso() -> str:
    return datetime.now().replace(hour=0, minute=0, second=0, microsecond=0).isoformat(timespec="seconds")


SCHEMA = """
CREATE TABLE IF NOT EXISTS profile (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    name TEXT NOT NULL DEFAULT '',
    baseline_json TEXT NOT NULL DEFAULT '{}',
    created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    type TEXT NOT NULL,
    title TEXT NOT NULL,
    summary TEXT NOT NULL DEFAULT '',
    details_json TEXT NOT NULL DEFAULT '{}',
    clues_json TEXT NOT NULL DEFAULT '[]',
    question TEXT NOT NULL DEFAULT '',
    peg_group_id INTEGER,
    peg_id INTEGER,
    queue TEXT NOT NULL DEFAULT 'long',
    status TEXT NOT NULL DEFAULT 'training',
    due_at TEXT,
    interval_days REAL NOT NULL DEFAULT 0,
    ease REAL NOT NULL DEFAULT 2.5,
    reps INTEGER NOT NULL DEFAULT 0,
    lapses INTEGER NOT NULL DEFAULT 0,
    short_rounds INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS peg_groups (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    kind TEXT NOT NULL DEFAULT 'scene',
    description TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS pegs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    group_id INTEGER NOT NULL,
    sort_index INTEGER NOT NULL DEFAULT 0,
    label TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    photo_path TEXT NOT NULL DEFAULT '',
    FOREIGN KEY (group_id) REFERENCES peg_groups(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS reviews (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    item_id INTEGER NOT NULL,
    ts TEXT NOT NULL,
    mode TEXT NOT NULL,
    rating TEXT NOT NULL,
    answer_text TEXT NOT NULL DEFAULT '',
    clue_used TEXT NOT NULL DEFAULT '',
    error_tag TEXT NOT NULL DEFAULT '',
    seconds REAL NOT NULL DEFAULT 0,
    FOREIGN KEY (item_id) REFERENCES items(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS recodes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    item_id INTEGER NOT NULL,
    review_id INTEGER,
    ts TEXT NOT NULL,
    q1 TEXT NOT NULL DEFAULT '',
    q2 TEXT NOT NULL DEFAULT '',
    q3 TEXT NOT NULL DEFAULT '',
    action TEXT NOT NULL DEFAULT 'recode',
    snapshot_json TEXT NOT NULL DEFAULT '{}',
    FOREIGN KEY (item_id) REFERENCES items(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS sessions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    mode TEXT NOT NULL,
    payload_json TEXT NOT NULL,
    index_no INTEGER NOT NULL DEFAULT 0,
    stats_json TEXT NOT NULL DEFAULT '{}',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    finished INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS course_progress (
    course_id TEXT PRIMARY KEY,
    completed_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_items_due ON items(status, due_at);
CREATE INDEX IF NOT EXISTS idx_reviews_item ON reviews(item_id);
CREATE INDEX IF NOT EXISTS idx_pegs_group ON pegs(group_id);
"""

DEFAULT_SETTINGS = {
    "daily_limit": "30",
    "queue_size": "20",
    "per_question_seconds": "0",
    "short_rounds": "3",
    "long_multiplier": "1.0",
    "cloud_backup": "0",
    "reminder": "1",
}


class Database:
    """一个应用实例对应一个 SQLite 文件。"""

    def __init__(self, home: Path | None = None):
        self.home = Path(home) if home else default_home()
        self.home.mkdir(parents=True, exist_ok=True)
        (self.home / "photos").mkdir(exist_ok=True)
        self.path = self.home / "memtrace.db"
        self.conn = sqlite3.connect(self.path)
        self.conn.row_factory = sqlite3.Row
        self.conn.execute("PRAGMA foreign_keys = ON")
        self.conn.executescript(SCHEMA)
        self._seed_settings()
        self.conn.commit()

    def _seed_settings(self) -> None:
        for key, value in DEFAULT_SETTINGS.items():
            self.conn.execute(
                "INSERT OR IGNORE INTO settings(key, value) VALUES (?, ?)", (key, value)
            )

    # ---------- 基础查询 ----------
    def q(self, sql: str, params: tuple = ()) -> list[sqlite3.Row]:
        return list(self.conn.execute(sql, params))

    def one(self, sql: str, params: tuple = ()) -> sqlite3.Row | None:
        cur = self.conn.execute(sql, params)
        return cur.fetchone()

    def scalar(self, sql: str, params: tuple = ()):
        row = self.one(sql, params)
        return row[0] if row else None

    def execute(self, sql: str, params: tuple = ()) -> sqlite3.Cursor:
        cur = self.conn.execute(sql, params)
        self.conn.commit()
        return cur

    # ---------- 设置 ----------
    def get_setting(self, key: str, default: str = "") -> str:
        row = self.one("SELECT value FROM settings WHERE key = ?", (key,))
        return row["value"] if row else default

    def set_setting(self, key: str, value: str) -> None:
        self.execute(
            "INSERT INTO settings(key, value) VALUES (?, ?) "
            "ON CONFLICT(key) DO UPDATE SET value = excluded.value",
            (key, value),
        )

    def get_int_setting(self, key: str, default: int = 0) -> int:
        try:
            return int(float(self.get_setting(key, str(default))))
        except (TypeError, ValueError):
            return default

    def get_float_setting(self, key: str, default: float = 0.0) -> float:
        try:
            return float(self.get_setting(key, str(default)))
        except (TypeError, ValueError):
            return default

    def close(self) -> None:
        self.conn.close()


def loads(raw: str, fallback):
    try:
        return json.loads(raw) if raw else fallback
    except (TypeError, ValueError):
        return fallback


def dumps(value) -> str:
    return json.dumps(value, ensure_ascii=False)
