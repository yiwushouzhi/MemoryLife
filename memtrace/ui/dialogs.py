"""对话框：条目详情、地点桩编辑、复盘历史。"""

from __future__ import annotations

from PySide6.QtCore import Qt
from PySide6.QtGui import QPixmap
from PySide6.QtWidgets import (
    QComboBox,
    QDialog,
    QFileDialog,
    QHBoxLayout,
    QLabel,
    QLineEdit,
    QTextEdit,
    QVBoxLayout,
)

from .. import content
from ..utils import due_text, human_time
from .widgets import Badge, Pill, RatingPill, button, divider, label


class GroupDialog(QDialog):
    def __init__(self, parent=None, group: dict | None = None):
        super().__init__(parent)
        self.setWindowTitle("编辑桩组" if group else "新建桩组")
        self.setFixedWidth(480)
        lay = QVBoxLayout(self)
        lay.setContentsMargins(24, 22, 24, 20)
        lay.setSpacing(12)
        lay.addWidget(label("编辑桩组" if group else "新建桩组", "h2"))
        lay.addWidget(label("桩组是一串固定的位置，顺序一旦确定就尽量不要再改。", "muted", wrap=True))

        lay.addWidget(label("桩组名称", "h3"))
        self.name = QLineEdit(group["name"] if group else "")
        self.name.setPlaceholderText("例如：城东工厂 · 客户接待动线")
        lay.addWidget(self.name)

        lay.addWidget(label("类型", "h3"))
        self.kind = QComboBox()
        self.kind.addItem("场景桩 · 真实空间", "scene")
        self.kind.addItem("序列桩 · 流程专用", "sequence")
        if group:
            self.kind.setCurrentIndex(0 if group.get("kind") == "scene" else 1)
        lay.addWidget(self.kind)

        lay.addWidget(label("说明（可选）", "h3"))
        self.desc = QLineEdit(group.get("description", "") if group else "")
        self.desc.setPlaceholderText("这组桩在什么场景下使用")
        lay.addWidget(self.desc)

        lay.addSpacing(8)
        row = QHBoxLayout()
        row.addStretch(1)
        cancel = button("取消", "")
        cancel.clicked.connect(self.reject)
        ok = button("保存", "primary")
        ok.clicked.connect(self._save)
        row.addWidget(cancel)
        row.addWidget(ok)
        lay.addLayout(row)
        self._group = group

    def _save(self):
        if not self.name.text().strip():
            self.name.setFocus()
            return
        self.accept()

    def values(self) -> tuple[str, str, str]:
        return self.name.text().strip(), self.kind.currentData(), self.desc.text().strip()


class PegDialog(QDialog):
    def __init__(self, parent=None, peg: dict | None = None):
        super().__init__(parent)
        self.setWindowTitle("编辑桩点" if peg else "添加桩点")
        self.setFixedWidth(500)
        self._photo = peg.get("photo_path", "") if peg else ""
        lay = QVBoxLayout(self)
        lay.setContentsMargins(24, 22, 24, 20)
        lay.setSpacing(12)
        lay.addWidget(label("编辑桩点" if peg else "添加桩点", "h2"))
        lay.addWidget(label("桩点越具体、越有画面感，回忆时越容易被唤醒。", "muted", wrap=True))

        lay.addWidget(label("桩点名称", "h3"))
        self.name = QLineEdit(peg["label"] if peg else "")
        self.name.setPlaceholderText("例如：三层走廊尽头右转第二间")
        lay.addWidget(self.name)

        lay.addWidget(label("场景描述（可选）", "h3"))
        self.desc = QTextEdit()
        self.desc.setFixedHeight(76)
        self.desc.setPlaceholderText("例如：门口有一块蓝色地垫，右边是质检室")
        if peg:
            self.desc.setPlainText(peg.get("description", ""))
        lay.addWidget(self.desc)

        lay.addWidget(label("实景照片（可选，本地存储）", "h3"))
        photo_row = QHBoxLayout()
        self.photo_label = QLabel("未选择照片")
        self.photo_label.setStyleSheet(
            "background:#F7F8FA; border:1px dashed #D9DCE3; border-radius:8px; padding:10px; color:#8A8E9B;"
        )
        self.photo_label.setMinimumHeight(56)
        choose = button("选择照片", "")
        choose.clicked.connect(self._choose_photo)
        photo_row.addWidget(self.photo_label, 1)
        photo_row.addWidget(choose, 0, Qt.AlignmentFlag.AlignTop)
        lay.addLayout(photo_row)
        self._refresh_photo()

        lay.addSpacing(8)
        row = QHBoxLayout()
        row.addStretch(1)
        cancel = button("取消", "")
        cancel.clicked.connect(self.reject)
        ok = button("保存", "primary")
        ok.clicked.connect(self._save)
        row.addWidget(cancel)
        row.addWidget(ok)
        lay.addLayout(row)

    def _choose_photo(self):
        path, _ = QFileDialog.getOpenFileName(self, "选择照片", "", "图片 (*.png *.jpg *.jpeg *.webp)")
        if path:
            self._photo = path
            self._refresh_photo()

    def _refresh_photo(self):
        if self._photo:
            self.photo_label.setText(self._photo.split("/")[-1])
            self.photo_label.setStyleSheet(
                "background:#F7F8FA; border:1px solid #E8E9EE; border-radius:8px; padding:10px; color:#3F4150;"
            )
        else:
            self.photo_label.setText("未选择照片")

    def _save(self):
        if not self.name.text().strip():
            self.name.setFocus()
            return
        self.accept()

    def values(self) -> tuple[str, str, str]:
        return self.name.text().strip(), self.desc.toPlainText().strip(), self._photo


class ItemDetailDialog(QDialog):
    def __init__(self, service, item_id: int, parent=None, on_convert=None):
        super().__init__(parent)
        self.service = service
        item = service.get_item(item_id)
        self.item = item
        self.on_convert = on_convert
        self.setWindowTitle("记忆条目")
        self.setFixedWidth(580)
        outer = QVBoxLayout(self)
        outer.setContentsMargins(26, 24, 26, 20)
        outer.setSpacing(14)

        head = QHBoxLayout()
        head.setSpacing(12)
        head.addWidget(Badge(item.get("type", "person"), 44, 12))
        texts = QVBoxLayout()
        texts.setSpacing(3)
        texts.addWidget(label(item.get("title", "未命名"), "h2"))
        texts.addWidget(label(content.TYPES.get(item["type"], {}).get("label", ""), "tiny"))
        head.addLayout(texts, 1)
        outer.addLayout(head)

        status_map = {"training": ("训练中", "#2E9E6B", "#E8F6EF"), "reference": ("仅备查", "#6E7280", "#F1F2F5"), "archived": ("已归档", "#C08018", "#FCF2DE")}
        st_text, st_color, st_bg = status_map.get(item.get("status", ""), ("", "", ""))
        pills = QHBoxLayout()
        pills.setSpacing(6)
        pills.addWidget(Pill(st_text, st_color, st_bg))
        pills.addWidget(Pill({"long": "长期队列", "short": "短期队列", "none": "未入队"}.get(item.get("queue", ""), ""), "#5B5BD6", "#EFEFFC"))
        if item.get("status") == "training":
            pills.addWidget(Pill(f"下次复习 {due_text(item.get('due_at'))}", "#6E7280", "#F4F5F7"))
        pills.addStretch(1)
        outer.addLayout(pills)

        outer.addWidget(divider())

        details = item.get("details") or {}
        fields = content.FORM_FIELDS.get(item["type"], [])
        for key, title, *_ in fields:
            if key == "title" or (item["type"] == "person" and key == "name"):
                continue
            value = details.get(key)
            if key == "steps":
                continue
            if not value:
                continue
            block = QVBoxLayout()
            block.setSpacing(3)
            block.addWidget(label(title, "tiny"))
            block.addWidget(label(str(value), "body", wrap=True))
            outer.addLayout(block)

        photos = details.get("photos") or []
        if photos:
            pix = QPixmap(photos[0])
            if not pix.isNull():
                preview = QLabel()
                preview.setPixmap(
                    pix.scaled(
                        360,
                        220,
                        Qt.AspectRatioMode.KeepAspectRatio,
                        Qt.TransformationMode.SmoothTransformation,
                    )
                )
                outer.addWidget(preview, 0, Qt.AlignmentFlag.AlignLeft)

        if item["type"] == "process":
            steps = details.get("steps") or []
            outer.addWidget(label("步骤", "tiny"))
            for idx, step in enumerate(steps, 1):
                text = step.get("text") if isinstance(step, dict) else str(step)
                purpose = step.get("purpose") if isinstance(step, dict) else ""
                line = label(f"{idx}. {text}" + (f"　·　{purpose}" if purpose else ""), "body", wrap=True)
                outer.addWidget(line)

        if item.get("clues"):
            outer.addWidget(label("提取线索", "tiny"))
            for clue in item["clues"]:
                outer.addWidget(label(f"· {clue}", "body", wrap=True))

        if item.get("peg_group_id"):
            group = service.get_group(item["peg_group_id"])
            peg = service.get_peg(item["peg_id"]) if item.get("peg_id") else {}
            bind = group.get("name", "")
            if peg:
                bind += f" / {peg.get('label', '')}"
            outer.addWidget(label("地点桩绑定", "tiny"))
            outer.addWidget(label(bind, "body"))

        last = service.last_review_for(item_id)
        if last:
            outer.addWidget(divider())
            row = QHBoxLayout()
            row.setSpacing(8)
            row.addWidget(RatingPill(last["rating"]))
            row.addWidget(label(f"{human_time(last['ts'])} · {content.MODE_LABELS.get(last['mode'], last['mode'])}", "tiny"))
            row.addStretch(1)
            outer.addLayout(row)

        outer.addStretch(1)
        actions = QHBoxLayout()
        actions.addStretch(1)
        if self.on_convert and item.get("status") != "training":
            convert = button("转为训练条目", "soft")
            convert.clicked.connect(self._convert)
            actions.addWidget(convert)
        close = button("关闭", "primary")
        close.clicked.connect(self.accept)
        actions.addWidget(close)
        outer.addLayout(actions)

    def _convert(self):
        if self.on_convert:
            self.accept()
            self.on_convert(self.item["id"])


class ReviewDetailDialog(QDialog):
    def __init__(self, service, review: dict, parent=None):
        super().__init__(parent)
        self.setWindowTitle("训练记录")
        self.setFixedWidth(560)
        lay = QVBoxLayout(self)
        lay.setContentsMargins(26, 24, 26, 20)
        lay.setSpacing(12)

        lay.addWidget(label(review.get("title", "训练记录"), "h2"))
        row = QHBoxLayout()
        row.setSpacing(8)
        row.addWidget(RatingPill(review.get("rating", "")))
        row.addWidget(label(f"{human_time(review.get('ts'))} · {content.MODE_LABELS.get(review.get('mode'), review.get('mode', ''))}", "tiny"))
        row.addStretch(1)
        lay.addLayout(row)
        lay.addWidget(divider())

        if review.get("answer_text"):
            lay.addWidget(label("当时的作答", "tiny"))
            lay.addWidget(label(review["answer_text"], "body", wrap=True))

        tag = content.ERROR_TAG_LABELS.get(review.get("error_tag", ""))
        if tag:
            lay.addWidget(label("失败归因", "tiny"))
            lay.addWidget(Pill(tag, "#C08018", "#FCF2DE"))

        recode = service.recode_for_review(review["id"]) if review.get("id") else None
        if recode:
            lay.addWidget(divider())
            lay.addWidget(label("复盘与重编码", "h3"))
            for title, key in [("当时依靠什么线索？", "q1"), ("线索为什么失效？", "q2"), ("如何优化？", "q3")]:
                if recode.get(key):
                    lay.addWidget(label(title, "tiny"))
                    lay.addWidget(label(recode[key], "body", wrap=True))
            lay.addWidget(
                Pill("已重编码" if recode.get("action") == "recode" else "标记为薄弱条目", "#5B5BD6", "#EFEFFC")
            )
        else:
            lay.addWidget(label("这条记录没有进入复盘页。", "muted"))

        lay.addStretch(1)
        close = button("关闭", "primary")
        close.clicked.connect(self.accept)
        bottom = QHBoxLayout()
        bottom.addStretch(1)
        bottom.addWidget(close)
        lay.addLayout(bottom)
