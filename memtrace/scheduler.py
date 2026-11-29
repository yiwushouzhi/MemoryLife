"""改良间隔重复调度：长期知识库队列 + 短期情景队列。"""

from __future__ import annotations

import math
from datetime import datetime, timedelta

PASS = "pass"
FUZZY = "fuzzy"
FAIL = "fail"

RATING_LABELS = {PASS: "顺利提取", FUZZY: "模糊提取", FAIL: "提取失败"}


def _iso(dt: datetime) -> str:
    return dt.isoformat(timespec="seconds")


def schedule_long(item: dict, rating: str, multiplier: float = 1.0) -> dict:
    """长期队列：顺利拉长、模糊小幅拉长、失败大幅缩短。"""
    ease = float(item.get("ease") or 2.5)
    interval = float(item.get("interval_days") or 0)
    reps = int(item.get("reps") or 0)
    lapses = int(item.get("lapses") or 0)
    now = datetime.now()

    if rating == PASS:
        ease = min(3.0, ease + 0.1)
        if reps == 0:
            interval = 1.0
        elif reps == 1:
            interval = 3.0
        else:
            interval = max(interval + 1, interval * ease * max(0.5, multiplier))
        reps += 1
        due = now + timedelta(days=interval)
    elif rating == FUZZY:
        ease = max(1.3, ease - 0.15)
        interval = 1.0 if interval <= 0 else max(1.0, interval * 1.15)
        reps += 1
        due = now + timedelta(days=interval)
    else:
        ease = max(1.3, ease - 0.2)
        interval = max(0.25, min(interval, 1.0) * 0.5)
        reps = 0
        lapses += 1
        due = now + timedelta(hours=6)

    return {
        "ease": round(ease, 2),
        "interval_days": round(interval, 2),
        "reps": reps,
        "lapses": lapses,
        "due_at": _iso(due),
        "status": "training",
        "short_rounds": int(item.get("short_rounds") or 0),
    }


def schedule_short(item: dict, rating: str, rounds_needed: int = 3) -> dict:
    """短期情景队列：最多 N 轮，到期自动归档淘汰。"""
    rounds = int(item.get("short_rounds") or 0) + 1
    now = datetime.now()
    if rating == PASS:
        due = now + timedelta(days=1)
    elif rating == FUZZY:
        due = now + timedelta(hours=8)
    else:
        due = now + timedelta(hours=2)

    archived = rounds >= max(1, rounds_needed)
    return {
        "short_rounds": rounds,
        "reps": int(item.get("reps") or 0) + 1,
        "lapses": int(item.get("lapses") or 0) + (1 if rating == FAIL else 0),
        "interval_days": round((due - now).total_seconds() / 86400, 2),
        "ease": float(item.get("ease") or 2.5),
        "due_at": _iso(due),
        "status": "archived" if archived else "training",
    }


def schedule(item: dict, rating: str, *, short_rounds: int = 3, multiplier: float = 1.0) -> dict:
    if item.get("queue") == "short":
        return schedule_short(item, rating, short_rounds)
    return schedule_long(item, rating, multiplier)


def preview_interval(item: dict, rating: str, *, short_rounds: int = 3, multiplier: float = 1.0) -> str:
    """用于录入/详情页展示“如果这样评级，下次何时复习”。"""
    result = schedule(item, rating, short_rounds=short_rounds, multiplier=multiplier)
    if result["status"] == "archived":
        return "本轮后归档"
    due = datetime.fromisoformat(result["due_at"])
    delta = due - datetime.now()
    days = delta.total_seconds() / 86400
    if days >= 1:
        return f"{math.ceil(days)} 天后"
    hours = max(1, round(delta.total_seconds() / 3600))
    return f"{hours} 小时后"
