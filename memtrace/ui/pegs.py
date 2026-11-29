"""地点桩管理：场景桩 / 序列桩、桩点排序与绑定查看。"""

from __future__ import annotations

from PySide6.QtCore import Qt
from PySide6.QtWidgets import (
    QButtonGroup,
    QFrame,
    QHBoxLayout,
    QLabel,
    QMessageBox,
    QScrollArea,
    QVBoxLayout,
    QWidget,
)

from .dialogs import GroupDialog, ItemDetailDialog, PegDialog
from .widgets import (
    Card,
    ClickableCard,
    EmptyState,
    Pill,
    button,
    label,
    page_header,
    set_class,
)


class PegsPage(QWidget):
    def __init__(self, service, navigate, parent=None):
        super().__init__(parent)
        self.service = service
        self.navigate = navigate
        self.kind = "scene"
        self.selected_group: int | None = None

        outer = QVBoxLayout(self)
        outer.setContentsMargins(36, 28, 36, 30)
        outer.setSpacing(16)

        add_group = button("＋ 新建桩组", "primary")
        add_group.clicked.connect(self._new_group)
        outer.addWidget(
            page_header("地点桩库", "把信息放回真实空间。场景桩放人物与事件，序列桩专门固定流程顺序。", add_group)
        )

        content = QHBoxLayout()
        content.setSpacing(18)
        outer.addLayout(content, 1)
        content.addWidget(self._build_left(), 0)
        content.addWidget(self._build_right(), 1)

    def _build_left(self) -> QWidget:
        panel = QFrame()
        set_class(panel, "card")
        panel.setFixedWidth(304)
        lay = QVBoxLayout(panel)
        lay.setContentsMargins(14, 14, 14, 14)
        lay.setSpacing(10)

        tabs = QFrame()
        set_class(tabs, "soft")
        tabs.setFixedHeight(38)
        tab_lay = QHBoxLayout(tabs)
        tab_lay.setContentsMargins(3, 3, 3, 3)
        tab_lay.setSpacing(3)
        self.tab_group = QButtonGroup(self)
        self.tab_group.setExclusive(True)
        self.scene_tab = button("场景桩", "segment")
        self.seq_tab = button("序列桩", "segment")
        for idx, btn in enumerate([self.scene_tab, self.seq_tab]):
            btn.setCheckable(True)
            btn.setChecked(idx == 0)
            self.tab_group.addButton(btn, idx)
            tab_lay.addWidget(btn)
        self.scene_tab.clicked.connect(lambda: self._set_kind("scene"))
        self.seq_tab.clicked.connect(lambda: self._set_kind("sequence"))
        lay.addWidget(tabs)

        self.group_scroll = QScrollArea()
        self.group_scroll.setWidgetResizable(True)
        self.group_scroll.setHorizontalScrollBarPolicy(Qt.ScrollBarPolicy.ScrollBarAlwaysOff)
        holder = QWidget()
        self.group_body = QVBoxLayout(holder)
        self.group_body.setContentsMargins(0, 0, 2, 0)
        self.group_body.setSpacing(6)
        self.group_body.setAlignment(Qt.AlignmentFlag.AlignTop)
        self.group_scroll.setWidget(holder)
        lay.addWidget(self.group_scroll, 1)

        tip = label("同一根桩建议不超过 12 条无关信息。", "tiny", wrap=True)
        lay.addWidget(tip)
        return panel

    def _build_right(self) -> QWidget:
        self.detail_scroll = QScrollArea()
        self.detail_scroll.setWidgetResizable(True)
        self.detail_scroll.setHorizontalScrollBarPolicy(Qt.ScrollBarPolicy.ScrollBarAlwaysOff)
        holder = QWidget()
        self.detail = QVBoxLayout(holder)
        self.detail.setContentsMargins(0, 0, 4, 0)
        self.detail.setSpacing(14)
        self.detail.setAlignment(Qt.AlignmentFlag.AlignTop)
        self.detail_scroll.setWidget(holder)
        return self.detail_scroll

    # ------------------------------------------------------------------
    def on_show(self, group_id: int | None = None, **_):
        if group_id:
            group = self.service.get_group(group_id)
            if group:
                self.kind = group["kind"]
                self.selected_group = group_id
        self.scene_tab.setChecked(self.kind == "scene")
        self.seq_tab.setChecked(self.kind == "sequence")
        self._refresh_groups()
        self._refresh_detail()

    def _set_kind(self, kind: str) -> None:
        if self.kind == kind:
            return
        self.kind = kind
        self.selected_group = None
        self._refresh_groups()
        self._refresh_detail()

    def _clear(self, layout) -> None:
        while layout.count():
            item = layout.takeAt(0)
            if item.widget():
                widget = item.widget()
                widget.setParent(None)
                widget.deleteLater()
            elif item.layout():
                self._clear(item.layout())

    def _refresh_groups(self) -> None:
        self._clear(self.group_body)
        groups = self.service.list_groups(self.kind)
        if not groups:
            empty = QLabel("这一组还没有桩组")
            empty.setStyleSheet("color:#8A8E9B; font-size:12px; padding:12px;")
            empty.setAlignment(Qt.AlignmentFlag.AlignCenter)
            empty.setWordWrap(True)
            self.group_body.addWidget(empty)
            self.selected_group = None
            return
        valid = {g["id"] for g in groups}
        if self.selected_group not in valid:
            self.selected_group = groups[0]["id"]
        for group in groups:
            card = ClickableCard()
            card.setFixedHeight(72)
            card.setProperty("selected", "true" if group["id"] == self.selected_group else "false")
            lay = QVBoxLayout(card)
            lay.setContentsMargins(14, 11, 14, 11)
            lay.setSpacing(3)
            name = label(group["name"], "body")
            name.setStyleSheet("font-weight:600; background:transparent;")
            lay.addWidget(name)
            meta = QLabel(f"{group['peg_count']} 根桩 · {group['bound_count']} 条绑定")
            meta.setStyleSheet("color:#8A8E9B; font-size:11px; background:transparent;")
            lay.addWidget(meta)
            card.clicked.connect(lambda g=group["id"]: self._select_group(g))
            self.group_body.addWidget(card)

    def _select_group(self, group_id: int) -> None:
        self.selected_group = group_id
        self._refresh_groups()
        self._refresh_detail()

    def _refresh_detail(self) -> None:
        self._clear(self.detail)
        group = self.service.get_group(self.selected_group) if self.selected_group else {}
        if not group:
            empty = EmptyState(
                "选择或新建一个桩组",
                "场景桩用于真实空间，序列桩用于流程步骤。一个桩组就是一条固定的心理路线。",
                "新建桩组",
            )
            if empty.action:
                empty.action.clicked.connect(self._new_group)
            self.detail.addWidget(empty)
            return

        head = Card(padding=22, spacing=12)
        top = QHBoxLayout()
        top.setSpacing(12)
        titles = QVBoxLayout()
        titles.setSpacing(4)
        title_row = QHBoxLayout()
        title_row.setSpacing(10)
        title_row.addWidget(label(group["name"], "h2"))
        title_row.addWidget(
            Pill("场景桩" if group["kind"] == "scene" else "序列桩", "#5B5BD6", "#EFEFFC")
        )
        title_row.addStretch(1)
        titles.addLayout(title_row)
        if group.get("description"):
            titles.addWidget(label(group["description"], "muted", wrap=True))
        top.addLayout(titles, 1)
        roam = button("漫游预览  →", "soft")
        roam.clicked.connect(lambda: self.navigate("training", mode="roam", group_id=group["id"]))
        top.addWidget(roam)
        head.layout.addLayout(top)

        actions = QHBoxLayout()
        actions.setSpacing(8)
        add_peg = button("＋ 添加桩点", "primary")
        add_peg.clicked.connect(self._new_peg)
        edit_group = button("编辑桩组", "")
        edit_group.clicked.connect(self._edit_group)
        delete_group = button("删除桩组", "danger")
        delete_group.clicked.connect(self._delete_group)
        actions.addWidget(add_peg)
        actions.addWidget(edit_group)
        actions.addStretch(1)
        actions.addWidget(delete_group)
        head.layout.addLayout(actions)
        self.detail.addWidget(head)

        conflicts = self.service.group_conflicts(group["id"])
        if conflicts:
            names = "、".join(p["label"] for p in conflicts[:3])
            warn = Card(padding=16, spacing=4)
            warn.setStyleSheet(
                "QFrame{border:1px solid #F0DFB8; border-radius:12px; background:#FCF7EA;}"
            )
            text = QLabel(f"桩冲突预警：{names} 绑定的信息过多。建议拆分桩组，避免线索互相污染。")
            text.setWordWrap(True)
            text.setStyleSheet("color:#8A6414; font-size:12px; background:transparent;")
            warn.layout.addWidget(text)
            self.detail.addWidget(warn)

        pegs = self.service.list_pegs(group["id"])
        if not pegs:
            empty = EmptyState("桩组还没有桩点", "按你实际经过的顺序添加桩点，顺序一旦确定尽量不要频繁调整。", "添加桩点")
            if empty.action:
                empty.action.clicked.connect(self._new_peg)
            self.detail.addWidget(empty)
        else:
            for idx, peg in enumerate(pegs):
                self.detail.addWidget(self._peg_card(peg, idx, len(pegs)))
        self.detail.addStretch(1)

    def _peg_card(self, peg: dict, index: int, total: int) -> QWidget:
        card = Card(padding=16, spacing=8)
        top = QHBoxLayout()
        top.setSpacing(12)
        number = QLabel(f"{index + 1:02d}")
        number.setFixedSize(30, 30)
        number.setAlignment(Qt.AlignmentFlag.AlignCenter)
        number.setStyleSheet(
            "background:#F3F3FA; color:#5B5BD6; border-radius:8px; font-weight:700; font-size:12px;"
        )
        top.addWidget(number)
        info = QVBoxLayout()
        info.setSpacing(2)
        info.addWidget(label(peg["label"], "body"))
        if peg.get("description"):
            info.addWidget(label(peg["description"], "tiny", wrap=True))
        top.addLayout(info, 1)

        up = button("↑", "ghost")
        up.setFixedSize(28, 28)
        up.setEnabled(index > 0)
        up.clicked.connect(lambda: self._move(peg, -1))
        down = button("↓", "ghost")
        down.setFixedSize(28, 28)
        down.setEnabled(index < total - 1)
        down.clicked.connect(lambda: self._move(peg, 1))
        edit = button("编辑", "ghost")
        edit.clicked.connect(lambda: self._edit_peg(peg))
        delete = button("删除", "ghost")
        delete.clicked.connect(lambda: self._delete_peg(peg))
        for widget in (up, down, edit, delete):
            top.addWidget(widget)
        card.layout.addLayout(top)

        bound = self.service.pegs_bound_items(peg["id"])
        row = QHBoxLayout()
        row.setSpacing(6)
        if bound:
            row.addWidget(label("绑定：", "tiny"))
            for item in bound[:3]:
                pill = button(item["title"], "chip")
                pill.setToolTip("查看条目")
                pill.clicked.connect(lambda _=False, i=item["id"]: self._open_item(i))
                row.addWidget(pill)
            if len(bound) > 3:
                row.addWidget(label(f"+{len(bound) - 3} 条", "tiny"))
        else:
            row.addWidget(label("尚未绑定记忆条目", "tiny"))
        row.addStretch(1)
        card.layout.addLayout(row)
        return card

    def _open_item(self, item_id: int) -> None:
        dialog = ItemDetailDialog(self.service, item_id, self, on_convert=lambda i: self.navigate("wizard", item_id=i))
        dialog.exec()

    # ------------------------------------------------------------------
    def _new_group(self) -> None:
        dialog = GroupDialog(self)
        if dialog.exec() == dialog.DialogCode.Accepted:
            name, kind, desc = dialog.values()
            group_id = self.service.create_group(name, kind, desc)
            self.kind = kind
            self.scene_tab.setChecked(kind == "scene")
            self.seq_tab.setChecked(kind == "sequence")
            self.selected_group = group_id
            self._refresh_groups()
            self._refresh_detail()

    def _edit_group(self) -> None:
        group = self.service.get_group(self.selected_group) if self.selected_group else {}
        if not group:
            return
        dialog = GroupDialog(self, group)
        if dialog.exec() == dialog.DialogCode.Accepted:
            name, kind, desc = dialog.values()
            self.service.db.execute(
                "UPDATE peg_groups SET name = ?, kind = ?, description = ? WHERE id = ?",
                (name, kind, desc, group["id"]),
            )
            self.kind = kind
            self.scene_tab.setChecked(kind == "scene")
            self.seq_tab.setChecked(kind == "sequence")
            self._refresh_groups()
            self._refresh_detail()

    def _delete_group(self) -> None:
        group = self.service.get_group(self.selected_group) if self.selected_group else {}
        if not group:
            return
        count = len(self.service.bound_items(group["id"]))
        message = f"删除桩组「{group['name']}」？"
        if count:
            message += f"\n其中 {count} 条记忆的桩点绑定会被解除，但条目本身不会删除。"
        if QMessageBox.question(self, "删除桩组", message) == QMessageBox.StandardButton.Yes:
            self.service.delete_group(group["id"])
            self.selected_group = None
            self._refresh_groups()
            self._refresh_detail()

    def _new_peg(self) -> None:
        if not self.selected_group:
            return
        dialog = PegDialog(self)
        if dialog.exec() == dialog.DialogCode.Accepted:
            name, desc, photo = dialog.values()
            stored = self.service.import_photo(photo) if photo else ""
            self.service.add_peg(self.selected_group, name, desc, stored)
            self._refresh_groups()
            self._refresh_detail()

    def _edit_peg(self, peg: dict) -> None:
        dialog = PegDialog(self, peg)
        if dialog.exec() == dialog.DialogCode.Accepted:
            name, desc, photo = dialog.values()
            if photo and photo != peg.get("photo_path"):
                photo = self.service.import_photo(photo)
            elif photo == peg.get("photo_path"):
                photo = None
            self.service.update_peg(peg["id"], name, desc, photo)
            self._refresh_detail()

    def _delete_peg(self, peg: dict) -> None:
        bound = self.service.pegs_bound_items(peg["id"])
        message = f"删除桩点「{peg['label']}」？"
        if bound:
            message += f"\n{len(bound)} 条记忆的桩点绑定会被解除。"
        if QMessageBox.question(self, "删除桩点", message) == QMessageBox.StandardButton.Yes:
            self.service.delete_peg(peg["id"])
            self._refresh_groups()
            self._refresh_detail()

    def _move(self, peg: dict, direction: int) -> None:
        bound = len(self.service.bound_items(peg["group_id"]))
        if bound:
            answer = QMessageBox.question(
                self,
                "调整桩点顺序",
                "这组桩上已有绑定的记忆。调整顺序可能让原有线索失效，建议调整后重新编码。\n仍要继续吗？",
            )
            if answer != QMessageBox.StandardButton.Yes:
                return
        self.service.move_peg(peg["id"], direction)
        self._refresh_detail()
