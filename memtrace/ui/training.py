"""训练中心：模式选择、统一训练容器、复盘重编码、训练小结。"""

from __future__ import annotations

import time
from pathlib import Path

from PySide6.QtCore import QTimer, Qt
from PySide6.QtGui import QKeySequence, QPixmap, QShortcut
from PySide6.QtWidgets import (
    QButtonGroup,
    QDialog,
    QGridLayout,
    QHBoxLayout,
    QLabel,
    QProgressBar,
    QScrollArea,
    QSizePolicy,
    QStackedWidget,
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
    EmptyState,
    ModeCard,
    PegSelector,
    Pill,
    RatingPill,
    ScrollPage,
    button,
    divider,
    label,
    page_header,
)

ERROR_DEFAULT = {
    "process": "order_confusion",
    "roam": "scene_mismatch",
    "timeline": "scene_mismatch",
    "flash": "clue_missing",
    "mixed": "clue_missing",
}


class RoamGroupDialog(QDialog):
    def __init__(self, service, parent=None):
        super().__init__(parent)
        self.service = service
        self.selected: int | None = None
        self.setWindowTitle("选择桩组")
        self.setFixedSize(520, 480)
        lay = QVBoxLayout(self)
        lay.setContentsMargins(24, 22, 24, 20)
        lay.setSpacing(12)
        lay.addWidget(label("选择要漫游的桩组", "h2"))
        lay.addWidget(label("按桩点顺序依次回忆绑定信息，先回忆再看答案。", "muted", wrap=True))

        scroll = QScrollArea()
        scroll.setWidgetResizable(True)
        scroll.setHorizontalScrollBarPolicy(Qt.ScrollBarPolicy.ScrollBarAlwaysOff)
        holder = QWidget()
        box = QVBoxLayout(holder)
        box.setContentsMargins(0, 0, 4, 0)
        box.setSpacing(8)
        groups = [g for g in service.all_group_options() if service.bound_items(g["id"])]
        if groups:
            self.selected = groups[0]["id"]
        self.cards: dict[int, ClickableCard] = {}
        for group in groups:
            count = len(service.bound_items(group["id"]))
            card = ClickableCard()
            card.setFixedHeight(66)
            card_lay = QVBoxLayout(card)
            card_lay.setContentsMargins(14, 11, 14, 11)
            card_lay.setSpacing(2)
            title = label(group["name"], "body")
            title.setStyleSheet("font-weight:600; background:transparent;")
            card_lay.addWidget(title)
            kind = "场景桩" if group["kind"] == "scene" else "序列桩"
            card_lay.addWidget(label(f"{kind} · {group['peg_count']} 根桩 · {count} 条绑定", "tiny"))
            card.clicked.connect(lambda g=group["id"]: self._select(g))
            self.cards[group["id"]] = card
            box.addWidget(card)
        if not groups:
            box.addWidget(label("还没有绑定记忆的桩组。", "muted"))
        box.addStretch(1)
        scroll.setWidget(holder)
        lay.addWidget(scroll, 1)

        row = QHBoxLayout()
        row.addStretch(1)
        cancel = button("取消", "")
        cancel.clicked.connect(self.reject)
        start = button("开始漫游  →", "primary")
        start.setEnabled(self.selected is not None)
        start.clicked.connect(self.accept)
        row.addWidget(cancel)
        row.addWidget(start)
        lay.addLayout(row)
        self._sync()

    def _select(self, group_id: int) -> None:
        self.selected = group_id
        self._sync()

    def _sync(self) -> None:
        for group_id, card in self.cards.items():
            card.setProperty("selected", "true" if group_id == self.selected else "false")
            card.style().unpolish(card)
            card.style().polish(card)
            card.update()


class TrainingPage(QWidget):
    def __init__(self, service, navigate, parent=None):
        super().__init__(parent)
        self.service = service
        self.navigate = navigate
        self.session: dict | None = None
        self.current: dict | None = None
        self.current_review_id: int | None = None
        self.answered = False
        self.question_started = 0.0
        self.timer = QTimer(self)
        self.timer.setInterval(1000)
        self.timer.timeout.connect(self._tick)
        self.time_left = 0
        self.timer_label: QLabel | None = None
        self._answer_input: QTextEdit | None = None
        self._shortcut = QShortcut(QKeySequence("Ctrl+Return"), self)
        self._shortcut.activated.connect(self._on_shortcut)

        self.stack = QStackedWidget()
        outer = QVBoxLayout(self)
        outer.setContentsMargins(0, 0, 0, 0)
        outer.addWidget(self.stack)

        self.picker = ScrollPage(margins=(36, 28, 36, 36))
        self.work = ScrollPage(margins=(96, 26, 96, 36))
        self.stack.addWidget(self.picker)
        self.stack.addWidget(self.work)

    # ------------------------------------------------------------------
    def on_show(self, mode: str | None = None, group_id: int | None = None, type_filter: list[str] | None = None, **_):
        self.timer.stop()
        if mode is None:
            self._show_picker()
            return
        if mode == "roam" and not group_id:
            self._show_picker()
            self._pick_mode("roam")
            return
        active = self.service.active_session()
        if mode == "today" and active:
            self._resume(active)
            return
        if active:
            self.service.update_session(
                active["id"], len(active["questions"]), active["stats"], finished=True
            )
        self._start(mode, group_id=group_id, types=type_filter)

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

    def _show_picker(self) -> None:
        self.stack.setCurrentWidget(self.picker)
        self._answer_input = None
        self._clear(self.picker.body)
        body = self.picker.body
        new_btn = button("＋ 新建记忆条目", "primary")
        new_btn.clicked.connect(lambda: self.navigate("wizard"))
        body.addWidget(
            page_header("训练中心", "先回忆，再看答案。所有模式共用同一个规则：答案永远隐藏到你提交之后。", new_btn)
        )

        active = self.service.active_session()
        if active:
            banner = Card(padding=18, spacing=8)
            row = QHBoxLayout()
            row.setSpacing(12)
            info = QVBoxLayout()
            info.setSpacing(3)
            info.addWidget(label("上次训练尚未完成", "h3"))
            info.addWidget(
                label(
                    f"已完成 {active['index_no']} / {len(active['questions'])} 题 · {content.MODE_LABELS.get(active['mode'], '训练')}",
                    "muted",
                )
            )
            row.addLayout(info, 1)
            resume = button("继续训练", "soft")
            resume.clicked.connect(lambda: self._resume(active))
            row.addWidget(resume)
            banner.layout.addLayout(row)
            body.addWidget(banner)

        body.addWidget(self._today_card())

        head = QHBoxLayout()
        head.addWidget(label("自选模式", "h2"))
        head.addStretch(1)
        head.addWidget(label("每种模式只抽取对应的记忆类型", "tiny"))
        head_wrap = QWidget()
        head_wrap.setLayout(head)
        body.addWidget(head_wrap)

        grid_widget = QWidget()
        grid = QGridLayout(grid_widget)
        grid.setContentsMargins(0, 0, 0, 0)
        grid.setSpacing(14)
        for index, meta in enumerate(content.MODES):
            if meta["key"] == "roam":
                count = self._roam_count()
                count_text = f"{count} 组桩"
            else:
                count = self.service.due_count(meta["types"])
                count_text = f"{count} 条可练"
            card = ModeCard(meta, count_text)
            card.clicked.connect(lambda k=meta["key"]: self._pick_mode(k))
            grid.addWidget(card, index // 3, index % 3)
        body.addWidget(grid_widget)
        body.addStretch(1)

    def _today_card(self) -> QWidget:
        due = self.service.due_count()
        stats = self.service.today_stats()
        limit = self.service.db.get_int_setting("daily_limit", 30)
        card = Card(padding=22, spacing=8)
        row = QHBoxLayout()
        row.setSpacing(16)
        left = QVBoxLayout()
        left.setSpacing(3)
        left.addWidget(label("今日队列", "h3"))
        number_row = QHBoxLayout()
        number_row.setSpacing(6)
        big = QLabel(str(due))
        big.setStyleSheet("font-size:34px; font-weight:700;")
        number_row.addWidget(big)
        number_row.addWidget(label("条待复习", "muted"))
        number_row.addSpacing(12)
        number_row.addWidget(label(f"今日已训练 {stats['count']} / 上限 {limit}", "tiny"))
        number_row.addStretch(1)
        left.addLayout(number_row)
        left.addWidget(label("长期队列与短期队列合并调度，短期条目完成轮次后自动归档。", "tiny"))
        row.addLayout(left, 1)
        start = button("开始今日训练  →", "primary")
        start.setMinimumHeight(38)
        start.clicked.connect(lambda: self.on_show(mode="today"))
        row.addWidget(start)
        card.layout.addLayout(row)
        return card

    def _roam_count(self) -> int:
        groups = [g for g in self.service.all_group_options() if self.service.bound_items(g["id"])]
        return len(groups)

    def _pick_mode(self, key: str) -> None:
        if key == "roam":
            groups = [g for g in self.service.all_group_options() if self.service.bound_items(g["id"])]
            if not groups:
                self._empty_work("还没有可漫游的桩组", "先到地点桩库新建桩组，并把记忆条目绑定到桩点上。")
                return
            dialog = RoamGroupDialog(self.service, self)
            if dialog.exec() == QDialog.DialogCode.Accepted and dialog.selected:
                self._start("roam", group_id=dialog.selected)
            return
        self._start(key)

    def _start(self, mode: str, *, group_id: int | None = None, types: list[str] | None = None) -> None:
        today_count = self.service.today_stats()["count"]
        limit = self.service.db.get_int_setting("daily_limit", 30)
        remaining = max(0, limit - today_count)
        queue_size = self.service.db.get_int_setting("queue_size", 20)
        if mode == "roam":
            build_limit = None
        elif mode in ("today", "mixed"):
            build_limit = min(remaining, queue_size)
        else:
            build_limit = queue_size
        if build_limit == 0:
            self._empty_work("今日已达训练上限", f"当前上限 {limit} 条/天，可在设置中调整。明天继续，或先整理记忆条目。")
            return
        actual_mode = "mixed" if mode == "today" else mode
        questions = self.service.build_questions(
            actual_mode,
            types=types,
            group_id=group_id,
            include_all=bool(group_id),
            limit=build_limit,
        )
        if not questions:
            self._empty_work(
                "没有可训练的条目",
                "可能是今日队列已清空，或这类记忆还不存在。新建一条记忆，或换一个模式。",
            )
            return
        session_id = self.service.create_session(actual_mode, questions)
        self.session = {
            "id": session_id,
            "mode": actual_mode,
            "label": "今日队列" if mode == "today" else content.MODE_LABELS.get(actual_mode, actual_mode),
            "questions": questions,
            "index": 0,
            "stats": {"pass": 0, "fuzzy": 0, "fail": 0},
            "started": time.monotonic(),
            "resumed": False,
        }
        self._render_question()

    def _resume(self, active: dict) -> None:
        self.session = {
            "id": active["id"],
            "mode": active["mode"],
            "label": content.MODE_LABELS.get(active["mode"], active["mode"]),
            "questions": active["questions"],
            "index": int(active["index_no"]),
            "stats": active["stats"] or {"pass": 0, "fuzzy": 0, "fail": 0},
            "started": time.monotonic(),
            "resumed": True,
        }
        self._render_question()

    def _empty_work(self, title: str, desc: str) -> None:
        self.timer.stop()
        self._answer_input = None
        self.stack.setCurrentWidget(self.work)
        self._clear(self.work.body)
        back = button("← 返回训练中心", "")
        back.clicked.connect(self._show_picker)
        self.work.body.addWidget(back)
        empty = EmptyState(title, desc, "新建记忆条目")
        if empty.action:
            empty.action.clicked.connect(lambda: self.navigate("wizard"))
        self.work.body.addWidget(empty)

    # ------------------------------------------------------------------
    def _render_question(self) -> None:
        if not self.session:
            return
        questions = self.session["questions"]
        index = self.session["index"]
        if index >= len(questions):
            self._render_summary()
            return
        self.stack.setCurrentWidget(self.work)
        self._clear(self.work.body)
        self.answered = False
        self.current = questions[index]
        q = self.current
        body = self.work.body
        total = len(questions)

        top = QHBoxLayout()
        top.setSpacing(10)
        back = button("← 保存并退出", "ghost")
        back.clicked.connect(self._exit_session)
        top.addWidget(back)
        mode_name = self.session.get("label") or content.MODE_LABELS.get(self.session["mode"], "")
        top.addWidget(Pill(mode_name, "#5B5BD6", "#EFEFFC"))
        if self.session.get("resumed") and index == 0:
            top.addWidget(Pill("已恢复上次进度", "#2E9E6B", "#E8F6EF"))
        top.addStretch(1)
        self.timer_label = QLabel("")
        self.timer_label.setStyleSheet("color:#6E7280; font-size:12px;")
        top.addWidget(self.timer_label)
        top.addWidget(label(f"第 {index + 1} / {total} 题", "tiny"))
        top_wrap = QWidget()
        top_wrap.setLayout(top)
        body.addWidget(top_wrap)

        progress = QProgressBar()
        progress.setMaximum(total)
        progress.setValue(index)
        progress.setTextVisible(False)
        body.addWidget(progress)

        card = Card(padding=26, spacing=16)
        head = QHBoxLayout()
        head.setSpacing(10)
        head.addWidget(Badge(q["type"], 34, 9))
        head.addWidget(label(content.TYPES[q["type"]]["label"], "tiny"))
        head.addStretch(1)
        head.addWidget(label("先回忆，后看答案", "tiny"))
        card.layout.addLayout(head)

        prompt = label(q["prompt"], "h2", wrap=True)
        card.layout.addWidget(prompt)

        clue_box = Card(padding=16, spacing=4)
        clue_box.setStyleSheet(
            "QFrame{border:1px solid #E4E4FB; border-radius:10px; background:#F8F8FE;}"
        )
        clue_title = QLabel("提取线索")
        clue_title.setStyleSheet("color:#7C7CC9; font-size:11px; font-weight:600; background:transparent;")
        clue_box.layout.addWidget(clue_title)
        clue_value = QLabel(q["clue"] or "这道题不提供线索，请直接回忆")
        clue_value.setStyleSheet("color:#2F2F6B; font-size:16px; font-weight:600; background:transparent;")
        clue_value.setWordWrap(True)
        clue_box.layout.addWidget(clue_value)
        card.layout.addWidget(clue_box)

        photo_path = self._photo_for(q)
        if photo_path:
            pix = QPixmap(photo_path)
            if not pix.isNull():
                photo = QLabel()
                photo.setPixmap(
                    pix.scaled(
                        280,
                        180,
                        Qt.AspectRatioMode.KeepAspectRatio,
                        Qt.TransformationMode.SmoothTransformation,
                    )
                )
                photo.setAlignment(Qt.AlignmentFlag.AlignLeft)
                photo.setStyleSheet("background: transparent;")
                card.layout.addWidget(photo, 0, Qt.AlignmentFlag.AlignLeft)
                card.layout.addWidget(label("照片线索 · 仅保存在本机", "tiny"))

        hint_label = QLabel("")
        hint_label.setWordWrap(True)
        hint_label.setStyleSheet("color:#8A6D1F; font-size:12px; background:transparent;")
        hint_label.setVisible(False)
        card.layout.addWidget(hint_label)

        answer_box = QWidget()
        answer_layout = QVBoxLayout(answer_box)
        answer_layout.setContentsMargins(0, 0, 0, 0)
        answer_layout.setSpacing(10)
        answer_input = QTextEdit()
        answer_input.setPlaceholderText("先写下你此刻能回忆出的内容，再提交核对…")
        answer_input.setFixedHeight(104)
        answer_layout.addWidget(answer_input)
        buttons = QHBoxLayout()
        buttons.setSpacing(8)
        hint_btn = button("弱提示", "soft")
        hint_btn.setEnabled(bool(q.get("hints")))
        giveup_btn = button("放弃回忆，核对答案", "ghost")
        submit_btn = button("提交答案", "primary")
        submit_btn.setMinimumWidth(120)
        buttons.addWidget(hint_btn)
        buttons.addWidget(giveup_btn)
        buttons.addStretch(1)
        buttons.addWidget(submit_btn)
        answer_layout.addLayout(buttons)
        card.layout.addWidget(answer_box)

        reveal_box = QWidget()
        reveal_layout = QVBoxLayout(reveal_box)
        reveal_layout.setContentsMargins(0, 0, 0, 0)
        reveal_layout.setSpacing(12)
        reveal_box.setVisible(False)
        card.layout.addWidget(reveal_box)

        body.addWidget(card)
        body.addStretch(1)

        self._answer_input = answer_input
        self._reveal_box = reveal_box
        self._reveal_layout = reveal_layout
        self._hint_label = hint_label
        self._hint_btn = hint_btn
        self._hint_index = 0
        self._answer_box = answer_box

        hint_btn.clicked.connect(lambda: self._show_hint())
        giveup_btn.clicked.connect(lambda: self._submit("", give_up=True))
        submit_btn.clicked.connect(lambda: self._submit(answer_input.toPlainText()))

        self.question_started = time.monotonic()
        limit = self.service.db.get_int_setting("per_question_seconds", 0)
        self.time_left = limit
        self.timer_label.setStyleSheet("color:#6E7280; font-size:12px;")
        self._tick()
        self.timer.start()

    def _photo_for(self, question: dict) -> str:
        item = self.service.get_item(question["item_id"])
        if not item:
            return ""
        if question.get("mode") == "roam" and item.get("peg_id"):
            peg = self.service.get_peg(item["peg_id"])
            path = peg.get("photo_path") or ""
            if path and Path(path).exists():
                return path
        photos = (item.get("details") or {}).get("photos") or []
        for path in photos:
            if path and Path(path).exists():
                return path
        return ""

    def _tick(self) -> None:
        if not self.timer_label or self.answered:
            return
        if self.time_left and self.time_left > 0:
            self.time_left -= 1
            minutes, seconds = divmod(max(0, self.time_left), 60)
            self.timer_label.setText(f"剩余 {minutes:02d}:{seconds:02d}")
            if self.time_left <= 10:
                self.timer_label.setStyleSheet("color:#CF4B4B; font-size:12px; font-weight:600;")
            if self.time_left <= 0 and not self.answered:
                self.timer.stop()
                self._submit(self._answer_input.toPlainText() if self._answer_input else "", timeout=True)
        else:
            elapsed = int(time.monotonic() - self.question_started)
            minutes, seconds = divmod(elapsed, 60)
            self.timer_label.setText(f"用时 {minutes:02d}:{seconds:02d}")

    def _show_hint(self) -> None:
        q = self.current
        if not q:
            return
        hints = q.get("hints") or []
        if self._hint_index < len(hints):
            text = hints[self._hint_index]
            self._hint_index += 1
            self._hint_label.setText(f"弱提示 {self._hint_index}：{text}")
            self._hint_label.setVisible(True)
            if self._hint_index >= len(hints):
                self._hint_btn.setEnabled(False)
                self._hint_btn.setText("已用完提示")
        else:
            self._hint_btn.setEnabled(False)

    def _submit(self, text: str, *, give_up: bool = False, timeout: bool = False) -> None:
        if self.answered or not self.current:
            return
        self.answered = True
        self.timer.stop()
        q = self.current
        elapsed = max(0.0, time.monotonic() - self.question_started)
        q["seconds"] = round(elapsed, 1)
        self._user_answer = "" if give_up else text.strip()
        self._give_up = give_up
        self._timed_out = timeout

        self._answer_box.setVisible(False)
        self._hint_btn.setVisible(False)
        reveal = self._reveal_box
        reveal.setVisible(True)
        lay = self._reveal_layout
        self._clear(lay)

        if timeout:
            note = QLabel("时间到，已自动展示参考答案。请如实评级。")
            note.setStyleSheet("color:#CF4B4B; font-size:12px;")
            lay.addWidget(note)
        elif give_up:
            note = QLabel("你选择了直接核对。建议如实选择“模糊”或“提取失败”，这不会影响评分，只影响下次复习安排。")
            note.setStyleSheet("color:#C08018; font-size:12px;")
            note.setWordWrap(True)
            lay.addWidget(note)

        if self._user_answer:
            lay.addWidget(label("你的作答", "tiny"))
            user = QLabel(self._user_answer)
            user.setWordWrap(True)
            user.setStyleSheet("background:#F7F8FA; border-radius:8px; padding:10px; color:#4A4D59;")
            user.setTextInteractionFlags(Qt.TextInteractionFlag.TextSelectableByMouse)
            lay.addWidget(user)

        lay.addWidget(label("参考答案", "tiny"))
        answer = QLabel(q["answer"])
        answer.setWordWrap(True)
        answer.setTextInteractionFlags(Qt.TextInteractionFlag.TextSelectableByMouse)
        answer.setStyleSheet(
            "background:#F2FBF6; border:1px solid #D8F0E3; border-radius:9px;"
            "padding:12px; color:#215A40; font-size:13px;"
        )
        lay.addWidget(answer)

        if q["type"] == "process" and q.get("steps"):
            feedback = self._order_feedback(self._user_answer, q["steps"])
            if feedback:
                fb = QLabel(feedback)
                fb.setWordWrap(True)
                fb.setStyleSheet(
                    "background:#FCF2DE; border:1px solid #F0DFB8; border-radius:8px;"
                    "padding:8px 10px; color:#8A6414; font-size:12px;"
                )
                lay.addWidget(fb)

        lay.addWidget(divider())
        lay.addWidget(label("对照参考答案，如实选择本次提取情况", "body"))

        default_tag = ERROR_DEFAULT.get(q["mode"], "clue_missing")
        selected_tag = {"value": default_tag}
        tag_holder = QWidget()
        tag_layout = QHBoxLayout(tag_holder)
        tag_layout.setContentsMargins(0, 0, 0, 0)
        tag_layout.setSpacing(6)
        tag_layout.addWidget(label("若提取不顺利，主要原因是：", "tiny"))
        group = QButtonGroup(tag_holder)
        group.setExclusive(True)
        for key, tag_label, _ in content.ERROR_TAGS:
            chip = button(tag_label, "chip")
            chip.setCheckable(True)
            chip.setChecked(key == default_tag)
            chip.clicked.connect(lambda _=False, k=key: selected_tag.__setitem__("value", k))
            group.addButton(chip)
            tag_layout.addWidget(chip)
        tag_layout.addStretch(1)
        lay.addWidget(tag_holder)

        rating_row = QHBoxLayout()
        rating_row.setSpacing(10)
        pass_btn = button("顺利提取", "ratePass")
        fuzzy_btn = button("模糊提取", "rateFuzzy")
        fail_btn = button("提取失败", "rateFail")
        rating_row.addWidget(pass_btn)
        rating_row.addWidget(fuzzy_btn)
        rating_row.addWidget(fail_btn)
        rating_row.addStretch(1)
        lay.addLayout(rating_row)

        pass_btn.clicked.connect(lambda: self._rate("pass", ""))
        fuzzy_btn.clicked.connect(lambda: self._rate("fuzzy", selected_tag["value"]))
        fail_btn.clicked.connect(lambda: self._rate("fail", selected_tag["value"]))

        QTimer.singleShot(
            0,
            lambda: self.work.scroll.verticalScrollBar().setValue(
                self.work.scroll.verticalScrollBar().maximum()
            ),
        )

    def _on_shortcut(self) -> None:
        if not self.answered and self._answer_input is not None:
            try:
                self._submit(self._answer_input.toPlainText())
            except RuntimeError:
                self._answer_input = None

    def hideEvent(self, event):  # noqa: N802
        self.timer.stop()
        super().hideEvent(event)

    def _order_feedback(self, answer: str, steps: list[str]) -> str:
        if not answer:
            return "未按顺序写出步骤，建议评级为“提取失败”。"
        text = "".join(answer.split())
        positions = []
        missing = 0
        for step in steps:
            key = "".join(step.split())
            needle = key[:6] if len(key) > 6 else key
            pos = text.find(needle) if needle else -1
            if pos < 0:
                missing += 1
            else:
                positions.append(pos)
        if missing:
            return f"有 {missing} 个步骤未在作答中出现，请核对后再评级。"
        if positions != sorted(positions):
            return "步骤内容基本齐全，但顺序与标准流程不一致。建议按“模糊提取”处理，并回到复盘页重建序列线索。"
        return "步骤顺序与标准流程一致。"

    def _rate(self, rating: str, error_tag: str) -> None:
        if not self.current or not self.session:
            return
        q = self.current
        answer_text = getattr(self, "_user_answer", "")
        result = self.service.record_review(
            q["item_id"],
            q["mode"],
            rating,
            answer_text=answer_text,
            clue_used=q.get("clue", ""),
            error_tag=error_tag if rating != "pass" else "",
            seconds=q.get("seconds", 0),
        )
        self.current_review_id = result.get("review_id")
        self.current["rating"] = rating
        self.current["error_tag"] = error_tag

        stats = self.session["stats"]
        stats[rating] = stats.get(rating, 0) + 1
        self.session["index"] += 1
        finished = self.session["index"] >= len(self.session["questions"])
        self.service.update_session(self.session["id"], self.session["index"], stats, finished=finished)
        self.timer.stop()

        if rating == "pass":
            self._render_question()
            return
        self._render_recode(rating, error_tag)

    # ------------------------------------------------------------------
    def _render_recode(self, rating: str, error_tag: str) -> None:
        if not self.current:
            return
        self.timer.stop()
        self._answer_input = None
        q = self.current
        item = self.service.get_item(q["item_id"])
        self.stack.setCurrentWidget(self.work)
        self._clear(self.work.body)
        body = self.work.body

        body.addWidget(
            page_header(
                "复盘 · 重编码",
                "这一步才是能力提升发生的地方。不要只改复习间隔，要改写让你提取失败的线索。",
            )
        )

        head = QHBoxLayout()
        head.setSpacing(10)
        head.addWidget(Badge(q["type"], 40, 10))
        info = QVBoxLayout()
        info.setSpacing(2)
        info.addWidget(label(item.get("title", ""), "h3"))
        info.addWidget(label("本次提取评级", "tiny"))
        head.addLayout(info, 1)
        head.addWidget(RatingPill(rating))
        head_wrap = QWidget()
        head_wrap.setLayout(head)
        body.addWidget(head_wrap)

        compare = QHBoxLayout()
        compare.setSpacing(14)
        compare.setAlignment(Qt.AlignmentFlag.AlignTop)
        left = Card(padding=18, spacing=6)
        left.setSizePolicy(QSizePolicy.Policy.Expanding, QSizePolicy.Policy.Maximum)
        left.layout.addWidget(label("你的作答", "tiny"))
        left.layout.addWidget(label(getattr(self, "_user_answer", "") or "（未填写，直接核对）", "body", wrap=True))
        left.layout.addStretch(1)
        compare.addWidget(left, 1, Qt.AlignmentFlag.AlignTop)
        right = Card(padding=18, spacing=6)
        right.setSizePolicy(QSizePolicy.Policy.Expanding, QSizePolicy.Policy.Maximum)
        right.layout.addWidget(label("参考答案", "tiny"))
        right.layout.addWidget(label(q["answer"], "body", wrap=True))
        right.layout.addStretch(1)
        compare.addWidget(right, 1, Qt.AlignmentFlag.AlignTop)
        compare_wrap = QWidget()
        compare_wrap.setLayout(compare)
        body.addWidget(compare_wrap)

        guide = Card(padding=22, spacing=12)
        guide.layout.addWidget(label("引导复盘", "h3"))
        q1 = self._text_area("Q1　刚才你尝试依靠什么线索回忆？", "例如：我先想到上周在工厂会议室见过他")
        q2 = self._text_area("Q2　这个线索为什么没有唤起记忆？", "例如：场景太笼统，会议室里人太多，特征不够独特")
        q3 = self._text_area("Q3　你打算怎么优化？", "例如：换成“右眉浅疤 + 说话前清嗓子”，并改绑到质检室桩点")
        guide.layout.addWidget(q1)
        guide.layout.addWidget(q2)
        guide.layout.addWidget(q3)
        body.addWidget(guide)

        edit_card = Card(padding=22, spacing=10)
        edit_card.layout.addWidget(label("修改提取线索", "h3"))
        editor = ClueEditor(content.TYPES[q["type"]]["clues"])
        editor.set_clues(item.get("clues") or [""])
        edit_card.layout.addWidget(editor)
        edit_card.layout.addWidget(divider())
        edit_card.layout.addWidget(label("更换绑定桩点", "h3"))
        selector = PegSelector(
            self.service, kind="sequence" if q["type"] == "process" else "scene"
        )
        selector.set_values(item.get("peg_group_id"), item.get("peg_id"))
        edit_card.layout.addWidget(selector)
        body.addWidget(edit_card)

        tags_card = Card(padding=18, spacing=8)
        tags_card.layout.addWidget(label("失败归因（用于能力诊断）", "h3"))
        selected = {"value": error_tag or ERROR_DEFAULT.get(q["mode"], "clue_missing")}
        tag_row = QHBoxLayout()
        tag_row.setSpacing(6)
        group = QButtonGroup(tags_card)
        group.setExclusive(True)
        for key, tag_label, _ in content.ERROR_TAGS:
            chip = button(tag_label, "chip")
            chip.setCheckable(True)
            chip.setChecked(key == selected["value"])
            chip.clicked.connect(lambda _=False, k=key: selected.__setitem__("value", k))
            group.addButton(chip)
            tag_row.addWidget(chip)
        tag_row.addStretch(1)
        tags_card.layout.addLayout(tag_row)
        body.addWidget(tags_card)

        actions = QHBoxLayout()
        actions.setSpacing(10)
        hint = label("保存后会更新线索与桩点，并把复习间隔重置为 1 天。", "tiny")
        actions.addWidget(hint)
        actions.addStretch(1)
        defer = button("暂不修改，标记薄弱", "")
        defer.clicked.connect(lambda: self._finish_recode(item, q1, q2, q3, editor, selector, selected["value"], "defer"))
        save = button("保存重编码", "primary")
        save.clicked.connect(lambda: self._finish_recode(item, q1, q2, q3, editor, selector, selected["value"], "recode"))
        actions.addWidget(defer)
        actions.addWidget(save)
        body.addLayout(actions)
        body.addStretch(1)

    def _text_area(self, title: str, placeholder: str) -> QWidget:
        holder = QWidget()
        lay = QVBoxLayout(holder)
        lay.setContentsMargins(0, 0, 0, 0)
        lay.setSpacing(4)
        lay.addWidget(label(title, "body"))
        edit = QTextEdit()
        edit.setFixedHeight(58)
        edit.setPlaceholderText(placeholder)
        lay.addWidget(edit)
        holder.edit = edit  # type: ignore[attr-defined]
        return holder

    def _finish_recode(self, item, q1, q2, q3, editor, selector, error_tag, action) -> None:
        group, peg = selector.values()
        self.service.add_recode(
            item["id"],
            self.current_review_id,
            q1.edit.toPlainText().strip(),
            q2.edit.toPlainText().strip(),
            q3.edit.toPlainText().strip(),
            action,
            clues=editor.clues() if action == "recode" else None,
            peg_group_id=group if action == "recode" else None,
            peg_id=peg if action == "recode" else None,
            error_tag=error_tag,
        )
        self._render_question()

    # ------------------------------------------------------------------
    def _exit_session(self) -> None:
        self.timer.stop()
        if self.session:
            finished = self.session["index"] >= len(self.session["questions"])
            self.service.update_session(
                self.session["id"], self.session["index"], self.session["stats"], finished=finished
            )
        self.session = None
        self.navigate("dashboard")

    def _render_summary(self) -> None:
        if not self.session:
            self._show_picker()
            return
        self.timer.stop()
        self._answer_input = None
        session = self.session
        questions = session["questions"]
        stats = session["stats"]
        total = sum(stats.values())
        duration = int(time.monotonic() - session["started"])
        self.service.update_session(session["id"], len(questions), stats, finished=True)

        self.stack.setCurrentWidget(self.work)
        self._clear(self.work.body)
        body = self.work.body
        body.addSpacing(30)

        icon = QLabel("✓")
        icon.setFixedSize(64, 64)
        icon.setAlignment(Qt.AlignmentFlag.AlignCenter)
        icon.setStyleSheet("background:#E8F6EF; color:#2E9E6B; border-radius:32px; font-size:30px; font-weight:700;")
        body.addWidget(icon, 0, Qt.AlignmentFlag.AlignHCenter)

        title = label("训练完成", "h1")
        title.setAlignment(Qt.AlignmentFlag.AlignCenter)
        body.addWidget(title)
        sub = label(f"{session.get('label') or content.MODE_LABELS.get(session['mode'], '训练')} · 用时 {max(1, duration // 60)} 分钟 · 共 {len(questions)} 题", "muted")
        sub.setAlignment(Qt.AlignmentFlag.AlignCenter)
        body.addWidget(sub)
        body.addSpacing(10)

        row = QHBoxLayout()
        row.setSpacing(16)
        for key, caption in [("pass", "顺利提取"), ("fuzzy", "模糊提取"), ("fail", "提取失败")]:
            value = stats.get(key, 0)
            tile = Card(padding=18, spacing=4)
            big = QLabel(str(value))
            color = {"pass": "#2E9E6B", "fuzzy": "#C08018", "fail": "#CF4B4B"}[key]
            big.setStyleSheet(f"font-size:28px; font-weight:700; color:{color};")
            tile.layout.addWidget(big)
            tile.layout.addWidget(label(caption, "muted"))
            row.addWidget(tile)
        if total:
            rate = round(stats.get("pass", 0) / total * 100)
            tile = Card(padding=18, spacing=4)
            big = QLabel(f"{rate}%")
            big.setStyleSheet("font-size:28px; font-weight:700; color:#5B5BD6;")
            tile.layout.addWidget(big)
            tile.layout.addWidget(label("本轮成功率", "muted"))
            row.addWidget(tile)
        wrap = QWidget()
        wrap.setLayout(row)
        body.addWidget(wrap)

        note = Card(padding=18, spacing=6)
        note.layout.addWidget(label("训练记录已保存", "h3"))
        note.layout.addWidget(
            label("模糊与失败的条目已经完成复盘重编码，复习间隔已按新线索重新安排。", "muted", wrap=True)
        )
        body.addWidget(note)

        actions = QHBoxLayout()
        actions.addStretch(1)
        home = button("返回首页", "")
        home.clicked.connect(lambda: self.navigate("dashboard"))
        diagnose = button("查看能力诊断", "")
        diagnose.clicked.connect(lambda: self.navigate("insights"))
        again = button("再练一组", "primary")
        again.clicked.connect(lambda: self.on_show(mode=session["mode"]))
        actions.addWidget(home)
        actions.addWidget(diagnose)
        actions.addWidget(again)
        wrap2 = QWidget()
        wrap2.setLayout(actions)
        body.addWidget(wrap2)
        body.addStretch(1)

        self.session = None
