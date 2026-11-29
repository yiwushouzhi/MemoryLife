"""素材库：训练中 / 仅备查 / 已归档。"""

from __future__ import annotations

from PySide6.QtWidgets import QButtonGroup, QFrame, QHBoxLayout, QLineEdit, QVBoxLayout, QWidget

from .. import content
from ..utils import due_text, human_time
from .dialogs import ItemDetailDialog
from .widgets import (
    Badge,
    ClickableCard,
    EmptyState,
    Pill,
    ScrollPage,
    button,
    label,
    page_header,
    set_class,
)

TABS = [
    ("all", "全部条目"),
    ("training", "训练中"),
    ("reference", "仅存档备查"),
    ("archived", "已归档淘汰"),
]

STATUS_PILLS = {
    "training": ("训练中", "#2E9E6B", "#E8F6EF"),
    "reference": ("仅备查", "#6E7280", "#F1F2F5"),
    "archived": ("已归档", "#C08018", "#FCF2DE"),
}


class LibraryPage(ScrollPage):
    def __init__(self, service, navigate, parent=None):
        super().__init__(parent)
        self.service = service
        self.navigate = navigate
        self.status = "all"
        self.search_text = ""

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
        body = self.body
        new_btn = button("＋ 新建记忆条目", "primary")
        new_btn.clicked.connect(lambda: self.navigate("wizard"))
        body.addWidget(
            page_header("素材库", "训练条目与备查资料分开管理。备查条目不会占用复习队列。", new_btn)
        )

        toolbar = QWidget()
        row = QHBoxLayout(toolbar)
        row.setContentsMargins(0, 0, 0, 0)
        row.setSpacing(12)

        tabs = QFrame()
        set_class(tabs, "soft")
        tabs.setFixedHeight(38)
        tab_lay = QHBoxLayout(tabs)
        tab_lay.setContentsMargins(3, 3, 3, 3)
        tab_lay.setSpacing(3)
        self.tab_group = QButtonGroup(self)
        self.tab_group.setExclusive(True)
        for index, (key, text) in enumerate(TABS):
            tab = button(text, "segment")
            tab.setCheckable(True)
            tab.setChecked(key == self.status)
            tab.clicked.connect(lambda _=False, k=key: self._set_status(k))
            self.tab_group.addButton(tab, index)
            tab_lay.addWidget(tab)
        row.addWidget(tabs)

        row.addStretch(1)
        self.search = QLineEdit()
        self.search.setPlaceholderText("搜索标题或内容")
        self.search.setFixedWidth(220)
        self.search.setMinimumHeight(36)
        self.search.setText(self.search_text)
        self.search.textChanged.connect(self._on_search)
        row.addWidget(self.search)
        body.addWidget(toolbar)

        self.list_box = QVBoxLayout()
        self.list_box.setSpacing(8)
        body.addLayout(self.list_box)
        self._refresh_list()

    def _set_status(self, key: str) -> None:
        self.status = key
        self._refresh_list()

    def _on_search(self, text: str) -> None:
        self.search_text = text
        self._refresh_list()

    def _refresh_list(self) -> None:
        while self.list_box.count():
            item = self.list_box.takeAt(0)
            if item.widget():
                widget = item.widget()
                widget.setParent(None)
                widget.deleteLater()
        items = self.service.list_items(self.status, self.search_text)
        if not items:
            empty = EmptyState(
                "这里还没有条目",
                "新建一条记忆，或换一个分类看看。训练条目必须先构建提取线索。",
                "新建记忆条目",
            )
            if empty.action:
                empty.action.clicked.connect(lambda: self.navigate("wizard"))
            self.list_box.addWidget(empty)
            return
        for item in items:
            self.list_box.addWidget(self._item_card(item))

    def _item_card(self, item: dict) -> QWidget:
        card = ClickableCard()
        lay = QHBoxLayout(card)
        lay.setContentsMargins(16, 14, 16, 14)
        lay.setSpacing(14)
        lay.addWidget(Badge(item["type"], 38, 10))
        texts = QVBoxLayout()
        texts.setSpacing(3)
        title = label(item["title"], "body")
        title.setStyleSheet("font-weight:600; background:transparent;")
        texts.addWidget(title)
        meta = content.TYPES.get(item["type"], {}).get("label", "")
        if item.get("summary"):
            meta += " · " + item["summary"][:52]
        texts.addWidget(label(meta, "tiny"))
        lay.addLayout(texts, 1)

        status_text, color, bg = STATUS_PILLS.get(item["status"], ("", "", ""))
        lay.addWidget(Pill(status_text, color, bg))
        if item["status"] == "training":
            queue_text = "长期" if item["queue"] == "long" else "短期"
            lay.addWidget(Pill(f"{queue_text}队列", "#5B5BD6", "#EFEFFC"))
            lay.addWidget(label(due_text(item.get("due_at")), "tiny"))
        lay.addWidget(label(human_time(item.get("updated_at")), "tiny"))
        card.clicked.connect(lambda i=item["id"]: self._open_item(i))
        return card

    def _open_item(self, item_id: int) -> None:
        dialog = ItemDetailDialog(
            self.service,
            item_id,
            self,
            on_convert=lambda i: self.navigate("wizard", item_id=i),
        )
        dialog.exec()
        self._refresh_list()
