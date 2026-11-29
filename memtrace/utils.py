"""通用小工具。"""

from __future__ import annotations

from datetime import datetime


def parse_ts(value: str | None) -> datetime | None:
    if not value:
        return None
    try:
        return datetime.fromisoformat(value)
    except ValueError:
        return None


def human_time(value: str | None) -> str:
    dt = parse_ts(value)
    if not dt:
        return ""
    now = datetime.now()
    if dt.date() == now.date():
        return dt.strftime("今天 %H:%M")
    if (now.date() - dt.date()).days == 1:
        return dt.strftime("昨天 %H:%M")
    if dt.year == now.year:
        return dt.strftime("%m-%d %H:%M")
    return dt.strftime("%Y-%m-%d")


def due_text(value: str | None) -> str:
    dt = parse_ts(value)
    if not dt:
        return "未排期"
    delta = dt - datetime.now()
    if delta.total_seconds() <= 0:
        return "待复习"
    days = delta.total_seconds() / 86400
    if days >= 1:
        return f"{int(days)} 天后"
    hours = max(1, int(delta.total_seconds() / 3600))
    return f"{hours} 小时后"


def clip(text: str, length: int = 60) -> str:
    text = (text or "").replace("\n", " ").strip()
    return text if len(text) <= length else text[: length - 1] + "…"
