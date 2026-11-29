"""学习中心：记忆理论微课。"""

from __future__ import annotations

from PySide6.QtCore import Qt
from PySide6.QtWidgets import QHBoxLayout, QLabel, QScrollArea, QVBoxLayout, QWidget

from .. import content
from .widgets import (
    Card,
    ClickableCard,
    Pill,
    button,
    label,
    page_header,
)


class CoursesPage(QWidget):
    def __init__(self, service, navigate, parent=None):
        super().__init__(parent)
        self.service = service
        self.navigate = navigate
        self.lesson_id = content.COURSES[0]["id"]

        outer = QVBoxLayout(self)
        outer.setContentsMargins(36, 28, 36, 30)
        outer.setSpacing(16)
        self.header_slot = QWidget()
        self.header_layout = QVBoxLayout(self.header_slot)
        self.header_layout.setContentsMargins(0, 0, 0, 0)
        outer.addWidget(self.header_slot)

        body = QHBoxLayout()
        body.setSpacing(18)
        outer.addLayout(body, 1)

        left = QWidget()
        left.setFixedWidth(310)
        left_lay = QVBoxLayout(left)
        left_lay.setContentsMargins(0, 0, 0, 0)
        left_lay.setSpacing(8)
        self.lesson_box = QVBoxLayout()
        self.lesson_box.setSpacing(8)
        left_lay.addLayout(self.lesson_box)
        left_lay.addStretch(1)
        body.addWidget(left)

        self.detail_scroll = QScrollArea()
        self.detail_scroll.setWidgetResizable(True)
        self.detail_scroll.setHorizontalScrollBarPolicy(Qt.ScrollBarPolicy.ScrollBarAlwaysOff)
        holder = QWidget()
        self.detail = QVBoxLayout(holder)
        self.detail.setContentsMargins(0, 0, 4, 0)
        self.detail.setSpacing(14)
        self.detail.setAlignment(Qt.AlignmentFlag.AlignTop)
        self.detail_scroll.setWidget(holder)
        body.addWidget(self.detail_scroll, 1)

    def on_show(self, lesson_id: str | None = None, **_):
        if lesson_id:
            self.lesson_id = lesson_id
        self._build_header()
        self._build_lessons()
        self._build_detail()
        self.detail_scroll.verticalScrollBar().setValue(0)

    def _clear(self, layout) -> None:
        while layout.count():
            item = layout.takeAt(0)
            if item.widget():
                widget = item.widget()
                widget.setParent(None)
                widget.deleteLater()
            elif item.layout():
                self._clear(item.layout())

    def _build_header(self) -> None:
        self._clear(self.header_layout)
        completed = len(self.service.completed_courses() & {c["id"] for c in content.COURSES})
        subtitle = f"已读 {completed} / {len(content.COURSES)} 节。每节课后都可以直接进入对应练习。"
        self.header_layout.addWidget(page_header("学习中心", subtitle))

    def _build_lessons(self) -> None:
        self._clear(self.lesson_box)
        completed = self.service.completed_courses()
        for course in content.COURSES:
            card = ClickableCard()
            card.setFixedHeight(76)
            card.setProperty("selected", "true" if course["id"] == self.lesson_id else "false")
            lay = QHBoxLayout(card)
            lay.setContentsMargins(14, 12, 14, 12)
            lay.setSpacing(12)
            number = QLabel("✓" if course["id"] in completed else course["no"])
            number.setFixedSize(28, 28)
            number.setAlignment(Qt.AlignmentFlag.AlignCenter)
            if course["id"] in completed:
                number.setStyleSheet(
                    "background:#E8F6EF; color:#2E9E6B; border-radius:8px; font-weight:700; font-size:12px;"
                )
            else:
                number.setStyleSheet(
                    "background:#F3F3FA; color:#5B5BD6; border-radius:8px; font-weight:700; font-size:11px;"
                )
            lay.addWidget(number)
            texts = QVBoxLayout()
            texts.setSpacing(2)
            title = QLabel(course["title"])
            title.setWordWrap(True)
            title.setStyleSheet("font-weight:600; background:transparent; font-size:12px;")
            texts.addWidget(title)
            meta = QLabel(f"{course['tag']} · {course['duration']}")
            meta.setStyleSheet("color:#8A8E9B; font-size:11px; background:transparent;")
            texts.addWidget(meta)
            lay.addLayout(texts, 1)
            card.clicked.connect(lambda _=False, c=course["id"]: self._select(c))
            self.lesson_box.addWidget(card)

    def _select(self, course_id: str) -> None:
        self.lesson_id = course_id
        self._build_lessons()
        self._build_detail()
        self.detail_scroll.verticalScrollBar().setValue(0)

    def _build_detail(self) -> None:
        self._clear(self.detail)
        course = content.COURSE_MAP.get(self.lesson_id) or content.COURSES[0]
        completed = course["id"] in self.service.completed_courses()

        head = Card(padding=26, spacing=10)
        top = QHBoxLayout()
        top.setSpacing(8)
        top.addWidget(Pill(course["tag"], "#5B5BD6", "#EFEFFC"))
        top.addWidget(label(course["duration"], "tiny"))
        if completed:
            top.addWidget(Pill("已读完", "#2E9E6B", "#E8F6EF"))
        top.addStretch(1)
        head.layout.addLayout(top)
        head.layout.addWidget(label(course["title"], "h1"))
        summary = label(course["summary"], "muted", wrap=True)
        head.layout.addWidget(summary)
        self.detail.addWidget(head)

        content_card = Card(padding=28, spacing=16)
        for section in course["sections"]:
            content_card.layout.addWidget(label(section["heading"], "h2"))
            for paragraph in section.get("paragraphs", []):
                body = label(paragraph, "body", wrap=True)
                body.setStyleSheet("line-height: 165%;")
                content_card.layout.addWidget(body)
            for bullet in section.get("bullets", []):
                row = QHBoxLayout()
                row.setSpacing(8)
                dot = QLabel("·")
                dot.setStyleSheet("color:#5B5BD6; font-weight:700;")
                row.addWidget(dot, 0, Qt.AlignmentFlag.AlignTop)
                item = label(bullet, "body", wrap=True)
                row.addWidget(item, 1)
                content_card.layout.addLayout(row)
            content_card.layout.addSpacing(4)
        self.detail.addWidget(content_card)

        practice = Card(padding=22, spacing=10)
        practice.setStyleSheet(
            "QFrame{border:1px solid #E2E1FA; border-radius:14px; background:#F8F8FE;}"
        )
        title = QLabel("把原理用在自己的记忆上")
        title.setStyleSheet("font-size:15px; font-weight:600; background:transparent;")
        practice.layout.addWidget(title)
        desc = QLabel("读完不等于记住。用一条你真实需要记住的信息，立刻做一次提取练习。")
        desc.setWordWrap(True)
        desc.setStyleSheet("color:#6E7280; font-size:12px; background:transparent;")
        practice.layout.addWidget(desc)
        row = QHBoxLayout()
        row.addStretch(1)
        next_course = self._next_course(course["id"])
        if next_course:
            later = button("下一课", "ghost")
            later.clicked.connect(lambda: self._select(next_course["id"]))
            row.addWidget(later)
        start = button(course["practice"]["label"] + "  →", "primary")
        start.clicked.connect(lambda: self._start_practice(course))
        row.addWidget(start)
        practice.layout.addLayout(row)
        self.detail.addWidget(practice)
        self.detail.addStretch(1)

    def _next_course(self, course_id: str) -> dict | None:
        ids = [c["id"] for c in content.COURSES]
        try:
            index = ids.index(course_id)
        except ValueError:
            return None
        if index + 1 < len(content.COURSES):
            return content.COURSES[index + 1]
        return None

    def _start_practice(self, course: dict) -> None:
        self.service.mark_course_done(course["id"])
        practice = course["practice"]
        if practice["mode"] == "wizard":
            self.navigate("wizard")
            return
        self.navigate(
            "training",
            mode=practice["mode"],
            type_filter=practice.get("types") or None,
        )
