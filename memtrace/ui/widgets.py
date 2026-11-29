"""通用 UI 组件。"""

from __future__ import annotations

from PySide6.QtCore import QRectF, Qt, Signal
from PySide6.QtGui import QColor, QFont, QPainter, QPen
from PySide6.QtWidgets import (
    QComboBox,
    QFrame,
    QHBoxLayout,
    QLabel,
    QLineEdit,
    QPushButton,
    QScrollArea,
    QSizePolicy,
    QVBoxLayout,
    QWidget,
)

from ..content import TYPES
from ..utils import due_text


def set_class(widget: QWidget, name: str) -> QWidget:
    widget.setProperty("class", name)
    return widget


def label(text: str = "", cls: str = "", wrap: bool = False) -> QLabel:
    w = QLabel(text)
    if cls:
        set_class(w, cls)
    w.setWordWrap(wrap)
    return w


def button(text: str, cls: str = "", parent=None) -> QPushButton:
    b = QPushButton(text, parent)
    if cls:
        set_class(b, cls)
    b.setCursor(Qt.CursorShape.PointingHandCursor)
    return b


def repolish(widget: QWidget) -> None:
    widget.style().unpolish(widget)
    widget.style().polish(widget)
    widget.update()


def divider() -> QFrame:
    line = QFrame()
    line.setFrameShape(QFrame.Shape.HLine)
    line.setFrameShadow(QFrame.Shadow.Plain)
    set_class(line, "divider")
    line.setFixedHeight(1)
    return line


class Card(QFrame):
    def __init__(self, padding: int = 20, spacing: int = 12, parent=None):
        super().__init__(parent)
        set_class(self, "card")
        self.layout = QVBoxLayout(self)
        self.layout.setContentsMargins(padding, padding, padding, padding)
        self.layout.setSpacing(spacing)


class VBox(QWidget):
    def __init__(self, spacing: int = 8, margins: tuple[int, int, int, int] = (0, 0, 0, 0), parent=None):
        super().__init__(parent)
        self.layout = QVBoxLayout(self)
        self.layout.setContentsMargins(*margins)
        self.layout.setSpacing(spacing)


class HBox(QWidget):
    def __init__(self, spacing: int = 8, margins: tuple[int, int, int, int] = (0, 0, 0, 0), parent=None):
        super().__init__(parent)
        self.layout = QHBoxLayout(self)
        self.layout.setContentsMargins(*margins)
        self.layout.setSpacing(spacing)


def hline_row(left: QWidget, right: QWidget | None = None, spacing: int = 10) -> QWidget:
    box = QWidget()
    lay = QHBoxLayout(box)
    lay.setContentsMargins(0, 0, 0, 0)
    lay.setSpacing(spacing)
    lay.addWidget(left)
    lay.addStretch(1)
    if right is not None:
        lay.addWidget(right)
    return box


def page_header(title: str, subtitle: str = "", right: QWidget | None = None) -> QWidget:
    box = QWidget()
    lay = QHBoxLayout(box)
    lay.setContentsMargins(0, 0, 0, 0)
    lay.setSpacing(16)
    texts = VBox(4)
    texts.layout.addWidget(label(title, "h1"))
    if subtitle:
        texts.layout.addWidget(label(subtitle, "muted", wrap=True))
    lay.addWidget(texts, 1)
    if right is not None:
        lay.addWidget(right, 0, Qt.AlignmentFlag.AlignBottom)
    return box


class ScrollPage(QWidget):
    def __init__(self, parent=None, margins: tuple[int, int, int, int] = (36, 28, 36, 36)):
        super().__init__(parent)
        outer = QVBoxLayout(self)
        outer.setContentsMargins(0, 0, 0, 0)
        self.scroll = QScrollArea()
        self.scroll.setWidgetResizable(True)
        self.scroll.setHorizontalScrollBarPolicy(Qt.ScrollBarPolicy.ScrollBarAlwaysOff)
        outer.addWidget(self.scroll)
        self.canvas = QWidget()
        self.scroll.setWidget(self.canvas)
        self.body = QVBoxLayout(self.canvas)
        self.body.setContentsMargins(*margins)
        self.body.setSpacing(18)
        self.body.setAlignment(Qt.AlignmentFlag.AlignTop)


class Badge(QLabel):
    def __init__(self, type_key: str, size: int = 36, radius: int = 10, parent=None):
        meta = TYPES.get(type_key, TYPES["person"])
        super().__init__(meta["badge"], parent)
        self.setFixedSize(size, size)
        self.setAlignment(Qt.AlignmentFlag.AlignCenter)
        self.setStyleSheet(
            f"background: {meta['soft']}; color: {meta['color']};"
            f"border-radius: {radius}px; font-size: {max(11, int(size * 0.4))}px; font-weight: 700;"
        )


class Pill(QLabel):
    def __init__(self, text: str, color: str = "#5B5BD6", bg: str = "#EFEFFC", parent=None):
        super().__init__(text, parent)
        self.setStyleSheet(
            f"background: {bg}; color: {color}; border-radius: 10px;"
            "padding: 3px 9px; font-size: 11px; font-weight: 600;"
        )
        self.setAlignment(Qt.AlignmentFlag.AlignCenter)


class RatingPill(Pill):
    def __init__(self, rating: str, parent=None):
        mapping = {
            "pass": ("顺利提取", "#2E9E6B", "#E8F6EF"),
            "fuzzy": ("模糊提取", "#C08018", "#FCF2DE"),
            "fail": ("提取失败", "#CF4B4B", "#FBEBEB"),
        }
        text, color, bg = mapping.get(rating, (rating, "#6E7280", "#F1F2F5"))
        super().__init__(text, color, bg, parent)


class CompactItemRow(QFrame):
    """列表中的一条记录，可点击。"""

    clicked = Signal()

    def __init__(self, item: dict, subtitle: str = "", right_text: str = "", parent=None):
        super().__init__(parent)
        set_class(self, "clickRow")
        self.setCursor(Qt.CursorShape.PointingHandCursor)
        lay = QHBoxLayout(self)
        lay.setContentsMargins(8, 8, 8, 8)
        lay.setSpacing(12)
        lay.addWidget(Badge(item.get("type", "person"), 30, 8))
        texts = VBox(2)
        title = label(item.get("title", "未命名"), "body")
        title.setStyleSheet("font-weight: 600;")
        texts.layout.addWidget(title)
        texts.layout.addWidget(label(subtitle or item.get("summary", ""), "tiny"))
        lay.addWidget(texts, 1)
        if right_text:
            lay.addWidget(label(right_text, "tiny"))
        self.setToolTip(item.get("title", ""))

    def mouseReleaseEvent(self, event):  # noqa: N802
        if event.button() == Qt.MouseButton.LeftButton:
            self.clicked.emit()
        super().mouseReleaseEvent(event)


class ClickableCard(QFrame):
    clicked = Signal()

    def __init__(self, parent=None):
        super().__init__(parent)
        set_class(self, "typeCard")
        self.setCursor(Qt.CursorShape.PointingHandCursor)
        self.setAttribute(Qt.WidgetAttribute.WA_Hover, True)

    def mouseReleaseEvent(self, event):  # noqa: N802
        if event.button() == Qt.MouseButton.LeftButton:
            self.clicked.emit()
        super().mouseReleaseEvent(event)


class QuickTile(ClickableCard):
    def __init__(self, badge_text: str, color: str, soft: str, title: str, subtitle: str, parent=None):
        super().__init__(parent)
        self.setFixedHeight(104)
        lay = QVBoxLayout(self)
        lay.setContentsMargins(16, 14, 16, 14)
        lay.setSpacing(8)
        mark = QLabel(badge_text)
        mark.setFixedSize(34, 34)
        mark.setAlignment(Qt.AlignmentFlag.AlignCenter)
        mark.setStyleSheet(
            f"background: {soft}; color: {color}; border-radius: 9px; font-weight: 700; font-size: 14px;"
        )
        lay.addWidget(mark)
        lay.addWidget(label(title, "h3"))
        sub = label(subtitle, "tiny", wrap=True)
        lay.addWidget(sub)
        lay.addStretch(1)


class ModeCard(ClickableCard):
    def __init__(self, meta: dict, count_text: str, parent=None):
        super().__init__(parent)
        self.setFixedHeight(142)
        lay = QVBoxLayout(self)
        lay.setContentsMargins(18, 16, 18, 16)
        lay.setSpacing(6)
        top = QHBoxLayout()
        top.setSpacing(8)
        title = label(meta["title"], "h3")
        top.addWidget(title)
        top.addStretch(1)
        top.addWidget(label(count_text, "tiny"))
        lay.addLayout(top)
        lay.addWidget(label(meta["desc"], "muted", wrap=True))
        lay.addStretch(1)
        lay.addWidget(label("开始训练  →", "tiny"))

    def mouseReleaseEvent(self, event):  # noqa: N802
        if event.button() == Qt.MouseButton.LeftButton:
            self.clicked.emit()
        super().mouseReleaseEvent(event)


class StatTile(Card):
    def __init__(self, value: str, caption: str, accent: str = "#17181D", hint: str = "", parent=None):
        super().__init__(padding=18, spacing=4, parent=parent)
        val = QLabel(value)
        val.setStyleSheet(f"font-size: 26px; font-weight: 700; color: {accent};")
        self.layout.addWidget(val)
        self.layout.addWidget(label(caption, "muted"))
        if hint:
            self.layout.addWidget(label(hint, "tiny"))
        self.value_label = val


class EmptyState(QWidget):
    def __init__(self, title: str, desc: str, action_text: str = "", parent=None):
        super().__init__(parent)
        lay = QVBoxLayout(self)
        lay.setContentsMargins(0, 50, 0, 50)
        lay.setSpacing(8)
        lay.setAlignment(Qt.AlignmentFlag.AlignCenter)
        icon = QLabel("·")
        icon.setStyleSheet("font-size: 30px; color: #C6C9D2; font-weight: 700;")
        icon.setAlignment(Qt.AlignmentFlag.AlignCenter)
        lay.addWidget(icon)
        lay.addWidget(label(title, "h3"), 0, Qt.AlignmentFlag.AlignCenter)
        lay.addWidget(label(desc, "muted", wrap=True), 0, Qt.AlignmentFlag.AlignCenter)
        self.action = None
        if action_text:
            self.action = button(action_text, "soft")
            lay.addSpacing(6)
            lay.addWidget(self.action, 0, Qt.AlignmentFlag.AlignCenter)


class ClueEditor(QWidget):
    """提取线索列表编辑器。"""

    changed = Signal()

    def __init__(self, suggestions: list[str] | None = None, parent=None):
        super().__init__(parent)
        self._rows: list[tuple[QWidget, QLineEdit]] = []
        outer = QVBoxLayout(self)
        outer.setContentsMargins(0, 0, 0, 0)
        outer.setSpacing(10)

        self.rows_box = QVBoxLayout()
        self.rows_box.setSpacing(8)
        outer.addLayout(self.rows_box)

        add_row = QHBoxLayout()
        add_row.setSpacing(8)
        add_btn = button("+ 添加一条提取线索", "soft")
        add_btn.clicked.connect(lambda: self.add_row())
        add_row.addWidget(add_btn)
        add_row.addStretch(1)
        outer.addLayout(add_row)

        if suggestions:
            hint = label("可以从这些角度想：", "tiny")
            outer.addWidget(hint)
            chips = QHBoxLayout()
            chips.setSpacing(6)
            for text in suggestions[:5]:
                chip = button(text, "chip")
                chip.clicked.connect(lambda _=False, t=text: self.add_row(t))
                chips.addWidget(chip)
            chips.addStretch(1)
            outer.addLayout(chips)

    def add_row(self, text: str = "") -> None:
        row = QWidget()
        lay = QHBoxLayout(row)
        lay.setContentsMargins(0, 0, 0, 0)
        lay.setSpacing(6)
        edit = QLineEdit()
        edit.setPlaceholderText("现实中会先出现、并指向这条信息的东西")
        edit.setText(text)
        edit.textChanged.connect(lambda _="": self.changed.emit())
        remove = button("×", "ghost")
        remove.setFixedSize(30, 30)
        remove.setToolTip("删除这条线索")
        lay.addWidget(edit, 1)
        lay.addWidget(remove)
        self.rows_box.addWidget(row)
        self._rows.append((row, edit))
        remove.clicked.connect(lambda: self._remove(row, edit))
        self.changed.emit()
        if not text:
            edit.setFocus()

    def _remove(self, row: QWidget, edit: QLineEdit) -> None:
        for i, (r, e) in enumerate(self._rows):
            if e is edit:
                self._rows.pop(i)
                break
        self.rows_box.removeWidget(row)
        row.setParent(None)
        row.deleteLater()
        self.changed.emit()

    def clues(self) -> list[str]:
        return [e.text().strip() for _, e in self._rows if e.text().strip()]

    def set_clues(self, clues: list[str]) -> None:
        while self._rows:
            row, edit = self._rows.pop()
            row.setParent(None)
            row.deleteLater()
        for clue in clues:
            self.add_row(clue)
        if not clues:
            self.add_row()

    def count(self) -> int:
        return len(self.clues())


class PegSelector(QWidget):
    """地点桩选择器：桩组 + 桩点。"""

    def __init__(self, service, kind: str | None = None, parent=None):
        super().__init__(parent)
        self.service = service
        self.kind = kind
        lay = QVBoxLayout(self)
        lay.setContentsMargins(0, 0, 0, 0)
        lay.setSpacing(8)
        self.group_combo = QComboBox()
        self.group_combo.setMinimumHeight(36)
        self.peg_combo = QComboBox()
        self.peg_combo.setMinimumHeight(36)
        lay.addWidget(self.group_combo)
        lay.addWidget(self.peg_combo)
        self.group_combo.currentIndexChanged.connect(self._load_pegs)
        self._populate_groups()

    def _populate_groups(self) -> None:
        self.group_combo.blockSignals(True)
        self.group_combo.clear()
        self.group_combo.addItem("不绑定地点桩", None)
        for group in self.service.all_group_options():
            if self.kind and group["kind"] != self.kind:
                continue
            kind = "场景桩" if group["kind"] == "scene" else "序列桩"
            self.group_combo.addItem(f"{kind} · {group['name']}", group["id"])
        self.group_combo.blockSignals(False)
        self._load_pegs()

    def _load_pegs(self, *_):
        self.peg_combo.clear()
        self.peg_combo.addItem("不指定桩点", None)
        group_id = self.group_combo.currentData()
        if group_id:
            for peg in self.service.list_pegs(group_id):
                self.peg_combo.addItem(peg["label"], peg["id"])

    def values(self) -> tuple[int | None, int | None]:
        return self.group_combo.currentData(), self.peg_combo.currentData()

    def set_values(self, group_id, peg_id) -> None:
        self._populate_groups()
        index = self.group_combo.findData(group_id)
        self.group_combo.setCurrentIndex(max(0, index))
        self._load_pegs()
        if peg_id is not None:
            pidx = self.peg_combo.findData(peg_id)
            if pidx >= 0:
                self.peg_combo.setCurrentIndex(pidx)


class LineChart(QWidget):
    """四维记忆曲线。"""

    COLORS = {"person": "#5B8DEF", "event": "#E08A4B", "number": "#3FAE86", "process": "#8B7BEF"}
    NAMES = {"person": "人物", "event": "事件", "number": "数字", "process": "流程"}

    def __init__(self, parent=None):
        super().__init__(parent)
        self.history = {"labels": [], "series": {}}
        self.setMinimumHeight(250)
        self.setSizePolicy(QSizePolicy.Policy.Expanding, QSizePolicy.Policy.Expanding)

    def set_history(self, history: dict) -> None:
        self.history = history
        self.update()

    def paintEvent(self, event):  # noqa: N802
        painter = QPainter(self)
        painter.setRenderHint(QPainter.RenderHint.Antialiasing)
        rect = self.rect()
        left, right, top, bottom = 38, 14, 44, 28
        plot = QRectF(left, top, max(10, rect.width() - left - right), max(10, rect.height() - top - bottom))

        font = QFont("Noto Sans CJK SC", 9)
        painter.setFont(font)
        painter.setPen(QPen(QColor("#E8E9EE"), 1))
        for i, value in enumerate([0, 25, 50, 75, 100]):
            y = plot.bottom() - plot.height() * value / 100
            painter.drawLine(int(plot.left()), int(y), int(plot.right()), int(y))
            painter.setPen(QPen(QColor("#9A9DAB"), 1))
            painter.drawText(QRectF(0, y - 8, left - 8, 16), Qt.AlignmentFlag.AlignRight | Qt.AlignmentFlag.AlignVCenter, str(value))
            painter.setPen(QPen(QColor("#E8E9EE"), 1))

        labels = self.history.get("labels") or []
        series = self.history.get("series") or {}
        has_data = any(v is not None for values in series.values() for v in values)
        if not has_data:
            painter.setPen(QPen(QColor("#9A9DAB"), 1))
            painter.setFont(QFont("Noto Sans CJK SC", 11))
            painter.drawText(plot, Qt.AlignmentFlag.AlignCenter, "暂无足够的训练数据")
            return

        if labels:
            font_small = QFont("Noto Sans CJK SC", 8)
            painter.setFont(font_small)
            painter.setPen(QPen(QColor("#9A9DAB"), 1))
            for i, text in enumerate(labels):
                x = plot.left() + (plot.width() * i / max(1, len(labels) - 1))
                painter.drawText(QRectF(x - 30, plot.bottom() + 6, 60, 16), Qt.AlignmentFlag.AlignCenter, text)

        # 图例
        painter.setFont(font_small)
        lx = plot.left()
        for key in ["person", "event", "number", "process"]:
            color = QColor(self.COLORS[key])
            painter.setPen(QPen(color, 2))
            painter.drawLine(int(lx), 16, int(lx + 14), 16)
            painter.setBrush(color)
            painter.drawEllipse(QRectF(lx + 5, 12.5, 7, 7))
            painter.setPen(QPen(QColor("#6E7280"), 1))
            painter.drawText(QRectF(lx + 19, 7, 42, 18), Qt.AlignmentFlag.AlignVCenter, self.NAMES[key])
            lx += 72

        for key, values in series.items():
            color = QColor(self.COLORS.get(key, "#5B5BD6"))
            points: list[tuple[float, float]] = []
            for i, value in enumerate(values):
                if value is None:
                    if len(points) > 1:
                        self._draw_path(painter, color, points)
                    points = []
                    continue
                x = plot.left() + (plot.width() * i / max(1, len(values) - 1))
                y = plot.bottom() - plot.height() * max(0, min(100, value)) / 100
                points.append((x, y))
            if points:
                self._draw_path(painter, color, points)

    def _draw_path(self, painter: QPainter, color: QColor, points: list[tuple[float, float]]) -> None:
        pen = QPen(color, 2.2)
        pen.setJoinStyle(Qt.PenJoinStyle.RoundJoin)
        pen.setCapStyle(Qt.PenCapStyle.RoundCap)
        painter.setPen(pen)
        painter.setBrush(Qt.BrushStyle.NoBrush)
        for i in range(len(points) - 1):
            painter.drawLine(int(points[i][0]), int(points[i][1]), int(points[i + 1][0]), int(points[i + 1][1]))
        painter.setBrush(color)
        painter.setPen(Qt.PenStyle.NoPen)
        for x, y in points:
            painter.drawEllipse(QRectF(x - 3, y - 3, 6, 6))


class DonutChart(QWidget):
    def __init__(self, parent=None):
        super().__init__(parent)
        self.data: list[dict] = []
        self.setMinimumSize(170, 170)
        self.setMaximumWidth(210)

    def set_data(self, data: list[dict]) -> None:
        self.data = data
        self.update()

    def paintEvent(self, event):  # noqa: N802
        painter = QPainter(self)
        painter.setRenderHint(QPainter.RenderHint.Antialiasing)
        size = min(self.width(), self.height()) - 16
        rect = QRectF((self.width() - size) / 2, (self.height() - size) / 2, size, size)
        pen = QPen(QColor("#EFF0F4"), 18)
        pen.setCapStyle(Qt.PenCapStyle.FlatCap)
        painter.setPen(pen)
        painter.drawArc(rect.adjusted(9, 9, -9, -9), 0, 360 * 16)

        total = sum(d.get("count", 0) for d in self.data)
        if total:
            start = 90 * 16
            for item in self.data:
                count = item.get("count", 0)
                if not count:
                    continue
                span = -int(360 * 16 * count / total)
                pen = QPen(QColor(item["color"]), 18)
                painter.setPen(pen)
                painter.drawArc(rect.adjusted(9, 9, -9, -9), start, span)
                start += span

        painter.setPen(QPen(QColor("#17181D"), 1))
        painter.setFont(QFont("Noto Sans CJK SC", 18, QFont.Weight.Bold))
        painter.drawText(rect, Qt.AlignmentFlag.AlignCenter, str(total))
        painter.setFont(QFont("Noto Sans CJK SC", 9))
        painter.setPen(QPen(QColor("#8A8E9B"), 1))
        painter.drawText(
            QRectF(rect.left(), rect.center().y() + 12, rect.width(), 18),
            Qt.AlignmentFlag.AlignHCenter,
            "次失败归因",
        )


def type_summary(item: dict) -> str:
    meta = TYPES.get(item.get("type", ""), TYPES["person"])
    queue = {"long": "长期队列", "short": "短期队列", "none": "仅备查"}.get(item.get("queue", ""), "")
    parts = [meta["label"], queue]
    if item.get("due_at"):
        parts.append(due_text(item["due_at"]))
    return " · ".join(p for p in parts if p)
