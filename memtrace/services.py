"""领域服务：条目、地点桩、训练会话、复盘、统计与备份。"""

from __future__ import annotations

import base64
import csv
import json
import mimetypes
import random
import shutil
import uuid
from datetime import datetime, timedelta
from pathlib import Path

from . import content, scheduler
from .db import Database, dumps, loads, now_iso, today_start_iso

RATING_SCORE = {"pass": 1.0, "fuzzy": 0.5, "fail": 0.0}


class Service:
    def __init__(self, home: Path | None = None):
        self.db = Database(home)
        self._types = content.TYPES

    # ------------------------------------------------------------------
    # 用户
    # ------------------------------------------------------------------
    def profile(self) -> dict | None:
        row = self.db.one("SELECT * FROM profile WHERE id = 1")
        if not row:
            return None
        data = dict(row)
        data["baseline"] = loads(data.pop("baseline_json"), {})
        return data

    def is_onboarded(self) -> bool:
        return self.profile() is not None

    def save_profile(self, name: str, baseline: dict) -> None:
        self.db.execute(
            "INSERT INTO profile(id, name, baseline_json, created_at) VALUES (1, ?, ?, ?) "
            "ON CONFLICT(id) DO UPDATE SET name = excluded.name, baseline_json = excluded.baseline_json",
            (name or "我", dumps(baseline), now_iso()),
        )

    # ------------------------------------------------------------------
    # 条目
    # ------------------------------------------------------------------
    def _item_from_row(self, row) -> dict:
        if row is None:
            return {}
        item = dict(row)
        item["details"] = loads(item.pop("details_json", "{}"), {})
        item["clues"] = loads(item.pop("clues_json", "[]"), [])
        return item

    def get_item(self, item_id: int) -> dict:
        return self._item_from_row(
            self.db.one("SELECT * FROM items WHERE id = ?", (item_id,))
        )

    def list_items(self, status: str = "all", search: str = "") -> list[dict]:
        sql = "SELECT * FROM items WHERE 1 = 1"
        params: list = []
        if status == "training":
            sql += " AND status = 'training'"
        elif status == "reference":
            sql += " AND status = 'reference'"
        elif status == "archived":
            sql += " AND status = 'archived'"
        if search.strip():
            sql += " AND (title LIKE ? OR summary LIKE ? OR details_json LIKE ?)"
            like = f"%{search.strip()}%"
            params += [like, like, like]
        sql += " ORDER BY updated_at DESC, id DESC"
        return [self._item_from_row(r) for r in self.db.q(sql, tuple(params))]

    def create_item(
        self,
        *,
        type: str,
        title: str,
        summary: str,
        details: dict,
        clues: list[str],
        question: str = "",
        peg_group_id: int | None = None,
        peg_id: int | None = None,
        queue: str = "long",
    ) -> int:
        now = now_iso()
        status = "training" if queue in ("long", "short") else "reference"
        due = now if status == "training" else None
        cur = self.db.execute(
            """INSERT INTO items(type, title, summary, details_json, clues_json, question,
                peg_group_id, peg_id, queue, status, due_at, interval_days, ease, reps,
                lapses, short_rounds, created_at, updated_at)
               VALUES (?,?,?,?,?,?,?,?,?,?,?,0,2.5,0,0,0,?,?)""",
            (
                type,
                title.strip(),
                summary.strip(),
                dumps(details),
                dumps([c.strip() for c in clues if c.strip()]),
                question or self._types[type]["question"],
                peg_group_id,
                peg_id,
                queue,
                status,
                due,
                now,
                now,
            ),
        )
        return int(cur.lastrowid)

    def update_item(self, item_id: int, **fields) -> None:
        allowed = {
            "type", "title", "summary", "details", "clues", "question",
            "peg_group_id", "peg_id", "queue", "status",
        }
        updates, params = [], []
        for key, value in fields.items():
            if key not in allowed:
                continue
            column = key
            if key == "details":
                column, value = "details_json", dumps(value)
            elif key == "clues":
                column, value = "clues_json", dumps(value)
            updates.append(f"{column} = ?")
            params.append(value)
        if "queue" in fields and "status" not in fields:
            updates.append("status = ?")
            params.append("training" if fields["queue"] in ("long", "short") else "reference")
        updates.append("updated_at = ?")
        params.append(now_iso())
        self.db.execute(
            f"UPDATE items SET {', '.join(updates)} WHERE id = ?", tuple(params + [item_id])
        )

    def delete_item(self, item_id: int) -> None:
        self.db.execute("DELETE FROM items WHERE id = ?", (item_id,))

    def convert_to_training(self, item_id: int, clues: list[str], peg_group_id, peg_id, queue: str) -> None:
        item = self.get_item(item_id)
        if not item:
            return
        if queue not in ("long", "short"):
            self.update_item(
                item_id,
                clues=[c for c in clues if c.strip()],
                peg_group_id=peg_group_id,
                peg_id=peg_id,
                queue="none",
                status="reference",
            )
            self.db.execute("UPDATE items SET due_at = NULL, interval_days = 0 WHERE id = ?", (item_id,))
            return
        self.update_item_and_reset(
            item_id,
            {
                "clues": [c for c in clues if c.strip()],
                "peg_group_id": peg_group_id,
                "peg_id": peg_id,
                "queue": queue,
                "status": "training",
            },
        )

    def update_item_and_reset(self, item_id: int, fields: dict) -> None:
        """重编码：更新线索/桩，同时重置复习进度。"""
        self.update_item(item_id, **fields)
        self.db.execute(
            "UPDATE items SET due_at = ?, interval_days = 1, reps = 0, short_rounds = 0, "
            "ease = MAX(1.3, ease), updated_at = ? WHERE id = ?",
            ((datetime.now() + timedelta(days=1)).isoformat(timespec="seconds"), now_iso(), item_id),
        )

    # ------------------------------------------------------------------
    # 地点桩
    # ------------------------------------------------------------------
    def list_groups(self, kind: str = "scene") -> list[dict]:
        groups = []
        rows = self.db.q(
            "SELECT g.*, (SELECT COUNT(*) FROM pegs p WHERE p.group_id = g.id) AS peg_count, "
            "(SELECT COUNT(*) FROM items i WHERE i.peg_group_id = g.id AND i.status != 'retired') AS bound_count "
            "FROM peg_groups g WHERE g.kind = ? ORDER BY g.id",
            (kind,),
        )
        for row in rows:
            groups.append(dict(row))
        return groups

    def get_group(self, group_id: int) -> dict:
        row = self.db.one("SELECT * FROM peg_groups WHERE id = ?", (group_id,))
        return dict(row) if row else {}

    def create_group(self, name: str, kind: str, description: str = "") -> int:
        cur = self.db.execute(
            "INSERT INTO peg_groups(name, kind, description, created_at) VALUES (?,?,?,?)",
            (name.strip(), kind, description.strip(), now_iso()),
        )
        return int(cur.lastrowid)

    def delete_group(self, group_id: int) -> None:
        self.db.execute("UPDATE items SET peg_group_id = NULL, peg_id = NULL WHERE peg_group_id = ?", (group_id,))
        self.db.execute("DELETE FROM pegs WHERE group_id = ?", (group_id,))
        self.db.execute("DELETE FROM peg_groups WHERE id = ?", (group_id,))

    def list_pegs(self, group_id: int) -> list[dict]:
        rows = self.db.q(
            "SELECT p.*, (SELECT COUNT(*) FROM items i WHERE i.peg_id = p.id AND i.status = 'training') AS bound_count "
            "FROM pegs p WHERE p.group_id = ? ORDER BY p.sort_index, p.id",
            (group_id,),
        )
        return [dict(r) for r in rows]

    def add_peg(self, group_id: int, label: str, description: str = "", photo_path: str = "") -> int:
        index = self.db.scalar("SELECT COALESCE(MAX(sort_index), -1) + 1 FROM pegs WHERE group_id = ?", (group_id,))
        cur = self.db.execute(
            "INSERT INTO pegs(group_id, sort_index, label, description, photo_path) VALUES (?,?,?,?,?)",
            (group_id, index, label.strip(), description.strip(), photo_path),
        )
        return int(cur.lastrowid)

    def update_peg(self, peg_id: int, label: str, description: str, photo_path: str | None = None) -> None:
        if photo_path is None:
            self.db.execute(
                "UPDATE pegs SET label = ?, description = ? WHERE id = ?",
                (label.strip(), description.strip(), peg_id),
            )
        else:
            self.db.execute(
                "UPDATE pegs SET label = ?, description = ?, photo_path = ? WHERE id = ?",
                (label.strip(), description.strip(), photo_path, peg_id),
            )

    def delete_peg(self, peg_id: int) -> None:
        self.db.execute("UPDATE items SET peg_id = NULL WHERE peg_id = ?", (peg_id,))
        self.db.execute("DELETE FROM pegs WHERE id = ?", (peg_id,))

    def get_peg(self, peg_id: int) -> dict:
        row = self.db.one("SELECT * FROM pegs WHERE id = ?", (peg_id,))
        return dict(row) if row else {}

    def move_peg(self, peg_id: int, direction: int) -> None:
        peg = self.get_peg(peg_id)
        if not peg:
            return
        siblings = self.list_pegs(peg["group_id"])
        ids = [p["id"] for p in siblings]
        if peg_id not in ids:
            return
        idx = ids.index(peg_id)
        new_idx = idx + direction
        if new_idx < 0 or new_idx >= len(ids):
            return
        ids[idx], ids[new_idx] = ids[new_idx], ids[idx]
        for order, pid in enumerate(ids):
            self.db.execute("UPDATE pegs SET sort_index = ? WHERE id = ?", (order, pid))

    def pegs_bound_items(self, peg_id: int) -> list[dict]:
        return [
            self._item_from_row(r)
            for r in self.db.q(
                "SELECT * FROM items WHERE peg_id = ? ORDER BY updated_at DESC", (peg_id,)
            )
        ]

    def group_conflicts(self, group_id: int) -> list[dict]:
        return [p for p in self.list_pegs(group_id) if int(p.get("bound_count") or 0) > 12]

    def all_group_options(self) -> list[dict]:
        rows = self.db.q(
            "SELECT g.*, (SELECT COUNT(*) FROM pegs p WHERE p.group_id = g.id) AS peg_count "
            "FROM peg_groups g ORDER BY g.kind, g.id"
        )
        return [dict(r) for r in rows]

    def import_photo(self, source: str) -> str:
        src = Path(source)
        if not src.exists():
            return ""
        suffix = src.suffix.lower() or ".jpg"
        name = f"{uuid.uuid4().hex}{suffix}"
        dest = self.db.home / "photos" / name
        shutil.copy2(src, dest)
        return str(dest)

    # ------------------------------------------------------------------
    # 训练队列
    # ------------------------------------------------------------------
    def _training_items(self, types: list[str] | None = None) -> list[dict]:
        sql = "SELECT * FROM items WHERE status = 'training'"
        params: list = []
        if types:
            sql += f" AND type IN ({','.join('?' for _ in types)})"
            params += types
        sql += " ORDER BY due_at, id"
        return [self._item_from_row(r) for r in self.db.q(sql, tuple(params))]

    def due_items(self, types: list[str] | None = None) -> list[dict]:
        now = now_iso()
        return [i for i in self._training_items(types) if (i.get("due_at") or "") <= now]

    def due_count(self, types: list[str] | None = None) -> int:
        return len(self.due_items(types))

    def bound_items(self, group_id: int) -> list[dict]:
        return [
            self._item_from_row(r)
            for r in self.db.q(
                "SELECT * FROM items WHERE peg_group_id = ? AND status = 'training' "
                "ORDER BY peg_id, id",
                (group_id,),
            )
        ]

    def _answer_detail(self, item: dict) -> str:
        details = item.get("details") or {}
        t = item["type"]
        if t == "person":
            parts = [item["title"]]
            if details.get("features"):
                parts.append(f"特征：{details['features']}")
            if details.get("job"):
                parts.append(f"职业：{details['job']}")
            if details.get("relation"):
                parts.append(f"关系：{details['relation']}")
            if details.get("last_scene"):
                parts.append(f"上次见面：{details['last_scene']}")
            if details.get("preference"):
                parts.append(f"偏好：{details['preference']}")
            return "\n".join(parts)
        if t == "event":
            parts = []
            if details.get("date"):
                parts.append(f"时间：{details['date']}")
            if details.get("place"):
                parts.append(f"地点：{details['place']}")
            if details.get("people"):
                parts.append(f"参与人：{details['people']}")
            if item.get("summary"):
                parts.append(f"要点：{item['summary']}")
            if details.get("promise"):
                parts.append(f"承诺：{details['promise']}")
            if details.get("followup"):
                parts.append(f"后续：{details['followup']}")
            return "\n".join(parts) or item["title"]
        if t == "number":
            parts = []
            if details.get("value"):
                parts.append(f"数字：{details['value']}")
            if details.get("subject"):
                parts.append(f"主体：{details['subject']}")
            if details.get("usage"):
                parts.append(f"用途：{details['usage']}")
            return "\n".join(parts) or item["title"]
        if t == "process":
            steps = details.get("steps") or []
            lines = []
            for idx, step in enumerate(steps, 1):
                text = step.get("text") if isinstance(step, dict) else str(step)
                purpose = step.get("purpose") if isinstance(step, dict) else ""
                line = f"{idx}. {text}"
                if purpose:
                    line += f"（{purpose}）"
                lines.append(line)
            return "\n".join(lines) or item["summary"]
        if t == "space":
            parts = []
            if details.get("landmarks"):
                parts.append(f"路线：{details['landmarks']}")
            if details.get("route_note"):
                parts.append(f"补充：{details['route_note']}")
            return "\n".join(parts) or item["summary"]
        return item.get("summary") or item["title"]

    def _short_summary(self, item: dict) -> str:
        summary = (item.get("summary") or "").strip()
        if summary:
            return summary
        return self._answer_detail(item)

    def _clue_for(self, item: dict, mode: str) -> tuple[str, str, list[str]]:
        """返回 (题面提示, 主线索, 弱提示列表)。"""
        details = item.get("details") or {}
        clues = item.get("clues") or []
        rng = random.SystemRandom()
        if mode == "roam":
            peg = self.get_peg(item["peg_id"]) if item.get("peg_id") else {}
            if peg:
                label = peg.get("label") or "未命名桩点"
                desc = peg.get("description") or ""
                clue = f"桩点：{label}" + (f"（{desc}）" if desc else "")
            else:
                group = self.get_group(item["peg_group_id"]) if item.get("peg_group_id") else {}
                clue = f"桩组：{group.get('name', '未命名桩组')}（未指定桩点）"
            return clue, clue, clues[:2]
        if item["type"] == "process":
            start = details.get("start") or "起始条件未填写"
            return f"起始条件：{start}", start, clues[:2]
        if item["type"] == "event" and mode in ("timeline", "mixed"):
            scene = " · ".join(x for x in [details.get("date"), details.get("place")] if x)
            return scene or "回忆最近一次相关事件", scene, clues[:2]
        if clues:
            main = rng.choice(clues)
            rest = [c for c in clues if c != main]
            rng.shuffle(rest)
            return main, main, rest[:2]
        return "没有记录线索，试着按类型和场景回忆", "", []

    def build_questions(
        self,
        mode: str,
        *,
        types: list[str] | None = None,
        group_id: int | None = None,
        include_all: bool = False,
        limit: int | None = None,
    ) -> list[dict]:
        if types is None:
            mode_def = next((m for m in content.MODES if m["key"] == mode), None)
            types = list(mode_def["types"]) if mode_def else None
        if mode == "roam" and group_id:
            items = self.bound_items(group_id)
        else:
            pool = self.due_items(types)
            if include_all:
                pool = self._training_items(types)
            if mode == "mixed":
                items = []
                # 交错：按类型轮转抽样，贴近真实混杂场景
                buckets: dict[str, list[dict]] = {}
                for item in pool:
                    buckets.setdefault(item["type"], []).append(item)
                while any(buckets.values()):
                    for key in list(buckets):
                        if buckets[key]:
                            items.append(buckets[key].pop(0))
                items = items[:900]
            else:
                items = pool
        if limit is not None:
            items = items[: max(0, limit)]

        questions = []
        for item in items:
            prompt, clue, hints = self._clue_for(item, mode)
            if mode == "roam":
                question_text = "在这个桩点上，你绑定了什么信息？"
            elif item["type"] == "process":
                question_text = "只给起始条件，请按顺序写出完整步骤。"
            elif item["type"] == "event" and mode in ("timeline", "mixed"):
                question_text = "回忆这个场景里发生了什么、你承诺了什么？"
            else:
                question_text = content.TYPES[item["type"]]["question"]
            questions.append(
                {
                    "item_id": item["id"],
                    "mode": mode,
                    "type": item["type"],
                    "title": item["title"],
                    "prompt": question_text,
                    "clue": clue,
                    "hints": hints,
                    "answer": self._answer_detail(item),
                    "answer_short": self._short_summary(item),
                    "steps": [
                        (s.get("text") if isinstance(s, dict) else str(s))
                        for s in (item.get("details") or {}).get("steps", [])
                    ],
                    "seconds": 0,
                }
            )
        return questions

    # ------------------------------------------------------------------
    # 训练会话
    # ------------------------------------------------------------------
    def create_session(self, mode: str, questions: list[dict]) -> int:
        now = now_iso()
        cur = self.db.execute(
            "INSERT INTO sessions(mode, payload_json, index_no, stats_json, created_at, updated_at, finished) "
            "VALUES (?,?,0,?,?,?,0)",
            (mode, dumps(questions), dumps({"pass": 0, "fuzzy": 0, "fail": 0}), now, now),
        )
        return int(cur.lastrowid)

    def active_session(self) -> dict | None:
        row = self.db.one(
            "SELECT * FROM sessions WHERE finished = 0 ORDER BY id DESC LIMIT 1"
        )
        if not row:
            return None
        data = dict(row)
        data["questions"] = loads(data.pop("payload_json"), [])
        data["stats"] = loads(data.pop("stats_json"), {})
        if data["index_no"] >= len(data["questions"]):
            return None
        return data

    def update_session(self, session_id: int, index: int, stats: dict, finished: bool = False) -> None:
        self.db.execute(
            "UPDATE sessions SET index_no = ?, stats_json = ?, updated_at = ?, finished = ? WHERE id = ?",
            (index, dumps(stats), now_iso(), 1 if finished else 0, session_id),
        )

    def abandon_sessions(self) -> None:
        self.db.execute("UPDATE sessions SET finished = 1 WHERE finished = 0")

    # ------------------------------------------------------------------
    # 评分与复盘
    # ------------------------------------------------------------------
    def record_review(
        self,
        item_id: int,
        mode: str,
        rating: str,
        *,
        answer_text: str = "",
        clue_used: str = "",
        error_tag: str = "",
        seconds: float = 0,
    ) -> dict:
        item = self.get_item(item_id)
        if not item:
            return {}
        self.db.execute(
            "INSERT INTO reviews(item_id, ts, mode, rating, answer_text, clue_used, error_tag, seconds) "
            "VALUES (?,?,?,?,?,?,?,?)",
            (item_id, now_iso(), mode, rating, answer_text, clue_used, error_tag, seconds),
        )
        result = scheduler.schedule(
            item,
            rating,
            short_rounds=self.db.get_int_setting("short_rounds", 3),
            multiplier=self.db.get_float_setting("long_multiplier", 1.0),
        )
        self.db.execute(
            "UPDATE items SET due_at = ?, interval_days = ?, ease = ?, reps = ?, lapses = ?, "
            "short_rounds = ?, status = ?, updated_at = ? WHERE id = ?",
            (
                result["due_at"],
                result["interval_days"],
                result["ease"],
                result["reps"],
                result["lapses"],
                result["short_rounds"],
                result["status"],
                now_iso(),
                item_id,
            ),
        )
        review_id = self.db.scalar("SELECT MAX(id) FROM reviews")
        return {"review_id": review_id, "schedule": result}

    def add_recode(
        self,
        item_id: int,
        review_id: int | None,
        q1: str,
        q2: str,
        q3: str,
        action: str,
        *,
        clues: list[str] | None = None,
        peg_group_id: int | None = None,
        peg_id: int | None = None,
        error_tag: str = "",
    ) -> None:
        snapshot = {
            "clues": clues or [],
            "peg_group_id": peg_group_id,
            "peg_id": peg_id,
        }
        self.db.execute(
            "INSERT INTO recodes(item_id, review_id, ts, q1, q2, q3, action, snapshot_json) "
            "VALUES (?,?,?,?,?,?,?,?)",
            (item_id, review_id, now_iso(), q1, q2, q3, action, dumps(snapshot)),
        )
        if clues is not None or peg_id is not None:
            self.update_item(item_id, clues=clues or [], peg_group_id=peg_group_id, peg_id=peg_id)
        if action == "recode":
            self.db.execute(
                "UPDATE items SET due_at = ?, interval_days = 1, reps = 0, short_rounds = 0, "
                "updated_at = ? WHERE id = ?",
                ((datetime.now() + timedelta(days=1)).isoformat(timespec="seconds"), now_iso(), item_id),
            )
        else:
            self.db.execute(
                "UPDATE items SET due_at = ?, interval_days = 0.25, lapses = lapses + 1, "
                "updated_at = ? WHERE id = ?",
                ((datetime.now() + timedelta(hours=4)).isoformat(timespec="seconds"), now_iso(), item_id),
            )
        if error_tag and review_id:
            self.db.execute("UPDATE reviews SET error_tag = ? WHERE id = ?", (error_tag, review_id))

    def last_review_for(self, item_id: int) -> dict | None:
        row = self.db.one(
            "SELECT * FROM reviews WHERE item_id = ? ORDER BY id DESC LIMIT 1", (item_id,)
        )
        return dict(row) if row else None

    def recode_for_review(self, review_id: int) -> dict | None:
        row = self.db.one("SELECT * FROM recodes WHERE review_id = ? ORDER BY id DESC LIMIT 1", (review_id,))
        return dict(row) if row else None

    # ------------------------------------------------------------------
    # 统计
    # ------------------------------------------------------------------
    def today_stats(self) -> dict:
        start = today_start_iso()
        rows = self.db.q("SELECT rating, seconds FROM reviews WHERE ts >= ?", (start,))
        total = len(rows)
        passed = sum(1 for r in rows if r["rating"] == "pass")
        seconds = sum(float(r["seconds"] or 0) for r in rows)
        return {
            "count": total,
            "pass": passed,
            "rate": (passed / total * 100) if total else 0,
            "minutes": round(seconds / 60),
        }

    def streak_days(self) -> int:
        days = {
            r["d"][:10]
            for r in self.db.q("SELECT DISTINCT substr(ts, 1, 10) AS d FROM reviews")
        }
        if not days:
            return 0
        streak = 0
        day = datetime.now().date()
        if day.isoformat() not in days:
            day = day - timedelta(days=1)
        while day.isoformat() in days:
            streak += 1
            day -= timedelta(days=1)
        return streak

    def dimension_scores(self, days: int = 30) -> list[dict]:
        start = (datetime.now() - timedelta(days=days)).isoformat(timespec="seconds")
        rows = self.db.q(
            "SELECT i.type AS type, r.rating AS rating FROM reviews r JOIN items i ON i.id = r.item_id "
            "WHERE r.ts >= ?",
            (start,),
        )
        buckets: dict[str, list[str]] = {}
        for row in rows:
            buckets.setdefault(row["type"], []).append(row["rating"])
        result = []
        for key, label, color in content.DIMENSIONS:
            ratings = buckets.get(key, [])
            if ratings:
                score = round(sum(RATING_SCORE[r] for r in ratings) / len(ratings) * 100)
            else:
                score = 0
            result.append({"key": key, "label": label, "color": color, "score": score, "reviews": len(ratings)})
        return result

    def score_history(self, weeks: int = 6) -> dict:
        now = datetime.now()
        labels = []
        start = now - timedelta(weeks=weeks - 1)
        for i in range(weeks):
            labels.append((start + timedelta(weeks=i)).strftime("%m-%d"))
        series: dict[str, list[float | None]] = {k: [None] * weeks for k, _, _ in content.DIMENSIONS}
        rows = self.db.q(
            "SELECT i.type AS type, r.rating AS rating, r.ts AS ts FROM reviews r "
            "JOIN items i ON i.id = r.item_id WHERE r.ts >= ?",
            ((now - timedelta(weeks=weeks)).isoformat(timespec="seconds"),),
        )
        buckets: dict[tuple[str, int], list[float]] = {}
        for row in rows:
            try:
                ts = datetime.fromisoformat(row["ts"])
            except (TypeError, ValueError):
                continue
            idx = int((now - ts).days // 7)
            if 0 <= idx < weeks:
                key = (row["type"], weeks - 1 - idx)
                buckets.setdefault(key, []).append(RATING_SCORE[row["rating"]])
        for (dtype, idx), values in buckets.items():
            if dtype in series:
                series[dtype][idx] = round(sum(values) / len(values) * 100)
        return {"labels": labels, "series": series}

    def error_breakdown(self, days: int = 60) -> list[dict]:
        start = (datetime.now() - timedelta(days=days)).isoformat(timespec="seconds")
        rows = self.db.q(
            "SELECT error_tag, COUNT(*) AS c FROM reviews WHERE ts >= ? AND error_tag != '' GROUP BY error_tag",
            (start,),
        )
        counts = {r["error_tag"]: r["c"] for r in rows}
        return [
            {"key": key, "label": label, "color": color, "count": counts.get(key, 0)}
            for key, label, color in content.ERROR_TAGS
        ]

    def recommendations(self) -> list[dict]:
        dims = self.dimension_scores()
        practiced = [d for d in dims if d["reviews"] > 0]
        recs = []
        if practiced:
            weakest = min(practiced, key=lambda d: d["score"])
            recs.append(
                {
                    "title": f"{weakest['label']}专项",
                    "desc": f"近 30 天该维度提取成功率 {weakest['score']}%，建议专项训练并用弱提示逐步减少依赖。",
                    "mode": "flash" if weakest["key"] == "person" else (
                        "timeline" if weakest["key"] == "event" else (
                            "process" if weakest["key"] == "process" else "mixed"
                        )
                    ),
                    "types": [weakest["key"]],
                }
            )
        errors = sorted(self.error_breakdown(), key=lambda e: e["count"], reverse=True)
        if errors and errors[0]["count"] > 0:
            top = errors[0]
            action = {
                "clue_missing": "重新搭建 2~3 条现实线索，并绑定到具体桩点",
                "order_confusion": "改走流程推演，把每步的目的与前置条件写清楚",
                "scene_mismatch": "检查桩点与信息的场景是否一致，必要时拆分桩组",
                "weak_encoding": "减少单条信息量，优先建立意义关联而非图像联想",
            }[top["key"]]
            recs.append(
                {
                    "title": f"修正{top['label']}",
                    "desc": f"近期出现 {top['count']} 次“{top['label']}”归因。{action}。",
                    "mode": "mixed",
                    "types": [],
                }
            )
        if not recs:
            recs.append(
                {
                    "title": "先建立第一批记忆",
                    "desc": "至少录入 3 条信息并完成两轮训练，系统才能给出针对性建议。",
                    "mode": "wizard",
                    "types": [],
                }
            )
        return recs

    def recent_activity(self, limit: int = 8) -> list[dict]:
        items = [
            {
                "kind": "item",
                "ts": r["updated_at"],
                "item_id": r["id"],
                "title": r["title"],
                "subtitle": f"新增{TYPES_LABEL.get(r['type'], '记忆')}条目",
                "type": r["type"],
            }
            for r in self.db.q(
                "SELECT id, type, title, updated_at FROM items ORDER BY created_at DESC, id DESC LIMIT ?",
                (limit,),
            )
        ]
        reviews = [
            {
                "kind": "review",
                "ts": r["ts"],
                "item_id": r["item_id"],
                "title": r["title"],
                "subtitle": f"{scheduler.RATING_LABELS.get(r['rating'], r['rating'])} · {content.MODE_LABELS.get(r['mode'], r['mode'])}",
                "rating": r["rating"],
                "type": r["type"],
            }
            for r in self.db.q(
                "SELECT r.ts, r.item_id, r.rating, r.mode, i.title, i.type FROM reviews r "
                "JOIN items i ON i.id = r.item_id ORDER BY r.id DESC LIMIT ?",
                (limit,),
            )
        ]
        merged = sorted(items + reviews, key=lambda x: x["ts"], reverse=True)
        return merged[:limit]

    def review_history(self, limit: int = 20) -> list[dict]:
        rows = self.db.q(
            "SELECT r.*, i.title, i.type FROM reviews r JOIN items i ON i.id = r.item_id "
            "ORDER BY r.id DESC LIMIT ?",
            (limit,),
        )
        return [dict(r) for r in rows]

    # ------------------------------------------------------------------
    # 微课进度
    # ------------------------------------------------------------------
    def completed_courses(self) -> set[str]:
        return {r["course_id"] for r in self.db.q("SELECT course_id FROM course_progress")}

    def mark_course_done(self, course_id: str) -> None:
        self.db.execute(
            "INSERT OR IGNORE INTO course_progress(course_id, completed_at) VALUES (?, ?)",
            (course_id, now_iso()),
        )

    # ------------------------------------------------------------------
    # 备份
    # ------------------------------------------------------------------
    # ------------------------------------------------------------------
    # 照片 <-> base64 data URL（让备份自包含，可跨设备 / 跨端互导）
    # ------------------------------------------------------------------
    def _photo_to_data_url(self, path: str) -> str:
        if not path:
            return ""
        p = Path(path)
        if not p.is_absolute():
            p = self.db.home / p
        if not p.exists() or not p.is_file():
            return ""
        mime = mimetypes.guess_type(p.name)[0] or "image/jpeg"
        return f"data:{mime};base64,{base64.b64encode(p.read_bytes()).decode('ascii')}"

    def _data_url_to_photo(self, value: str) -> str:
        """把 base64 data URL 落盘到 photos 目录，返回存储路径；非 data URL 原样返回。"""
        if not isinstance(value, str) or not value.startswith("data:"):
            return value or ""
        try:
            header, b64 = value.split(",", 1)
            mime = header.split(";")[0].split(":", 1)[1]
            ext = mimetypes.guess_extension(mime) or ".jpg"
            if ext == ".jpe":
                ext = ".jpg"
            name = f"{uuid.uuid4().hex}{ext}"
            dest = self.db.home / "photos" / name
            dest.parent.mkdir(parents=True, exist_ok=True)
            dest.write_bytes(base64.b64decode(b64))
            return str(dest)
        except Exception:
            return ""

    # ------------------------------------------------------------------
    # 备份（统一格式，手机端 / 桌面端可互导）
    # ------------------------------------------------------------------
    def export_data(self) -> dict:
        items = []
        for row in self.db.q("SELECT * FROM items"):
            item = self._item_from_row(row)
            details = item.get("details") or {}
            photos = details.get("photos")
            if isinstance(photos, list):
                embedded = []
                for ph in photos:
                    url = self._photo_to_data_url(ph) if isinstance(ph, str) else ""
                    embedded.append(url or ph)
                details["photos"] = embedded
            item["details"] = details
            item.setdefault("summary", "")
            items.append(item)

        pegs = []
        for row in self.db.q("SELECT * FROM pegs"):
            peg = dict(row)
            if peg.get("photo_path"):
                data_url = self._photo_to_data_url(peg["photo_path"])
                if data_url:
                    peg["photo_data"] = data_url
                peg["photo_path"] = ""
            pegs.append(peg)

        settings = {r["key"]: r["value"] for r in self.db.q("SELECT key, value FROM settings")}
        courses = [r["course_id"] for r in self.db.q("SELECT course_id FROM course_progress")]
        profile_row = self.db.one("SELECT * FROM profile WHERE id = 1")

        return {
            "app": "MemTrace",
            "format": "memtrace-json",
            "format_version": 2,
            "exported_from": "desktop",
            "exported_at": now_iso(),
            "version": 1,
            "items": items,
            "pegGroups": [dict(r) for r in self.db.q("SELECT * FROM peg_groups")],
            "pegs": pegs,
            "reviews": [dict(r) for r in self.db.q("SELECT * FROM reviews")],
            "recodes": [dict(r) for r in self.db.q("SELECT * FROM recodes")],
            "courses": courses,
            "settings": settings,
            "profile": dict(profile_row) if profile_row else None,
        }

    def export_to_file(self, path: str) -> None:
        Path(path).write_text(json.dumps(self.export_data(), ensure_ascii=False, indent=2), encoding="utf-8")

    def export_csv(self, path: str) -> None:
        with open(path, "w", newline="", encoding="utf-8-sig") as f:
            writer = csv.writer(f)
            writer.writerow(["类型", "标题", "线索", "队列", "状态", "到期时间", "创建时间", "详情"])
            for item in self.list_items():
                details = item.get("details") or {}
                parts = []
                for key, value in details.items():
                    if key == "photos":
                        continue
                    if value in ("", None):
                        continue
                    text = "；".join(value) if isinstance(value, list) else str(value)
                    parts.append(f"{key}:{text}")
                writer.writerow([
                    content.TYPES.get(item.get("type"), {}).get("label", item.get("type", "")),
                    item.get("title", ""),
                    "；".join(item.get("clues") or []),
                    item.get("queue", ""),
                    item.get("status", ""),
                    item.get("due_at") or "",
                    item.get("created_at") or "",
                    " | ".join(parts),
                ])

    def import_from_file(self, path: str) -> tuple[bool, str]:
        try:
            payload = json.loads(Path(path).read_text(encoding="utf-8"))
        except (OSError, ValueError) as exc:
            return False, f"无法读取文件：{exc}"
        if not isinstance(payload, dict):
            return False, "不是有效的忆迹备份文件"
        # 兼容旧版手机备份（直接是 data 对象）和新版统一格式
        src = payload.get("data") if isinstance(payload.get("data"), dict) else payload
        if not isinstance(src.get("items"), list):
            return False, "这不是有效的忆迹备份文件（缺少 items）"
        try:
            counts = self._replace_all(src)
        except Exception as exc:
            return False, f"导入失败：{exc}"
        return True, (
            f"导入完成：{counts['items']} 条条目、{counts['peg_groups']} 组桩、"
            f"{counts['pegs']} 个桩点、{counts['reviews']} 条训练记录"
        )

    def _replace_all(self, src: dict) -> dict:
        tables = ["items", "peg_groups", "pegs", "reviews", "recodes", "sessions", "course_progress", "settings", "profile"]
        for table in tables:
            self.db.execute(f"DELETE FROM {table}")
        from .db import DEFAULT_SETTINGS
        for key, value in DEFAULT_SETTINGS.items():
            self.db.execute("INSERT INTO settings(key, value) VALUES (?, ?)", (key, value))

        counts = {"items": 0, "peg_groups": 0, "pegs": 0, "reviews": 0, "recodes": 0}
        now = now_iso()
        self.db.conn.execute("BEGIN")
        try:
            for g in (src.get("pegGroups") or src.get("peg_groups") or []):
                if not isinstance(g, dict):
                    continue
                self.db.conn.execute(
                    "INSERT INTO peg_groups(id, kind, name, description, created_at) VALUES (?, ?, ?, ?, ?)",
                    (g.get("id"), g.get("kind", "scene"), g.get("name", "未命名"), g.get("description", ""), g.get("created_at", now)),
                )
                counts["peg_groups"] += 1

            for p in src.get("pegs") or []:
                if not isinstance(p, dict):
                    continue
                photo_path = ""
                if p.get("photo_data"):
                    photo_path = self._data_url_to_photo(p["photo_data"])
                elif p.get("photo_path"):
                    photo_path = self._data_url_to_photo(p["photo_path"]) or p["photo_path"]
                self.db.conn.execute(
                    "INSERT INTO pegs(id, group_id, sort_index, label, description, photo_path) VALUES (?, ?, ?, ?, ?, ?)",
                    (p.get("id"), p.get("group_id"), p.get("sort_index", 0), p.get("label", ""), p.get("description", ""), photo_path),
                )
                counts["pegs"] += 1

            for it in src.get("items") or []:
                if not isinstance(it, dict):
                    continue
                details = it.get("details") if isinstance(it.get("details"), dict) else {}
                photos = details.get("photos")
                if isinstance(photos, list):
                    stored = []
                    for ph in photos:
                        if not isinstance(ph, str) or not ph:
                            continue
                        if ph.startswith("data:"):
                            out = self._data_url_to_photo(ph)
                            if out:
                                stored.append(out)
                        else:
                            stored.append(ph)
                    details["photos"] = stored
                clues = it.get("clues") if isinstance(it.get("clues"), list) else []
                self.db.conn.execute(
                    """INSERT INTO items(id, type, title, summary, details_json, clues_json, question,
                       peg_group_id, peg_id, queue, status, due_at, interval_days, ease, reps,
                       lapses, short_rounds, created_at, updated_at)
                       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
                    (
                        it.get("id"), it.get("type", "number"), it.get("title", "未命名"), it.get("summary", ""),
                        dumps(details), dumps(clues), it.get("question", ""),
                        it.get("peg_group_id"), it.get("peg_id"),
                        it.get("queue", "long"), it.get("status", "training"), it.get("due_at"),
                        it.get("interval_days", 0), it.get("ease", 2.5), it.get("reps", 0),
                        it.get("lapses", 0), it.get("short_rounds", 0),
                        it.get("created_at", now), it.get("updated_at", now),
                    ),
                )
                counts["items"] += 1

            for rv in src.get("reviews") or []:
                if not isinstance(rv, dict):
                    continue
                self.db.conn.execute(
                    "INSERT INTO reviews(id, item_id, ts, mode, rating, answer_text, clue_used, error_tag, seconds) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
                    (
                        rv.get("id"), rv.get("item_id"), rv.get("ts", rv.get("created_at", now)),
                        rv.get("mode", rv.get("type", "daily")), rv.get("rating", "pass"),
                        rv.get("answer_text", ""), rv.get("clue_used", ""),
                        rv.get("error_tag", ""), rv.get("seconds", 0),
                    ),
                )
                counts["reviews"] += 1

            for rc in src.get("recodes") or []:
                if not isinstance(rc, dict):
                    continue
                self.db.conn.execute(
                    "INSERT INTO recodes(id, item_id, review_id, ts, q1, q2, q3, action, snapshot_json) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
                    (
                        rc.get("id"), rc.get("item_id"), rc.get("review_id"),
                        rc.get("ts", rc.get("created_at", now)),
                        rc.get("q1", ""), rc.get("q2", ""), rc.get("q3", ""),
                        rc.get("action", "recode"), dumps(rc.get("snapshot_json") or {}),
                    ),
                )
                counts["recodes"] += 1

            courses = src.get("courses")
            if isinstance(courses, list):
                for cid in courses:
                    if isinstance(cid, str):
                        self.db.conn.execute(
                            "INSERT OR IGNORE INTO course_progress(course_id, completed_at) VALUES (?, ?)", (cid, now),
                        )
            else:
                for c in src.get("course_progress") or []:
                    if isinstance(c, dict) and c.get("course_id"):
                        self.db.conn.execute(
                            "INSERT OR IGNORE INTO course_progress(course_id, completed_at) VALUES (?, ?)",
                            (c.get("course_id"), c.get("completed_at", now)),
                        )

            settings = src.get("settings")
            if isinstance(settings, dict):
                for key, value in settings.items():
                    self.db.conn.execute(
                        "INSERT OR REPLACE INTO settings(key, value) VALUES (?, ?)", (str(key), str(value)),
                    )
            elif isinstance(settings, list):
                for s in settings:
                    if isinstance(s, dict) and s.get("key") is not None:
                        self.db.conn.execute(
                            "INSERT OR REPLACE INTO settings(key, value) VALUES (?, ?)", (str(s["key"]), str(s.get("value", ""))),
                        )

            profile = src.get("profile")
            if isinstance(profile, dict):
                self.db.conn.execute(
                    "INSERT OR REPLACE INTO profile(id, name, baseline_json, created_at) VALUES (1, ?, ?, ?)",
                    (profile.get("name", "我"), dumps(profile.get("baseline_json") or {}), profile.get("created_at", now)),
                )
            self.db.conn.commit()
        except Exception:
            self.db.conn.rollback()
            raise
        return counts

    def clear_all(self) -> None:
        for table in ["items", "peg_groups", "pegs", "reviews", "recodes", "sessions", "course_progress", "settings", "profile"]:
            self.db.execute(f"DELETE FROM {table}")
        from .db import DEFAULT_SETTINGS

        for key, value in DEFAULT_SETTINGS.items():
            self.db.execute("INSERT INTO settings(key, value) VALUES (?, ?)", (key, value))


TYPES_LABEL = {k: v["label"] for k, v in content.TYPES.items()}
