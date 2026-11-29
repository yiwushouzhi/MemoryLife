"""首次启动：基线测评 → 能力画像 → 新手微课。"""

from __future__ import annotations

from PySide6.QtCore import Qt
from PySide6.QtWidgets import (
    QButtonGroup,
    QCheckBox,
    QDialog,
    QFrame,
    QGridLayout,
    QHBoxLayout,
    QLabel,
    QLineEdit,
    QProgressBar,
    QRadioButton,
    QScrollArea,
    QStackedWidget,
    QVBoxLayout,
    QWidget,
)

from .. import content
from .widgets import button, label


class OnboardingDialog(QDialog):
    def __init__(self, service, parent=None):
        super().__init__(parent)
        self.service = service
        self.setWindowTitle("忆迹 MemTrace · 初次使用")
        self.setFixedSize(1120, 760)
        self.answers: dict[int, int] = {}
        self.baseline: dict = {}
        self.name = "我"

        outer = QHBoxLayout(self)
        outer.setContentsMargins(0, 0, 0, 0)
        outer.setSpacing(0)

        outer.addWidget(self._brand_panel())
        right = QWidget()
        right.setObjectName("OnboardingRight")
        right.setStyleSheet("#OnboardingRight { background: #F5F6F8; }")
        right_lay = QVBoxLayout(right)
        right_lay.setContentsMargins(52, 40, 52, 36)
        self.stack = QStackedWidget()
        right_lay.addWidget(self.stack, 1)
        outer.addWidget(right, 1)

        self.stack.addWidget(self._welcome_page())
        self.stack.addWidget(self._material_page())
        self.stack.addWidget(self._question_page())
        self.stack.addWidget(self._result_page())
        self.stack.addWidget(self._course_page())

    def _brand_panel(self) -> QWidget:
        panel = QFrame()
        panel.setFixedWidth(372)
        panel.setStyleSheet(
            "QFrame{background: qlineargradient(x1:0, y1:0, x2:0.8, y2:1,"
            " stop:0 #171821, stop:1 #232138);} QLabel{background:transparent;}"
        )
        lay = QVBoxLayout(panel)
        lay.setContentsMargins(40, 44, 40, 36)
        lay.setSpacing(0)

        mark = QLabel("忆")
        mark.setFixedSize(54, 54)
        mark.setAlignment(Qt.AlignmentFlag.AlignCenter)
        mark.setStyleSheet(
            "background: qlineargradient(x1:0,y1:0,x2:1,y2:1, stop:0 #6C63E8, stop:1 #9B8BF5);"
            "color:#FFFFFF; border-radius:15px; font-size:26px; font-weight:700;"
        )
        lay.addWidget(mark)
        lay.addSpacing(22)
        name = QLabel("忆迹")
        name.setStyleSheet("color:#FFFFFF; font-size:30px; font-weight:700;")
        lay.addWidget(name)
        en = QLabel("MEMTRACE")
        en.setStyleSheet("color:#8E91A8; font-size:11px; letter-spacing:2px;")
        lay.addWidget(en)
        lay.addSpacing(18)
        tagline = QLabel("不是备忘录，\n是能在现实里\n被唤醒的记忆。")
        tagline.setStyleSheet("color:#E7E7F2; font-size:20px; font-weight:600; line-height:150%;")
        lay.addWidget(tagline)
        lay.addSpacing(30)

        for index, (title, desc) in enumerate(
            [
                ("先回忆，再看答案", "所有训练都隐藏答案，直到你主动提交。"),
                ("线索优先于文字", "用真实场景、独有特征与人名建立提取路径。"),
                ("失败就重编码", "模糊与失败会被强制引导复盘，而不是只改间隔。"),
            ]
        ):
            row = QHBoxLayout()
            row.setSpacing(10)
            dot = QLabel(f"{index + 1:02d}")
            dot.setFixedSize(26, 26)
            dot.setAlignment(Qt.AlignmentFlag.AlignCenter)
            dot.setStyleSheet(
                "background:#2A2B3C; color:#A9A4F2; border-radius:8px; font-size:11px; font-weight:700;"
            )
            row.addWidget(dot, 0, Qt.AlignmentFlag.AlignTop)
            texts = QVBoxLayout()
            texts.setSpacing(2)
            t = QLabel(title)
            t.setStyleSheet("color:#FFFFFF; font-size:13px; font-weight:600;")
            texts.addWidget(t)
            d = QLabel(desc)
            d.setWordWrap(True)
            d.setStyleSheet("color:#9CA0B2; font-size:11px; line-height:150%;")
            texts.addWidget(d)
            row.addLayout(texts, 1)
            lay.addLayout(row)
            lay.addSpacing(16)

        lay.addStretch(1)
        privacy = QLabel("本地存储 · 不上传人脸与场地照片\nWindows / 键盘友好 · V1.0")
        privacy.setStyleSheet("color:#6D7085; font-size:11px; line-height:150%;")
        lay.addWidget(privacy)
        return panel

    # ------------------------------------------------------------------
    def _page(self) -> tuple[QWidget, QVBoxLayout]:
        page = QWidget()
        lay = QVBoxLayout(page)
        lay.setContentsMargins(0, 0, 0, 0)
        lay.setSpacing(14)
        return page, lay

    def _welcome_page(self) -> QWidget:
        page, lay = self._page()
        lay.addWidget(label("先花 5 分钟，看清你的记忆起点", "h1", wrap=True))
        lay.addWidget(
            label(
                "基线测评由四段极短的情景组成：人物、事件、流程、路线。结果只用于生成你的能力画像与初始训练计划。",
                "muted",
                wrap=True,
            )
        )
        lay.addSpacing(6)

        grid_widget = QWidget()
        grid = QGridLayout(grid_widget)
        grid.setSpacing(12)
        for index, (key, title, desc) in enumerate(
            [
                ("person", "人物与姓名", "看三个人的独有特征，再回答他们是谁。"),
                ("event", "情景事件", "读一段会议情景，回忆时间、承诺与要求。"),
                ("process", "流程顺序", "记住一条五步流程，回答步骤顺序。"),
                ("space", "空间路线", "想象一条厂区路线，回答关键转折点。"),
            ]
        ):
            card = QFrame()
            card.setProperty("class", "card")
            card_lay = QVBoxLayout(card)
            card_lay.setContentsMargins(16, 14, 16, 14)
            card_lay.setSpacing(4)
            title_label = QLabel(title)
            title_label.setStyleSheet(f"font-weight:600; color:{content.TYPES[key]['color']};")
            card_lay.addWidget(title_label)
            desc_label = QLabel(desc)
            desc_label.setWordWrap(True)
            desc_label.setStyleSheet("color:#6E7280; font-size:11px;")
            card_lay.addWidget(desc_label)
            grid.addWidget(card, index // 2, index % 2)
        lay.addWidget(grid_widget)

        lay.addSpacing(4)
        name_label = QLabel("怎么称呼你？")
        name_label.setStyleSheet("font-size:12px; font-weight:600;")
        lay.addWidget(name_label)
        self.name_input = QLineEdit("我")
        self.name_input.setPlaceholderText("例如：Alex")
        self.name_input.setFixedWidth(240)
        lay.addWidget(self.name_input)
        lay.addWidget(label("测评与训练数据只保存在这台电脑上。", "tiny"))

        lay.addStretch(1)
        row = QHBoxLayout()
        skip = button("跳过测评，直接开始", "ghost")
        skip.clicked.connect(self._skip)
        start = button("开始基线测评  →", "primary")
        start.setMinimumHeight(40)
        start.setMinimumWidth(170)
        start.clicked.connect(lambda: self._go(1))
        row.addWidget(skip)
        row.addStretch(1)
        row.addWidget(start)
        lay.addLayout(row)
        return page

    def _material_page(self) -> QWidget:
        page, lay = self._page()
        lay.addWidget(label("记住下面四段材料", "h1"))
        lay.addWidget(
            label(
                "先认真看 60 秒，不要抄写。看完后材料会被隐藏，你需要凭记忆作答。",
                "muted",
                wrap=True,
            )
        )
        scroll = QScrollArea()
        scroll.setWidgetResizable(True)
        scroll.setHorizontalScrollBarPolicy(Qt.ScrollBarPolicy.ScrollBarAlwaysOff)
        holder = QWidget()
        holder_lay = QVBoxLayout(holder)
        holder_lay.setContentsMargins(0, 0, 6, 0)
        holder_lay.setSpacing(12)
        for material in content.ASSESSMENT_MATERIALS:
            key = material["dim"]
            card = QFrame()
            card.setProperty("class", "card")
            card_lay = QVBoxLayout(card)
            card_lay.setContentsMargins(20, 18, 20, 18)
            card_lay.setSpacing(8)
            top = QHBoxLayout()
            title = QLabel(material["title"])
            title.setStyleSheet(f"color:{content.TYPES[key]['color']}; font-weight:600; font-size:13px;")
            top.addWidget(title)
            top.addStretch(1)
            card_lay.addLayout(top)
            for line in material["lines"]:
                item = QLabel(line)
                item.setWordWrap(True)
                item.setStyleSheet("font-size:14px; line-height:160%; color:#2A2B33;")
                card_lay.addWidget(item)
            holder_lay.addWidget(card)
        holder_lay.addStretch(1)
        scroll.setWidget(holder)
        lay.addWidget(scroll, 1)

        lay.addWidget(label("看完后材料会被隐藏。回忆失败也是有效数据，请如实作答。", "tiny"))
        row = QHBoxLayout()
        back = button("← 返回", "ghost")
        back.clicked.connect(lambda: self._go(0))
        ready = button("我看完了，开始作答  →", "primary")
        ready.setMinimumHeight(40)
        ready.clicked.connect(lambda: self._go(2))
        row.addWidget(back)
        row.addStretch(1)
        row.addWidget(ready)
        lay.addLayout(row)
        return page

    def _question_page(self) -> QWidget:
        page, lay = self._page()
        lay.addWidget(label("凭记忆作答", "h1"))
        lay.addWidget(label("共 9 题。不要返回上一页，按第一反应选择。", "muted"))
        scroll = QScrollArea()
        scroll.setWidgetResizable(True)
        scroll.setHorizontalScrollBarPolicy(Qt.ScrollBarPolicy.ScrollBarAlwaysOff)
        holder = QWidget()
        holder_lay = QVBoxLayout(holder)
        holder_lay.setContentsMargins(0, 0, 6, 0)
        holder_lay.setSpacing(10)
        self.question_groups: list[QButtonGroup] = []
        for index, question in enumerate(content.ASSESSMENT_QUESTIONS):
            card = QFrame()
            card.setProperty("class", "card")
            card_lay = QVBoxLayout(card)
            card_lay.setContentsMargins(18, 16, 18, 14)
            card_lay.setSpacing(8)
            head = QHBoxLayout()
            number = QLabel(f"{index + 1:02d}")
            number.setStyleSheet("color:#9A9DAB; font-size:11px; font-weight:700;")
            head.addWidget(number)
            meta = content.TYPES[question["dim"]]
            tag = QLabel(meta["label"])
            tag.setStyleSheet(f"color:{meta['color']}; font-size:11px; font-weight:600;")
            head.addWidget(tag)
            head.addStretch(1)
            card_lay.addLayout(head)
            q_label = QLabel(question["q"])
            q_label.setWordWrap(True)
            q_label.setStyleSheet("font-size:13px; font-weight:600;")
            card_lay.addWidget(q_label)

            group = QButtonGroup(card)
            group.setExclusive(True)
            option_row = QHBoxLayout()
            option_row.setSpacing(10)
            for opt_index, option in enumerate(question["options"]):
                radio = QRadioButton(option)
                radio.setCursor(Qt.CursorShape.PointingHandCursor)
                group.addButton(radio, opt_index)
                option_row.addWidget(radio)
            option_row.addStretch(1)
            card_lay.addLayout(option_row)
            group.buttonClicked.connect(lambda _=None, i=index, g=group: self.answers.__setitem__(i, g.checkedId()))
            self.question_groups.append(group)
            holder_lay.addWidget(card)
        holder_lay.addStretch(1)
        scroll.setWidget(holder)
        lay.addWidget(scroll, 1)

        row = QHBoxLayout()
        back = button("← 再看一遍材料", "ghost")
        back.clicked.connect(lambda: self._go(1))
        submit = button("提交，生成能力画像  →", "primary")
        submit.setMinimumHeight(40)
        submit.clicked.connect(self._finish_assessment)
        row.addWidget(back)
        row.addStretch(1)
        row.addWidget(submit)
        lay.addLayout(row)
        return page

    def _finish_assessment(self) -> None:
        scores: dict[str, list[int]] = {}
        for index, question in enumerate(content.ASSESSMENT_QUESTIONS):
            correct = 1 if self.answers.get(index) == question["answer"] else 0
            scores.setdefault(question["dim"], []).append(correct)
        baseline = {
            dim: round(sum(values) / len(values) * 100) for dim, values in scores.items()
        }
        self.baseline = baseline
        self._build_result()
        self._go(3)

    def _result_page(self) -> QWidget:
        page, lay = self._page()
        lay.addWidget(label("你的记忆能力画像", "h1"))
        lay.addWidget(
            label(
                "这只是起点，不是标签。短板维度会在之后的训练中被优先安排。",
                "muted",
                wrap=True,
            )
        )
        self.result_box = QVBoxLayout()
        self.result_box.setSpacing(12)
        lay.addLayout(self.result_box)
        lay.addStretch(1)
        row = QHBoxLayout()
        skip = button("直接进入首页", "ghost")
        skip.clicked.connect(self._finish)
        nxt = button("进入新手微课  →", "primary")
        nxt.setMinimumHeight(40)
        nxt.clicked.connect(lambda: self._go(4))
        row.addWidget(skip)
        row.addStretch(1)
        row.addWidget(nxt)
        lay.addLayout(row)
        return page

    def _build_result(self) -> None:
        while self.result_box.count():
            item = self.result_box.takeAt(0)
            if item.widget():
                widget = item.widget()
                widget.setParent(None)
                widget.deleteLater()
        items = [
            ("person", "人物记忆", self.baseline.get("person", 0)),
            ("event", "情景事件", self.baseline.get("event", 0)),
            ("process", "流程记忆", self.baseline.get("process", 0)),
            ("space", "空间路线", self.baseline.get("space", 0)),
        ]
        weakest = min(items, key=lambda x: x[2])
        card = QFrame()
        card.setProperty("class", "card")
        card_lay = QVBoxLayout(card)
        card_lay.setContentsMargins(22, 20, 22, 20)
        card_lay.setSpacing(14)
        for key, name, score in items:
            block = QVBoxLayout()
            block.setSpacing(5)
            top = QHBoxLayout()
            top.addWidget(label(name, "body"))
            top.addStretch(1)
            value = QLabel(f"{score}%")
            value.setStyleSheet(f"color:{content.TYPES[key]['color']}; font-weight:700;")
            top.addWidget(value)
            block.addLayout(top)
            bar = QProgressBar()
            bar.setValue(score)
            bar.setTextVisible(False)
            bar.setFixedHeight(8)
            bar.setStyleSheet(
                "QProgressBar{background:#EFF0F4;border:none;border-radius:4px;}"
                f"QProgressBar::chunk{{background:{content.TYPES[key]['color']};border-radius:4px;}}"
            )
            block.addWidget(bar)
            card_lay.addLayout(block)
        self.result_box.addWidget(card)

        weak_meta = content.TYPES[weakest[0]]
        tip = QFrame()
        tip.setStyleSheet("QFrame{background:#F8F8FE; border:1px solid #E4E4FB; border-radius:12px;}")
        tip_lay = QVBoxLayout(tip)
        tip_lay.setContentsMargins(18, 16, 18, 16)
        tip_lay.setSpacing(4)
        headline = QLabel(f"当前最值得优先投入：{weak_meta['label']}")
        headline.setStyleSheet("color:#4A4AC4; font-weight:600; background:transparent;")
        tip_lay.addWidget(headline)
        body = QLabel(
            f"初始计划会从“{weak_meta['label']}”开始，每个训练日 3~5 条，用短时高频的方式建立第一轮提取线索。"
        )
        body.setWordWrap(True)
        body.setStyleSheet("color:#6E7280; font-size:12px; background:transparent;")
        tip_lay.addWidget(body)
        self.result_box.addWidget(tip)

    def _course_page(self) -> QWidget:
        page, lay = self._page()
        lay.addWidget(label("开始前，先懂三条原理", "h1"))
        lay.addWidget(
            label("三节微课共约 15 分钟。每节都可以一键进入练习，之后也能在学习中心回看。", "muted", wrap=True)
        )
        self.course_checks: dict[str, QCheckBox] = {}
        for course_id in content.ONBOARDING_COURSES:
            course = content.COURSE_MAP[course_id]
            card = QFrame()
            card.setProperty("class", "card")
            card_lay = QVBoxLayout(card)
            card_lay.setContentsMargins(18, 16, 18, 16)
            card_lay.setSpacing(6)
            top = QHBoxLayout()
            top.addWidget(label(course["title"], "h3"))
            top.addStretch(1)
            top.addWidget(label(course["duration"], "tiny"))
            card_lay.addLayout(top)
            summary = label(course["summary"], "muted", wrap=True)
            card_lay.addWidget(summary)
            check = QCheckBox("这节课我读过了")
            check.setStyleSheet("font-size:12px;")
            card_lay.addWidget(check)
            self.course_checks[course_id] = check
            lay.addWidget(card)
        lay.addStretch(1)
        row = QHBoxLayout()
        back = button("← 返回画像", "ghost")
        back.clicked.connect(lambda: self._go(3))
        finish = button("完成，进入首页  →", "primary")
        finish.setMinimumHeight(40)
        finish.clicked.connect(self._finish)
        row.addWidget(back)
        row.addStretch(1)
        row.addWidget(finish)
        lay.addLayout(row)
        return page

    # ------------------------------------------------------------------
    def _go(self, index: int) -> None:
        self.stack.setCurrentIndex(index)

    def _skip(self) -> None:
        name = self.name_input.text().strip() or "我"
        self.service.save_profile(name, {})
        self.accept()

    def _finish(self) -> None:
        name = self.name_input.text().strip() or "我"
        self.service.save_profile(name, self.baseline)
        for course_id, check in self.course_checks.items():
            if check.isChecked():
                self.service.mark_course_done(course_id)
        self.accept()
