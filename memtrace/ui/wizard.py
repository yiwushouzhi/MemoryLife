"""录入向导：分类 → 素材 → 线索构建 → 记忆价值判定。"""

from __future__ import annotations

from PySide6.QtCore import Qt
from PySide6.QtWidgets import (
    QFileDialog,
    QGridLayout,
    QHBoxLayout,
    QLabel,
    QLineEdit,
    QMessageBox,
    QScrollArea,
    QTextEdit,
    QVBoxLayout,
    QWidget,
)

from .. import content
from .widgets import (
    Badge,
    Card,
    ClickableCard,
    ClueEditor,
    PegSelector,
    button,
    divider,
    label,
    page_header,
)

STEP_NAMES = ["选择分类", "录入素材", "构建线索", "价值判定"]


class StepsEditor(QWidget):
    def __init__(self, parent=None):
        super().__init__(parent)
        self.rows: list[dict] = []
        self.box = QVBoxLayout(self)
        self.box.setContentsMargins(0, 0, 0, 0)
        self.box.setSpacing(8)
        add = button("+ 添加步骤", "soft")
        add.clicked.connect(lambda: self.add_row())
        self.add_btn = add
        self.box.addWidget(add)

    def add_row(self, text: str = "", purpose: str = "") -> None:
        row = QWidget()
        lay = QHBoxLayout(row)
        lay.setContentsMargins(0, 0, 0, 0)
        lay.setSpacing(8)
        index = QLabel(f"{len(self.rows) + 1:02d}")
        index.setFixedWidth(24)
        index.setStyleSheet("color:#8A8E9B; font-weight:600;")
        step = QLineEdit(text)
        step.setPlaceholderText("这一步做什么")
        purpose = QLineEdit(purpose)
        purpose.setPlaceholderText("目的 / 易错点（可选）")
        remove = button("×", "ghost")
        remove.setFixedSize(30, 30)
        lay.addWidget(index)
        lay.addWidget(step, 3)
        lay.addWidget(purpose, 2)
        lay.addWidget(remove)
        self.box.addWidget(row)
        data = {"row": row, "text": step, "purpose": purpose}
        self.rows.append(data)
        remove.clicked.connect(lambda: self._remove(data))
        step.textChanged.connect(self._renumber)
        self._renumber()
        if not text:
            step.setFocus()

    def _remove(self, data: dict) -> None:
        if data in self.rows:
            self.rows.remove(data)
        self.box.removeWidget(data["row"])
        data["row"].setParent(None)
        data["row"].deleteLater()
        self._renumber()

    def _renumber(self) -> None:
        for idx, data in enumerate(self.rows, 1):
            label_widget = data["row"].layout().itemAt(0).widget()
            if label_widget:
                label_widget.setText(f"{idx:02d}")

    def steps(self) -> list[dict]:
        result = []
        for data in self.rows:
            text = data["text"].text().strip()
            if not text:
                continue
            result.append({"text": text, "purpose": data["purpose"].text().strip()})
        return result

    def set_steps(self, steps: list[dict]) -> None:
        for data in list(self.rows):
            self.box.removeWidget(data["row"])
            data["row"].setParent(None)
            data["row"].deleteLater()
        self.rows.clear()
        for step in steps:
            self.add_row(step.get("text", ""), step.get("purpose", ""))
        if not steps:
            self.add_row()


class PhotoPicker(QWidget):
    def __init__(self, service, prompt: str = "添加沿途照片（本地存储）", parent=None):
        super().__init__(parent)
        self.service = service
        self.paths: list[str] = []
        self.box = QVBoxLayout(self)
        self.box.setContentsMargins(0, 0, 0, 0)
        self.box.setSpacing(6)
        add = button(prompt, "soft")
        add.clicked.connect(self._pick)
        self.box.addWidget(add)

    def _pick(self) -> None:
        files, _ = QFileDialog.getOpenFileNames(self, "选择沿途照片", "", "图片 (*.png *.jpg *.jpeg *.webp)")
        for path in files:
            stored = self.service.import_photo(path)
            if stored:
                self.paths.append(stored)
                self.box.insertWidget(self.box.count() - 1, self._row(stored))

    def _row(self, path: str) -> QWidget:
        row = QWidget()
        lay = QHBoxLayout(row)
        lay.setContentsMargins(0, 0, 0, 0)
        name = QLabel(path.split("/")[-1])
        name.setStyleSheet("color:#6E7280; font-size:12px;")
        remove = button("移除", "ghost")
        remove.clicked.connect(lambda: self._remove(row, path))
        lay.addWidget(name, 1)
        lay.addWidget(remove)
        return row

    def _remove(self, row: QWidget, path: str) -> None:
        if path in self.paths:
            self.paths.remove(path)
        self.box.removeWidget(row)
        row.setParent(None)
        row.deleteLater()

    def set_paths(self, paths: list[str]) -> None:
        self.paths = list(paths)
        for path in paths:
            self.box.insertWidget(self.box.count() - 1, self._row(path))


class WizardPage(QWidget):
    def __init__(self, service, navigate, parent=None):
        super().__init__(parent)
        self.service = service
        self.navigate = navigate
        self.step = 0
        self.edit_id: int | None = None
        self.state = self._empty_state()
        self.form_widgets: dict[str, QWidget] = {}
        self.steps_editor: StepsEditor | None = None
        self.photo_picker: PhotoPicker | None = None
        self.queue_cards: dict[str, QWidget] = {}
        self.type_cards: dict[str, QWidget] = {}

        outer = QVBoxLayout(self)
        outer.setContentsMargins(36, 26, 36, 22)
        outer.setSpacing(14)

        self.header_slot = QWidget()
        self.header_layout = QVBoxLayout(self.header_slot)
        self.header_layout.setContentsMargins(0, 0, 0, 0)
        self.header_layout.setSpacing(12)
        outer.addWidget(self.header_slot)

        self.steps_row = QWidget()
        self.steps_layout = QHBoxLayout(self.steps_row)
        self.steps_layout.setContentsMargins(0, 2, 0, 2)
        self.steps_layout.setSpacing(8)
        outer.addWidget(self.steps_row)
        self.step_widgets: list[tuple[QLabel, QLabel, QWidget]] = []

        self.scroll = QScrollArea()
        self.scroll.setWidgetResizable(True)
        self.scroll.setHorizontalScrollBarPolicy(Qt.ScrollBarPolicy.ScrollBarAlwaysOff)
        self.canvas = QWidget()
        self.scroll.setWidget(self.canvas)
        self.content = QVBoxLayout(self.canvas)
        self.content.setContentsMargins(0, 6, 4, 4)
        self.content.setSpacing(14)
        self.content.setAlignment(Qt.AlignmentFlag.AlignTop)
        outer.addWidget(self.scroll, 1)

        bottom = QHBoxLayout()
        bottom.setSpacing(12)
        self.back_btn = button("← 上一步", "")
        self.back_btn.clicked.connect(self._back)
        self.cancel_btn = button("取消", "ghost")
        self.cancel_btn.clicked.connect(lambda: self.navigate("dashboard"))
        self.error_label = QLabel("")
        self.error_label.setWordWrap(True)
        self.error_label.setStyleSheet(
            "color:#B3261E; background:#FDECEC; border:1px solid #F5C2BE; "
            "border-radius:6px; padding:5px 10px; font-size:12px; font-weight:600;"
        )
        self.error_label.setVisible(False)
        self.next_btn = button("下一步 →", "primary")
        self.next_btn.setMinimumWidth(130)
        self.next_btn.clicked.connect(self._next)
        bottom.addWidget(self.back_btn)
        bottom.addWidget(self.cancel_btn)
        bottom.addWidget(self.error_label)
        bottom.addStretch(1)
        bottom.addWidget(self.next_btn)
        outer.addLayout(bottom)

    # ------------------------------------------------------------------
    def _empty_state(self) -> dict:
        return {
            "type": None,
            "form": {},
            "steps": [],
            "photos": [],
            "clues": [],
            "group": None,
            "peg": None,
            "queue": "long",
        }

    def on_show(self, item_id: int | None = None, **_):
        self._clear_error()
        self.header_slot.setVisible(True)
        self.cancel_btn.setVisible(True)
        try:
            self.next_btn.clicked.disconnect()
        except (RuntimeError, TypeError):
            pass
        self.next_btn.clicked.connect(self._next)
        if item_id:
            self._load_item(item_id)
            self.step = 2
        else:
            self.edit_id = None
            self.state = self._empty_state()
            self.step = 0
        self._render()
        self.scroll.verticalScrollBar().setValue(0)

    def _load_item(self, item_id: int) -> None:
        item = self.service.get_item(item_id)
        self.edit_id = item_id if item else None
        self.state = self._empty_state()
        if not item:
            self.step = 0
            return
        self.state["type"] = item["type"]
        self.state["form"] = dict(item.get("details") or {})
        self.state["form"]["title"] = item["title"]
        if item["type"] == "person" and not self.state["form"].get("name"):
            self.state["form"]["name"] = item["title"]
        self.state["steps"] = list((item.get("details") or {}).get("steps") or [])
        self.state["photos"] = list((item.get("details") or {}).get("photos") or [])
        self.state["clues"] = list(item.get("clues") or [])
        self.state["group"] = item.get("peg_group_id")
        self.state["peg"] = item.get("peg_id")
        self.state["queue"] = item.get("queue") if item.get("queue") in ("long", "short") else "long"

    # ------------------------------------------------------------------
    def _clear(self, layout) -> None:
        while layout.count():
            item = layout.takeAt(0)
            if item.widget():
                widget = item.widget()
                widget.setParent(None)
                widget.deleteLater()
            elif item.layout():
                self._clear(item.layout())

    def _clear_steps(self) -> None:
        self._clear(self.steps_layout)

    def _show_error(self, message: str) -> None:
        self.error_label.setText(message)
        self.error_label.setVisible(True)
        self.scroll.verticalScrollBar().setValue(0)

    def _clear_error(self) -> None:
        self.error_label.setText("")
        self.error_label.setVisible(False)

    def _build_header(self) -> None:
        self._clear(self.header_layout)
        editing = bool(self.edit_id)
        title = "完善记忆条目" if editing else "新建记忆条目"
        subtitle = (
            "补全提取线索后，这条信息才能进入训练队列。"
            if editing
            else "不是所有信息都值得训练。先判断价值，再为它搭建能在现实中唤醒的线索。"
        )
        right = None
        if not editing:
            tip = QLabel("先回忆，后看答案")
            tip.setStyleSheet("color:#6E7280; font-size:12px;")
            right = tip
        self.header_layout.addWidget(page_header(title, subtitle, right))

    def _build_steps(self) -> None:
        self._clear_steps()
        self.step_widgets = []
        for index, name in enumerate(STEP_NAMES):
            holder = QWidget()
            lay = QHBoxLayout(holder)
            lay.setContentsMargins(0, 0, 0, 0)
            lay.setSpacing(8)
            circle = QLabel(str(index + 1))
            circle.setFixedSize(26, 26)
            circle.setAlignment(Qt.AlignmentFlag.AlignCenter)
            text = QLabel(name)
            text.setStyleSheet("font-size:12px;")
            lay.addWidget(circle)
            lay.addWidget(text)
            self.steps_layout.addWidget(holder)
            self.step_widgets.append((circle, text, holder))
            if index < len(STEP_NAMES) - 1:
                line = QWidget()
                line.setFixedHeight(1)
                line.setMinimumWidth(24)
                line.setStyleSheet("background:#E3E5EA;")
                self.steps_layout.addWidget(line, 1)
        self._paint_steps()

    def _paint_steps(self) -> None:
        for index, (circle, text, _) in enumerate(self.step_widgets):
            if index < self.step:
                circle.setText("✓")
                circle.setStyleSheet(
                    "background:#EFEFFC; color:#5B5BD6; border-radius:13px; font-weight:700;"
                )
                text.setStyleSheet("font-size:12px; color:#5B5BD6; font-weight:600;")
            elif index == self.step:
                circle.setText(str(index + 1))
                circle.setStyleSheet(
                    "background:#5B5BD6; color:#FFFFFF; border-radius:13px; font-weight:700;"
                )
                text.setStyleSheet("font-size:12px; color:#17181D; font-weight:600;")
            else:
                circle.setText(str(index + 1))
                circle.setStyleSheet(
                    "background:#EFF0F4; color:#9A9DAB; border-radius:13px; font-weight:600;"
                )
                text.setStyleSheet("font-size:12px; color:#9A9DAB;")

    # ------------------------------------------------------------------
    def _render(self) -> None:
        self._build_header()
        self._build_steps()
        self.steps_row.setVisible(True)
        self._clear(self.content)
        self.type_cards = {}
        self.form_widgets = {}
        self.steps_editor = None
        self.photo_picker = None
        self.queue_cards = {}
        self.back_btn.setVisible(self.step > 0)
        self.next_btn.setVisible(True)
        self.next_btn.setText("保存并加入队列" if self.step == 3 else "下一步 →")
        self.next_btn.setEnabled(True)
        if self.step == 0:
            self._render_type()
        elif self.step == 1:
            self._render_form()
        elif self.step == 2:
            self._render_clues()
        elif self.step == 3:
            self._render_queue()

    def _render_type(self) -> None:
        self.content.addWidget(label("这条信息属于哪一类？", "h2"))
        self.content.addWidget(
            label("分类决定训练方式：人物、物体与数字走线索闪卡，事件走时间线，流程走推演，路线与物体可绑定场景桩漫游。", "muted", wrap=True)
        )
        grid_widget = QWidget()
        grid = QGridLayout(grid_widget)
        grid.setContentsMargins(0, 6, 0, 0)
        grid.setSpacing(14)
        for index, key in enumerate(content.TYPE_ORDER):
            meta = content.TYPES[key]
            card = ClickableCard()
            card.setMinimumHeight(112)
            layout = QVBoxLayout(card)
            layout.setContentsMargins(18, 18, 18, 18)
            layout.setSpacing(10)
            top = QHBoxLayout()
            top.setSpacing(12)
            top.addWidget(Badge(key, 38, 10))
            texts = QVBoxLayout()
            texts.setSpacing(2)
            texts.addWidget(label(meta["label"], "h3"))
            texts.addWidget(label(meta["sub"], "tiny"))
            top.addLayout(texts, 1)
            layout.addLayout(top)
            layout.addWidget(label(meta["question"], "muted", wrap=True))
            card.clicked.connect(lambda k=key: self._pick_type(k))
            grid.addWidget(card, index // 3, index % 3)
            self.type_cards[key] = card
        self.content.addWidget(grid_widget)
        self._sync_type_cards()

    def _pick_type(self, key: str) -> None:
        if self.state["type"] != key:
            self.state["form"] = {}
            self.state["steps"] = []
            self.state["clues"] = []
            self.state["group"] = None
            self.state["peg"] = None
        self.state["type"] = key
        self._clear_error()
        self._sync_type_cards()

    def _sync_type_cards(self) -> None:
        for key, card in self.type_cards.items():
            card.setProperty("selected", "true" if self.state["type"] == key else "false")
            card.style().unpolish(card)
            card.style().polish(card)
            card.update()

    def _render_form(self) -> None:
        key = self.state["type"]
        meta = content.TYPES[key]
        self.content.addWidget(label(f"录入{meta['label']}素材", "h2"))
        self.content.addWidget(label("素材是答案本身；线索在第 3 步单独构建，不要把它们混在一起。", "muted", wrap=True))

        card = Card(padding=22, spacing=14)
        grid = QGridLayout()
        grid.setHorizontalSpacing(16)
        grid.setVerticalSpacing(14)
        grid.setColumnStretch(0, 1)
        grid.setColumnStretch(1, 1)

        row = 0
        col = 0
        for field in content.FORM_FIELDS[key]:
            field_key, title, placeholder, hint, multiline, required = field
            holder = QWidget()
            vbox = QVBoxLayout(holder)
            vbox.setContentsMargins(0, 0, 0, 0)
            vbox.setSpacing(5)
            heading = QLabel(title + (" *" if required else ""))
            heading.setStyleSheet("font-size:12px; color:#3F4150; font-weight:600;")
            vbox.addWidget(heading)
            if multiline:
                widget = QTextEdit()
                widget.setFixedHeight(76)
                widget.setPlaceholderText(placeholder)
            else:
                widget = QLineEdit()
                widget.setPlaceholderText(placeholder)
                widget.setMinimumHeight(36)
            value = self.state["form"].get(field_key, "")
            if isinstance(widget, QTextEdit):
                widget.setPlainText(str(value))
            else:
                widget.setText(str(value))
            self.form_widgets[field_key] = widget
            vbox.addWidget(widget)
            if hint:
                vbox.addWidget(label(hint, "tiny", wrap=True))

            if multiline:
                if col == 1:
                    row += 1
                    col = 0
                grid.addWidget(holder, row, 0, 1, 2)
                row += 1
            else:
                grid.addWidget(holder, row, col)
                col += 1
                if col == 2:
                    col = 0
                    row += 1

        card.layout.addLayout(grid)

        if key == "process":
            card.layout.addWidget(divider())
            card.layout.addWidget(label("步骤列表 *", "h3"))
            card.layout.addWidget(label("按实际操作顺序录入。目的与易错点会帮助你在训练时理解顺序，而不是死背。", "tiny", wrap=True))
            self.steps_editor = StepsEditor()
            self.steps_editor.set_steps(self.state["steps"] or [{"text": "", "purpose": ""}])
            card.layout.addWidget(self.steps_editor)

        if key in ("person", "space", "object"):
            card.layout.addWidget(divider())
            if key == "person":
                card.layout.addWidget(label("人脸照片（可选）", "h3"))
                card.layout.addWidget(label("照片仅保存在本机，会作为训练时的现实线索使用。", "tiny"))
                self.photo_picker = PhotoPicker(self.service, "＋ 添加人脸照片（本地存储）")
            elif key == "object":
                card.layout.addWidget(label("实物照片（可选）", "h3"))
                card.layout.addWidget(label("照片仅保存在本机，用于建立更真实的物体线索。", "tiny"))
                self.photo_picker = PhotoPicker(self.service, "＋ 添加实物照片（本地存储）")
            else:
                card.layout.addWidget(label("实景照片（可选）", "h3"))
                card.layout.addWidget(label("照片仅保存在本机，用于建立更真实的空间线索。", "tiny"))
                self.photo_picker = PhotoPicker(self.service)
            self.photo_picker.set_paths(self.state["photos"])
            card.layout.addWidget(self.photo_picker)

        self.content.addWidget(card)

    def _render_clues(self) -> None:
        key = self.state["type"]
        meta = content.TYPES[key]
        head = Card(padding=18, spacing=6)
        row = QHBoxLayout()
        row.setSpacing(12)
        row.addWidget(Badge(key, 36, 10))
        col = QVBoxLayout()
        col.setSpacing(2)
        col.addWidget(label(meta["label"] + " · 线索构建", "h2"))
        col.addWidget(label("问自己：在现实里，我会先看到、听到或想到什么，才可能想起它？", "muted", wrap=True))
        row.addLayout(col, 1)
        head.layout.addLayout(row)
        self.content.addWidget(head)

        cols = QHBoxLayout()
        cols.setSpacing(16)

        left = Card(padding=20, spacing=12)
        left.layout.addWidget(label("提取线索", "h3"))
        left.layout.addWidget(label("线索是入口，不是答案；不要直接写答案本身。仅备查可以跳过，训练条目至少要有 1 条。", "tiny", wrap=True))
        suggestions = list(meta["clues"])
        self.clue_editor = ClueEditor(suggestions)
        self.clue_editor.set_clues(self.state["clues"] or [""])
        left.layout.addWidget(self.clue_editor)
        cols.addWidget(left, 3)

        right = Card(padding=20, spacing=12)
        right.layout.addWidget(label("绑定地点桩", "h3"))
        right.layout.addWidget(
            label(
                "流程建议绑定序列桩，人物与事件建议绑定真实场景桩。同一根桩不要堆太多无关信息。",
                "tiny",
                wrap=True,
            )
        )
        self.peg_selector = PegSelector(
            self.service, kind="sequence" if key == "process" else "scene"
        )
        self.peg_selector.set_values(self.state["group"], self.state["peg"])
        right.layout.addWidget(self.peg_selector)
        right.layout.addWidget(divider())
        right.layout.addWidget(label("好线索的三个标准", "h3"))
        for text in ["独有：不会和别的条目混淆", "多路：至少两条不同角度", "真实：在现实场景中确实会出现"]:
            right.layout.addWidget(label(f"· {text}", "muted", wrap=True))
        cols.addWidget(right, 2)

        wrap = QWidget()
        wrap.setLayout(cols)
        self.content.addWidget(wrap)

    def _render_queue(self) -> None:
        self.content.addWidget(label("这条信息值得投入多少记忆成本？", "h2"))
        self.content.addWidget(
            label("训练队列要克制。把所有琐事都塞进来，复习任务会无限膨胀，最后只能放弃。", "muted", wrap=True)
        )

        for option in content.QUEUE_OPTIONS:
            card = ClickableCard()
            layout = QVBoxLayout(card)
            layout.setContentsMargins(18, 16, 18, 16)
            layout.setSpacing(6)
            top = QHBoxLayout()
            top.setSpacing(12)
            mark = QLabel("")
            mark.setFixedSize(18, 18)
            mark.setStyleSheet("border:1px solid #D5D8DF; border-radius:9px; background:#FFFFFF;")
            top.addWidget(mark)
            top.addWidget(label(option["title"], "h3"))
            top.addStretch(1)
            tag = QLabel(option["tag"])
            tag.setStyleSheet("color:#8A8E9B; font-size:11px;")
            top.addWidget(tag)
            layout.addLayout(top)
            layout.addWidget(label(option["desc"], "muted", wrap=True))
            card.clicked.connect(lambda k=option["key"]: self._pick_queue(k))
            self.queue_cards[option["key"]] = card
            self.content.addWidget(card)

        summary = Card(padding=20, spacing=8)
        summary.layout.addWidget(label("保存前确认", "h3"))
        summary.layout.addWidget(label(self._summary_line("标题"), "body"))
        summary.layout.addWidget(label(self._summary_line("分类"), "body"))
        count = len(self.state["clues"])
        summary.layout.addWidget(label(f"提取线索：{count} 条", "body"))
        group_id = self.state["group"]
        group_text = self.service.get_group(group_id).get("name", "未绑定") if group_id else "未绑定"
        summary.layout.addWidget(label(f"地点桩：{group_text}", "body"))
        self.content.addWidget(summary)
        self._sync_queue_cards()

    def _pick_queue(self, key: str) -> None:
        self.state["queue"] = key
        self._sync_queue_cards()

    def _sync_queue_cards(self) -> None:
        for key, card in self.queue_cards.items():
            selected = self.state["queue"] == key
            card.setProperty("selected", "true" if selected else "false")
            card.style().unpolish(card)
            card.style().polish(card)
            card.update()
            mark = card.layout().itemAt(0).layout().itemAt(0).widget()
            if mark:
                if selected:
                    mark.setStyleSheet("border:5px solid #5B5BD6; border-radius:9px; background:#FFFFFF;")
                else:
                    mark.setStyleSheet("border:1px solid #D5D8DF; border-radius:9px; background:#FFFFFF;")

    # ------------------------------------------------------------------
    def _capture(self) -> None:
        key = self.state["type"]
        if not key:
            return
        if self.step == 1:
            form = {}
            for field_key, widget in self.form_widgets.items():
                if isinstance(widget, QTextEdit):
                    form[field_key] = widget.toPlainText().strip()
                elif isinstance(widget, QLineEdit):
                    form[field_key] = widget.text().strip()
            self.state["form"] = form
            if self.steps_editor is not None:
                self.state["steps"] = self.steps_editor.steps()
            if self.photo_picker is not None:
                self.state["photos"] = list(self.photo_picker.paths)
        elif self.step == 2:
            self.state["clues"] = self.clue_editor.clues()
            group, peg = self.peg_selector.values()
            self.state["group"] = group
            self.state["peg"] = peg

    def _validate(self) -> str:
        if self.step == 0:
            if not self.state["type"]:
                return "请先选择记忆分类"
            return ""
        if self.step == 1:
            key = self.state["type"]
            form = self.state["form"]
            if key == "person" and not form.get("name"):
                return "请填写姓名"
            if key != "person" and not form.get("title"):
                return "请填写标题"
            if key == "number" and not form.get("value"):
                return "请填写数字内容"
            if key == "process" and not self.state["steps"]:
                return "请至少录入一个步骤"
            return ""
        if self.step == 2:
            # 线索可在保存时再校验：仅备查允许跳过
            return ""
        return ""

    def _next(self) -> None:
        if self.step == 3:
            self._save()
            return
        self._capture()
        message = self._validate()
        if message:
            self._show_error(message)
            return
        self._clear_error()
        self.step += 1
        self._render()
        self.scroll.verticalScrollBar().setValue(0)

    def _back(self) -> None:
        self._capture()
        self._clear_error()
        self.step = max(0, self.step - 1)
        self._render()

    def _summary_line(self, kind: str) -> str:
        key = self.state["type"]
        if not key:
            return ""
        meta = content.TYPES[key]
        form = self.state["form"]
        if kind == "标题":
            return f"标题：{form.get('title') or form.get('name') or '未填写'}"
        return f"分类：{meta['label']}"

    def _build_summary_text(self) -> str:
        key = self.state["type"]
        form = self.state["form"]
        if key == "person":
            parts = [form.get("features", ""), form.get("job", ""), form.get("preference", "")]
            return " · ".join(p for p in parts if p)[:120] or form.get("name", "")
        if key == "event":
            return (form.get("points") or form.get("title") or "")[:160]
        if key == "number":
            return f"{form.get('value', '')} · {form.get('subject', '')}".strip(" ·")
        if key == "process":
            return " → ".join(s["text"] for s in self.state["steps"])[:160]
        if key == "space":
            return (form.get("landmarks") or "")[:160]
        if key == "object":
            parts = [form.get("appearance", ""), form.get("place", ""), form.get("model", "")]
            return " · ".join(p for p in parts if p)[:120] or form.get("title", "")
        return ""

    def _goto_step_with_error(self, step: int, message: str) -> None:
        self.step = step
        self._render()
        self._show_error(message)

    def _save(self) -> None:
        key = self.state["type"]
        form = self.state["form"]
        if not key:
            self._goto_step_with_error(0, "请先选择记忆分类")
            return
        if key == "person":
            title = form.get("name", "")
        else:
            title = form.get("title", "")
        if not title:
            self._goto_step_with_error(1, "标题不能为空，请回到「录入素材」补全后再保存")
            return
        details = dict(form)
        if key == "process":
            details["steps"] = self.state["steps"]
        if key in ("person", "space", "object"):
            details["photos"] = self.state["photos"]
        summary = self._build_summary_text()
        clues = self.state["clues"]
        group, peg = self.state["group"], self.state["peg"]
        queue = self.state["queue"]
        if queue != "none" and not clues:
            self._goto_step_with_error(
                2,
                "还差提取线索：训练条目至少需要 1 条线索，才能进入复习队列。"
                "请补一条「现实中会先出现、并指向这条信息的东西」，或改选「仅存档备查」。",
            )
            return

        try:
            if self.edit_id:
                self.service.update_item(
                    self.edit_id,
                    type=key,
                    title=title,
                    summary=summary,
                    details=details,
                    clues=clues,
                    question=content.TYPES[key]["question"],
                )
                self.service.convert_to_training(self.edit_id, clues, group, peg, queue)
                item_id = self.edit_id
            else:
                item_id = self.service.create_item(
                    type=key,
                    title=title,
                    summary=summary,
                    details=details,
                    clues=clues,
                    question=content.TYPES[key]["question"],
                    peg_group_id=group,
                    peg_id=peg,
                    queue=queue,
                )
        except Exception as exc:  # 不让异常被 Qt 吞掉，避免“点击无反应”
            QMessageBox.critical(
                self, "保存失败", f"保存时出错，条目未写入：\n{exc}"
            )
            return
        self.edit_id = None
        self._render_success(item_id, queue)

    def _render_success(self, item_id: int, queue: str) -> None:
        self._clear(self.content)
        self._clear_steps()
        self.steps_row.setVisible(False)
        self._clear(self.header_layout)
        self._clear_error()
        self.scroll.verticalScrollBar().setValue(0)
        self.back_btn.setVisible(False)
        self.cancel_btn.setVisible(False)
        self.next_btn.setVisible(False)

        item = self.service.get_item(item_id)
        icon = QLabel("✓")
        icon.setFixedSize(64, 64)
        icon.setAlignment(Qt.AlignmentFlag.AlignCenter)
        icon.setStyleSheet(
            "background:#E8F6EF; color:#2E9E6B; border-radius:32px; font-size:30px; font-weight:700;"
        )
        holder = QWidget()
        lay = QVBoxLayout(holder)
        lay.setContentsMargins(0, 50, 0, 0)
        lay.setSpacing(10)
        lay.setAlignment(Qt.AlignmentFlag.AlignHCenter)
        lay.addWidget(icon, 0, Qt.AlignmentFlag.AlignHCenter)
        queue_text = {
            "long": "已加入长期知识库队列",
            "short": "已加入短期情景队列，完成设定轮次后自动归档",
            "none": "已存入素材备查库，不进入训练队列",
        }[queue]
        title = label("保存成功", "h1")
        title.setAlignment(Qt.AlignmentFlag.AlignCenter)
        lay.addWidget(title)
        sub = label(queue_text, "muted")
        sub.setAlignment(Qt.AlignmentFlag.AlignCenter)
        lay.addWidget(sub)
        self.content.addWidget(holder)

        card = Card(padding=20, spacing=8)
        row = QHBoxLayout()
        row.setSpacing(12)
        row.addWidget(Badge(item.get("type", queue), 40, 10))
        texts = QVBoxLayout()
        texts.setSpacing(2)
        texts.addWidget(label(item.get("title", ""), "h3"))
        texts.addWidget(label(f"提取线索 {len(item.get('clues') or [])} 条 · {item.get('summary', '')[:60]}", "tiny", wrap=True))
        row.addLayout(texts, 1)
        card.layout.addLayout(row)
        self.content.addWidget(card)

        bottom = QHBoxLayout()
        bottom.addStretch(1)
        again = button("再录一条", "")
        again.clicked.connect(lambda: self.on_show())
        home = button("返回首页", "primary")
        home.clicked.connect(lambda: self.navigate("dashboard"))
        bottom.addWidget(again)
        bottom.addWidget(home)
        wrap = QWidget()
        wrap.setLayout(bottom)
        self.content.addWidget(wrap)
