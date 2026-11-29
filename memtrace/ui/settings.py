"""设置：数据管理、训练偏好、算法参数与隐私。"""

from __future__ import annotations

from datetime import datetime
from pathlib import Path

from PySide6.QtCore import Qt
from PySide6.QtWidgets import (
    QCheckBox,
    QDoubleSpinBox,
    QFileDialog,
    QHBoxLayout,
    QMessageBox,
    QSpinBox,
    QVBoxLayout,
    QWidget,
)

from .widgets import Card, ScrollPage, button, divider, label, page_header


class SettingsPage(ScrollPage):
    def __init__(self, service, navigate, parent=None, restart_onboarding=None):
        super().__init__(parent)
        self.service = service
        self.navigate = navigate
        self.restart_onboarding = restart_onboarding
        self._built = False

    def on_show(self, **_):
        while self.body.count():
            item = self.body.takeAt(0)
            if item.widget():
                widget = item.widget()
                widget.setParent(None)
                widget.deleteLater()
            elif item.layout():
                self._clear_layout(item.layout())
        self.body.addWidget(page_header("设置", "数据默认保存在本机。人脸与场地照片不会上传。"))

        self.status_label = label("", "tiny")
        self.status_label.setStyleSheet("color:#2E9E6B; font-size:12px;")
        self.body.addWidget(self.status_label)

        self.body.addWidget(self._data_card())
        self.body.addWidget(self._pref_card())
        self.body.addWidget(self._algo_card())
        self.body.addWidget(self._privacy_card())
        self.body.addStretch(1)

    def _clear_layout(self, layout) -> None:
        while layout.count():
            item = layout.takeAt(0)
            if item.widget():
                widget = item.widget()
                widget.setParent(None)
                widget.deleteLater()
            elif item.layout():
                self._clear_layout(item.layout())

    def _row(self, title: str, desc: str, control: QWidget) -> QWidget:
        holder = QWidget()
        holder.setMinimumHeight(48)
        lay = QHBoxLayout(holder)
        lay.setContentsMargins(0, 4, 0, 4)
        lay.setSpacing(16)
        texts = QVBoxLayout()
        texts.setSpacing(2)
        texts.addWidget(label(title, "body"))
        if desc:
            texts.addWidget(label(desc, "tiny"))
        lay.addLayout(texts, 1)
        control.setFixedWidth(150)
        lay.addWidget(control, 0, Qt.AlignmentFlag.AlignVCenter)
        return holder

    def _data_card(self) -> QWidget:
        card = Card(padding=22, spacing=10)
        card.layout.addWidget(label("数据管理", "h3"))
        card.layout.addWidget(
            label("导出为可迁移的标准 JSON；导入会覆盖当前全部本地数据。", "muted", wrap=True)
        )
        row = QHBoxLayout()
        row.setSpacing(8)
        export = button("导出备份", "soft")
        export.clicked.connect(self._export)
        import_btn = button("导入备份", "")
        import_btn.clicked.connect(self._import)
        csv_btn = button("导出 CSV", "soft")
        csv_btn.clicked.connect(self._export_csv)
        clear = button("清空全部数据", "danger")
        clear.clicked.connect(self._clear)
        row.addWidget(export)
        row.addWidget(import_btn)
        row.addWidget(csv_btn)
        row.addStretch(1)
        row.addWidget(clear)
        card.layout.addLayout(row)
        return card

    def _pref_card(self) -> QWidget:
        card = Card(padding=22, spacing=6)
        card.layout.addWidget(label("训练偏好", "h3"))

        self.daily_limit = QSpinBox()
        self.daily_limit.setRange(5, 200)
        self.daily_limit.setValue(self.service.db.get_int_setting("daily_limit", 30))
        self.daily_limit.setSuffix(" 条 / 天")
        self.daily_limit.valueChanged.connect(self._save)

        self.queue_size = QSpinBox()
        self.queue_size.setRange(5, 60)
        self.queue_size.setValue(self.service.db.get_int_setting("queue_size", 20))
        self.queue_size.setSuffix(" 题 / 次")
        self.queue_size.valueChanged.connect(self._save)

        self.per_question = QSpinBox()
        self.per_question.setRange(0, 600)
        self.per_question.setValue(self.service.db.get_int_setting("per_question_seconds", 0))
        self.per_question.setSuffix(" 秒")
        self.per_question.setSpecialValueText("不限时")
        self.per_question.valueChanged.connect(self._save)

        self.reminder = QCheckBox("开启训练提醒")
        self.reminder.setChecked(self.service.db.get_setting("reminder", "1") == "1")
        self.reminder.stateChanged.connect(self._save)

        card.layout.addWidget(self._row("每日训练上限", "达到上限后，今日队列将不再新增训练。", self.daily_limit))
        card.layout.addWidget(self._row("单次训练题量", "每次训练最多加载的题目数，避免一次练太久。", self.queue_size))
        card.layout.addWidget(self._row("单题作答时长", "设为 0 表示不限时；超时会自动展示答案。", self.per_question))
        card.layout.addWidget(self._row("训练提醒", "V1.0 仅在应用内提示，不发送系统通知。", self.reminder))
        return card

    def _algo_card(self) -> QWidget:
        card = Card(padding=22, spacing=6)
        card.layout.addWidget(label("算法参数", "h3"))
        card.layout.addWidget(
            label("调整后立即生效，只影响后续调度，不会改写历史记录。", "tiny", wrap=True)
        )
        self.short_rounds = QSpinBox()
        self.short_rounds.setRange(1, 10)
        self.short_rounds.setValue(self.service.db.get_int_setting("short_rounds", 3))
        self.short_rounds.setSuffix(" 轮")
        self.short_rounds.valueChanged.connect(self._save)

        self.multiplier = QDoubleSpinBox()
        self.multiplier.setRange(0.5, 2.0)
        self.multiplier.setSingleStep(0.1)
        self.multiplier.setDecimals(1)
        self.multiplier.setValue(self.service.db.get_float_setting("long_multiplier", 1.0))
        self.multiplier.setSuffix(" ×")
        self.multiplier.valueChanged.connect(self._save)

        card.layout.addWidget(self._row("短期队列复习轮次", "短期情景信息完成这些轮次后自动归档，不再出现。", self.short_rounds))
        card.layout.addWidget(self._row("长期队列间隔倍率", "顺利提取时，复习间隔会乘以该倍率。", self.multiplier))
        card.layout.addWidget(divider())
        card.layout.addWidget(
            label(
                "调度规则：顺利提取大幅拉长间隔，模糊小幅拉长，提取失败大幅缩短。模糊与失败都会被引导进入复盘重编码。",
                "muted",
                wrap=True,
            )
        )
        return card

    def _privacy_card(self) -> QWidget:
        card = Card(padding=22, spacing=8)
        card.layout.addWidget(label("隐私与云端备份", "h3"))
        self.cloud = QCheckBox("启用云端备份（V1.0 仅保留开关，不会上传）")
        self.cloud.setChecked(self.service.db.get_setting("cloud_backup", "0") == "1")
        self.cloud.stateChanged.connect(self._save)
        card.layout.addWidget(self.cloud)
        card.layout.addWidget(
            label(
                "· 人脸照片、场地照片与全部训练数据只保存在本机 SQLite 与本地图片目录。\n"
                "· 应用不会联网上传任何内容；导出与导入都由你手动选择文件。\n"
                "· 导出备份（JSON）会把照片内嵌进文件，单个文件即可完整迁移到新设备，或导入手机端。",
                "muted",
                wrap=True,
            )
        )
        return card

    # ------------------------------------------------------------------
    def _save(self, *_):
        self.service.db.set_setting("daily_limit", str(self.daily_limit.value()))
        self.service.db.set_setting("queue_size", str(self.queue_size.value()))
        self.service.db.set_setting("per_question_seconds", str(self.per_question.value()))
        self.service.db.set_setting("reminder", "1" if self.reminder.isChecked() else "0")
        self.service.db.set_setting("short_rounds", str(self.short_rounds.value()))
        self.service.db.set_setting("long_multiplier", str(self.multiplier.value()))
        self.service.db.set_setting("cloud_backup", "1" if self.cloud.isChecked() else "0")
        self.status_label.setText("设置已保存")
        self.status_label.setStyleSheet("color:#2E9E6B; font-size:12px;")

    def _export(self):
        default = str(Path.home() / f"memtrace-backup-{datetime.now():%Y%m%d-%H%M}.json")
        path, _ = QFileDialog.getSaveFileName(self, "导出备份", default, "JSON (*.json)")
        if not path:
            return
        try:
            self.service.export_to_file(path)
        except OSError as exc:
            QMessageBox.warning(self, "导出失败", str(exc))
            return
        self.status_label.setText(f"已导出到 {path}")
        self.status_label.setStyleSheet("color:#2E9E6B; font-size:12px;")

    def _export_csv(self):
        default = str(Path.home() / f"memtrace-items-{datetime.now():%Y%m%d-%H%M}.csv")
        path, _ = QFileDialog.getSaveFileName(self, "导出 CSV 表格", default, "CSV (*.csv)")
        if not path:
            return
        try:
            self.service.export_csv(path)
        except OSError as exc:
            QMessageBox.warning(self, "导出失败", str(exc))
            return
        self.status_label.setText(f"CSV 已导出到 {path}")
        self.status_label.setStyleSheet("color:#2E9E6B; font-size:12px;")

    def _import(self):
        path, _ = QFileDialog.getOpenFileName(self, "导入备份", "", "JSON (*.json)")
        if not path:
            return
        answer = QMessageBox.question(
            self,
            "导入备份",
            "导入会覆盖当前全部本地数据，确定继续吗？",
        )
        if answer != QMessageBox.StandardButton.Yes:
            return
        ok, message = self.service.import_from_file(path)
        if not ok:
            QMessageBox.warning(self, "导入失败", message)
            return
        QMessageBox.information(self, "导入完成", "备份已恢复，即将返回首页。")
        self.navigate("dashboard")

    def _clear(self):
        answer = QMessageBox.warning(
            self,
            "清空全部数据",
            "这会删除所有记忆条目、地点桩、训练记录与学习进度，且无法撤销。\n确定清空吗？",
            QMessageBox.StandardButton.Yes | QMessageBox.StandardButton.No,
            QMessageBox.StandardButton.No,
        )
        if answer != QMessageBox.StandardButton.Yes:
            return
        self.service.clear_all()
        if self.restart_onboarding:
            self.restart_onboarding()
