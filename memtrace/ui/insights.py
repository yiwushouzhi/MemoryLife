"""能力诊断与总复盘。"""

from __future__ import annotations

from PySide6.QtCore import Qt
from PySide6.QtWidgets import QHBoxLayout, QLabel, QVBoxLayout, QWidget

from .. import content
from ..utils import human_time
from .dialogs import ReviewDetailDialog
from .widgets import (
    Card,
    ClickableCard,
    DonutChart,
    EmptyState,
    LineChart,
    Pill,
    RatingPill,
    ScrollPage,
    button,
    label,
    page_header,
)


class InsightsPage(ScrollPage):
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
        body = self.body
        body.addWidget(
            page_header(
                "能力诊断",
                "看清短板与失败原因，比盲目多刷更重要。数据来自你每次训练后的评级与复盘归因。",
            )
        )

        dims = service.dimension_scores()
        practiced = [d for d in dims if d["reviews"] > 0]
        if not practiced:
            empty = EmptyState(
                "还没有足够的训练数据",
                "完成至少一轮训练后，这里会显示四维记忆曲线、错误归因与专项建议。",
                "去训练",
            )
            if empty.action:
                empty.action.clicked.connect(lambda: self.navigate("training", mode="today"))
            body.addWidget(empty)
            body.addStretch(1)
            return

        body.addWidget(self._dimension_row(dims))

        charts = QHBoxLayout()
        charts.setSpacing(16)
        line_card = Card(padding=20, spacing=8)
        head = QHBoxLayout()
        head.addWidget(label("四维记忆曲线", "h3"))
        head.addStretch(1)
        head.addWidget(label("近 6 周 · 提取成功率", "tiny"))
        line_card.layout.addLayout(head)
        chart = LineChart()
        chart.set_history(service.score_history(6))
        line_card.layout.addWidget(chart, 1)
        charts.addWidget(line_card, 3)
        charts.addWidget(self._error_card(), 2)
        wrap = QWidget()
        wrap.setLayout(charts)
        body.addWidget(wrap)

        body.addWidget(self._recommendations())
        body.addWidget(self._history())

    def _dimension_row(self, dims: list[dict]) -> QWidget:
        wrap = QWidget()
        lay = QHBoxLayout(wrap)
        lay.setContentsMargins(0, 0, 0, 0)
        lay.setSpacing(14)
        for dim in dims:
            card = Card(padding=18, spacing=3)
            top = QHBoxLayout()
            top.addWidget(label(dim["label"], "muted"))
            top.addStretch(1)
            if dim["reviews"]:
                dot = QLabel("●")
                dot.setStyleSheet(f"color:{dim['color']}; font-size:9px;")
                top.addWidget(dot)
            card.layout.addLayout(top)
            value = QLabel(f"{dim['score']}%" if dim["reviews"] else "—")
            value.setStyleSheet(f"font-size:28px; font-weight:700; color:{dim['color'] if dim['reviews'] else '#B9BCC5'};")
            card.layout.addWidget(value)
            caption = f"近 30 天 {dim['reviews']} 次提取" if dim["reviews"] else "暂无训练记录"
            card.layout.addWidget(label(caption, "tiny"))
            lay.addWidget(card)
        return wrap

    def _error_card(self) -> QWidget:
        card = Card(padding=20, spacing=10)
        head = QHBoxLayout()
        head.addWidget(label("错误归因", "h3"))
        head.addStretch(1)
        head.addWidget(label("近 60 天", "tiny"))
        card.layout.addLayout(head)

        data = self.service.error_breakdown()
        total = sum(d["count"] for d in data)
        if not total:
            card.layout.addWidget(label("训练中出现模糊或失败后，复盘页的归因会汇总在这里。", "muted", wrap=True))
            card.layout.addStretch(1)
            return card

        content_row = QHBoxLayout()
        content_row.setSpacing(12)
        donut = DonutChart()
        donut.set_data(data)
        content_row.addWidget(donut, 0, Qt.AlignmentFlag.AlignCenter)
        legend = QVBoxLayout()
        legend.setSpacing(8)
        for item in data:
            row = QHBoxLayout()
            row.setSpacing(8)
            dot = QLabel("●")
            dot.setStyleSheet(f"color:{item['color']}; font-size:10px;")
            row.addWidget(dot)
            row.addWidget(label(item["label"], "body"))
            row.addStretch(1)
            percent = round(item["count"] / total * 100)
            row.addWidget(label(f"{item['count']} · {percent}%", "tiny"))
            legend.addLayout(row)
        content_row.addLayout(legend, 1)
        card.layout.addLayout(content_row)
        card.layout.addStretch(1)
        return card

    def _recommendations(self) -> QWidget:
        card = Card(padding=22, spacing=12)
        card.layout.addWidget(label("系统推荐", "h3"))
        recs = self.service.recommendations()
        for index, rec in enumerate(recs):
            row = QHBoxLayout()
            row.setSpacing(14)
            mark = QLabel("建议" if index == 0 else "修正")
            mark.setFixedSize(40, 40)
            mark.setAlignment(Qt.AlignmentFlag.AlignCenter)
            mark.setStyleSheet(
                "background:#EFEFFC; color:#5B5BD6; border-radius:10px; font-size:11px; font-weight:700;"
            )
            row.addWidget(mark, 0, Qt.AlignmentFlag.AlignTop)
            texts = QVBoxLayout()
            texts.setSpacing(3)
            texts.addWidget(label(rec["title"], "body"))
            desc = label(rec["desc"], "muted", wrap=True)
            texts.addWidget(desc)
            row.addLayout(texts, 1)
            start = button("开始专项", "soft")
            start.clicked.connect(lambda _=False, r=rec: self._start_rec(r))
            row.addWidget(start, 0, Qt.AlignmentFlag.AlignTop)
            card.layout.addLayout(row)
            if index < len(recs) - 1:
                line = QWidget()
                line.setFixedHeight(1)
                line.setStyleSheet("background:#F0F1F5;")
                card.layout.addWidget(line)
        return card

    def _start_rec(self, rec: dict) -> None:
        if rec["mode"] == "wizard":
            self.navigate("wizard")
        else:
            self.navigate("training", mode=rec["mode"], type_filter=rec.get("types") or None)

    def _history(self) -> QWidget:
        card = Card(padding=20, spacing=4)
        head = QHBoxLayout()
        head.addWidget(label("历史训练记录", "h3"))
        head.addStretch(1)
        head.addWidget(label("点击查看当时复盘内容", "tiny"))
        card.layout.addLayout(head)
        card.layout.addSpacing(6)
        history = self.service.review_history(20)
        if not history:
            card.layout.addWidget(label("暂无历史记录。", "muted"))
            return card
        for review in history:
            card.layout.addWidget(self._history_row(review))
        return card

    def _history_row(self, review: dict) -> QWidget:
        card = ClickableCard()
        lay = QHBoxLayout(card)
        lay.setContentsMargins(12, 10, 12, 10)
        lay.setSpacing(12)
        texts = QVBoxLayout()
        texts.setSpacing(2)
        title = label(review.get("title", ""), "body")
        title.setStyleSheet("font-weight:600; background:transparent;")
        texts.addWidget(title)
        meta = f"{human_time(review.get('ts'))} · {content.MODE_LABELS.get(review.get('mode', ''), review.get('mode', ''))}"
        texts.addWidget(label(meta, "tiny"))
        lay.addLayout(texts, 1)
        tag = content.ERROR_TAG_LABELS.get(review.get("error_tag", ""))
        if tag:
            lay.addWidget(Pill(tag, "#C08018", "#FCF2DE"))
        lay.addWidget(RatingPill(review.get("rating", "")))
        card.clicked.connect(lambda r=review: self._open_review(r))
        return card

    def _open_review(self, review: dict) -> None:
        dialog = ReviewDetailDialog(self.service, review, self)
        dialog.exec()
