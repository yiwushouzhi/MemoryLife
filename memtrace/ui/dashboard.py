"""首页 Dashboard。"""

from __future__ import annotations

from datetime import datetime

from PySide6.QtCore import Qt
from PySide6.QtWidgets import QFrame, QGridLayout, QHBoxLayout, QLabel, QProgressBar, QVBoxLayout, QWidget

from .dialogs import ItemDetailDialog
from .widgets import (
    Card,
    CompactItemRow,
    EmptyState,
    QuickTile,
    ScrollPage,
    StatTile,
    button,
    label,
    page_header,
)

WEEKDAYS = ["星期一", "星期二", "星期三", "星期四", "星期五", "星期六", "星期日"]


class DashboardPage(ScrollPage):
    def __init__(self, service, navigate, parent=None):
        super().__init__(parent)
        self.service = service
        self.navigate = navigate

    def _clear(self) -> None:
        while self.body.count():
            item = self.body.takeAt(0)
            if item.widget():
                widget = item.widget()
                widget.setParent(None)
                widget.deleteLater()
            elif item.layout():
                self._clear_layout(item.layout())

    def _clear_layout(self, layout) -> None:
        while layout.count():
            item = layout.takeAt(0)
            if item.widget():
                widget = item.widget()
                widget.setParent(None)
                widget.deleteLater()
            elif item.layout():
                self._clear_layout(item.layout())

    def on_show(self, **_):
        self._clear()
        service = self.service
        profile = service.profile() or {}
        name = profile.get("name") or "我"
        now = datetime.now()
        hour = now.hour
        greeting = "早上好" if hour < 11 else ("中午好" if hour < 14 else ("下午好" if hour < 18 else "晚上好"))
        date_text = f"{now.year} 年 {now.month} 月 {now.day} 日 · {WEEKDAYS[now.weekday()]}"

        new_btn = button("＋ 新建记忆条目", "primary")
        new_btn.clicked.connect(lambda: self.navigate("wizard"))
        self.body.addWidget(page_header(f"{greeting}，{name}", date_text, new_btn))

        due = service.due_count()
        stats = service.today_stats()
        streak = service.streak_days()
        minutes = max(3, round(due * 1.5)) if due else 0

        self.body.addWidget(self._hero(due, stats, minutes))
        self.body.addWidget(self._stat_row(stats, streak, service))

        section = QHBoxLayout()
        section.addWidget(label("快捷入口", "h2"))
        section.addStretch(1)
        section.addWidget(label("所有训练都遵循：先回忆，再看答案", "tiny"))
        section_wrap = QWidget()
        section_wrap.setLayout(section)
        self.body.addWidget(section_wrap)
        self.body.addWidget(self._quick_grid())

        bottom = QHBoxLayout()
        bottom.setSpacing(18)
        bottom.addWidget(self._recent_card(), 3)
        bottom.addWidget(self._weak_card(), 2)
        wrap = QWidget()
        wrap.setLayout(bottom)
        self.body.addWidget(wrap)
        self.body.addStretch(1)

    def _hero(self, due: int, stats: dict, minutes: int) -> QWidget:
        hero = QFrame()
        hero.setProperty("class", "hero")
        hero.setFixedHeight(176)
        lay = QHBoxLayout(hero)
        lay.setContentsMargins(30, 26, 30, 26)
        lay.setSpacing(20)

        left = QVBoxLayout()
        left.setSpacing(4)
        title = QLabel("今日待复习")
        title.setStyleSheet("color: rgba(255,255,255,0.72); font-size: 13px;")
        left.addWidget(title)
        number_row = QHBoxLayout()
        number_row.setSpacing(8)
        big = QLabel(str(due))
        big.setStyleSheet("color: #FFFFFF; font-size: 46px; font-weight: 700;")
        unit = QLabel("条")
        unit.setStyleSheet("color: rgba(255,255,255,0.75); font-size: 15px;")
        unit.setAlignment(Qt.AlignmentFlag.AlignBottom)
        number_row.addWidget(big)
        number_row.addWidget(unit)
        number_row.addStretch(1)
        left.addLayout(number_row)
        sub_text = (
            f"预计 {minutes} 分钟 · 今日已完成 {stats['count']} 次提取"
            if due
            else "今日队列已清空，可以新建一条记忆或做专项训练"
        )
        active = self.service.active_session()
        if active:
            left_count = len(active["questions"]) - active["index_no"]
            sub_text = f"上次训练还剩 {left_count} 题 · 开始后自动继续"
        sub = QLabel(sub_text)
        sub.setStyleSheet("color: rgba(255,255,255,0.7); font-size: 12px;")
        left.addWidget(sub)
        lay.addLayout(left, 1)

        actions = QVBoxLayout()
        actions.setSpacing(10)
        actions.setAlignment(Qt.AlignmentFlag.AlignVCenter)
        if due:
            start = button("开始今日训练  →", "white")
            start.setFixedHeight(40)
            start.setMinimumWidth(168)
            start.clicked.connect(lambda: self.navigate("training", mode="today"))
            actions.addWidget(start)
        else:
            create = button("新建一条记忆  →", "white")
            create.setFixedHeight(40)
            create.setMinimumWidth(168)
            create.clicked.connect(lambda: self.navigate("wizard"))
            actions.addWidget(create)
        pick = button("自选训练模式", "")
        pick.setFixedHeight(38)
        pick.setMinimumWidth(168)
        pick.setStyleSheet(
            "background: rgba(255,255,255,0.14); border: 1px solid rgba(255,255,255,0.22);"
            "color: #FFFFFF; border-radius: 9px; padding: 8px 14px;"
        )
        pick.clicked.connect(lambda: self.navigate("training", mode=None))
        actions.addWidget(pick)
        lay.addLayout(actions, 0)
        return hero

    def _stat_row(self, stats: dict, streak: int, service) -> QWidget:
        wrap = QWidget()
        lay = QHBoxLayout(wrap)
        lay.setContentsMargins(0, 0, 0, 0)
        lay.setSpacing(16)
        minutes_text = f"累计约 {stats['minutes']} 分钟" if stats["minutes"] else "每次提取都会计时"
        lay.addWidget(StatTile(str(stats["count"]), "今日训练次数", hint=minutes_text))
        lay.addWidget(StatTile(f"{stats['rate']:.0f}%", "今日提取成功率", hint=f"{stats['pass']} 次顺利提取"))
        lay.addWidget(StatTile(f"{streak} 天", "连续训练", hint="保持短时、高频的节奏"))
        return wrap

    def _quick_grid(self) -> QWidget:
        wrap = QWidget()
        grid = QGridLayout(wrap)
        grid.setContentsMargins(0, 0, 0, 0)
        grid.setSpacing(14)
        entries = [
            ("人", "#5B8DEF", "#EAF1FE", "新建记忆条目", "先构建线索，再入队", lambda: self.navigate("wizard")),
            ("桩", "#8B7BEF", "#F0EDFE", "地点桩库", "真实空间与序列桩", lambda: self.navigate("pegs")),
            ("练", "#E08A4B", "#FDF1E7", "训练中心", "五种提取模式", lambda: self.navigate("training", mode=None)),
            ("诊", "#3FAE86", "#E9F7F1", "能力诊断", "看曲线与错误归因", lambda: self.navigate("insights")),
            ("课", "#D46B8C", "#FBEBF0", "学习微课", "先懂原理再练", lambda: self.navigate("courses")),
        ]
        for index, entry in enumerate(entries):
            tile = QuickTile(entry[0], entry[1], entry[2], entry[3], entry[4])
            tile.clicked.connect(entry[5])
            grid.addWidget(tile, index // 5, index % 5)
        return wrap

    def _recent_card(self) -> QWidget:
        card = Card(padding=18, spacing=2)
        head = QHBoxLayout()
        head.addWidget(label("最近记忆动态", "h3"))
        head.addStretch(1)
        head.addWidget(label("条目 · 训练 · 复盘", "tiny"))
        card.layout.addLayout(head)
        card.layout.addSpacing(6)
        activity = self.service.recent_activity(7)
        if not activity:
            empty = EmptyState("还没有记忆动态", "从一条真实需要记住的信息开始。", "新建记忆条目")
            if empty.action:
                empty.action.clicked.connect(lambda: self.navigate("wizard"))
            card.layout.addWidget(empty)
            return card
        for entry in activity:
            subtitle = entry.get("subtitle", "")
            row = CompactItemRow({"type": entry.get("type", "person"), "title": entry.get("title", ""), "summary": subtitle})
            row.clicked.connect(lambda i=entry["item_id"]: self._open_item(i))
            card.layout.addWidget(row)
        return card

    def _open_item(self, item_id: int) -> None:
        dialog = ItemDetailDialog(
            self.service,
            item_id,
            self,
            on_convert=lambda i: self.navigate("wizard", item_id=i),
        )
        dialog.exec()

    def _weak_card(self) -> QWidget:
        card = Card(padding=18, spacing=12)
        head = QHBoxLayout()
        head.addWidget(label("薄弱维度", "h3"))
        head.addStretch(1)
        more = button("查看诊断", "ghost")
        more.clicked.connect(lambda: self.navigate("insights"))
        head.addWidget(more)
        card.layout.addLayout(head)
        dims = [d for d in self.service.dimension_scores() if d["reviews"] > 0]
        dims.sort(key=lambda d: d["score"])
        if not dims:
            card.layout.addWidget(label("完成几轮训练后，这里会显示你最需要加强的维度。", "muted", wrap=True))
            card.layout.addStretch(1)
            return card
        for dim in dims[:3]:
            block = QVBoxLayout()
            block.setSpacing(6)
            top = QHBoxLayout()
            top.addWidget(label(dim["label"], "body"))
            top.addStretch(1)
            score = QLabel(f"{dim['score']}%")
            score.setStyleSheet(f"color:{dim['color']}; font-weight:700;")
            top.addWidget(score)
            block.addLayout(top)
            bar = QProgressBar()
            bar.setValue(int(dim["score"]))
            bar.setFixedHeight(8)
            bar.setTextVisible(False)
            bar.setStyleSheet(
                "QProgressBar{background:#EFF0F4;border:none;border-radius:4px;}"
                f"QProgressBar::chunk{{background:{dim['color']};border-radius:4px;}}"
            )
            block.addWidget(bar)
            block.addWidget(label(f"近 30 天 {dim['reviews']} 次提取", "tiny"))
            card.layout.addLayout(block)
        card.layout.addStretch(1)
        return card
