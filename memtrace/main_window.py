"""主窗口：侧边导航与页面容器。"""

from __future__ import annotations

from PySide6.QtCore import QEvent, Qt
from PySide6.QtGui import QGuiApplication
from PySide6.QtWidgets import (
    QButtonGroup,
    QDialog,
    QFrame,
    QHBoxLayout,
    QLabel,
    QMainWindow,
    QStackedWidget,
    QVBoxLayout,
    QWidget,
)

from .ui.courses import CoursesPage
from .ui.dashboard import DashboardPage
from .ui.insights import InsightsPage
from .ui.library import LibraryPage
from .ui.onboarding import OnboardingDialog
from .ui.pegs import PegsPage
from .ui.settings import SettingsPage
from .ui.training import TrainingPage
from .ui.wizard import WizardPage
from .ui.widgets import button


NAV_GROUPS = [
    (
        "训练",
        [
            ("dashboard", "今日概览"),
            ("training", "训练中心"),
            ("wizard", "录入记忆"),
        ],
    ),
    (
        "资料",
        [
            ("pegs", "地点桩库"),
            ("library", "素材库"),
            ("insights", "能力诊断"),
        ],
    ),
    (
        "成长",
        [
            ("courses", "学习微课"),
        ],
    ),
]


class MainWindow(QMainWindow):
    def __init__(self, service):
        super().__init__()
        self.service = service
        self.setWindowTitle("忆迹 MemTrace")
        self.resize(1400, 880)
        self.setMinimumSize(1180, 760)
        self._fit_to_screen()

        root = QWidget()
        root.setObjectName("Root")
        root.setStyleSheet("QWidget#Root { background: #F5F6F8; }")
        self.setCentralWidget(root)
        lay = QHBoxLayout(root)
        lay.setContentsMargins(0, 0, 0, 0)
        lay.setSpacing(0)

        lay.addWidget(self._build_sidebar())

        self.stack = QStackedWidget()
        self.stack.setObjectName("Content")
        lay.addWidget(self.stack, 1)

        self.pages: dict[str, QWidget] = {}
        self._register_pages()
        self.navigate("dashboard")

    def _fit_to_screen(self) -> None:
        """按屏幕可用区域调整初始尺寸，避免底部操作栏落到屏幕外。"""
        screen = QGuiApplication.primaryScreen()
        if screen is None:
            return
        avail = screen.availableGeometry()
        width = max(900, min(1400, avail.width() - 40))
        height = max(600, min(880, avail.height() - 60))
        self.resize(width, height)
        self.setMinimumSize(min(1180, width), min(760, height))

    # ------------------------------------------------------------------
    def _build_sidebar(self) -> QWidget:
        sidebar = QWidget()
        sidebar.setObjectName("Sidebar")
        sidebar.setFixedWidth(232)
        lay = QVBoxLayout(sidebar)
        lay.setContentsMargins(0, 0, 0, 18)
        lay.setSpacing(0)

        brand = QWidget()
        brand_lay = QHBoxLayout(brand)
        brand_lay.setContentsMargins(20, 24, 18, 22)
        brand_lay.setSpacing(11)
        mark = QLabel("忆")
        mark.setFixedSize(36, 36)
        mark.setAlignment(Qt.AlignmentFlag.AlignCenter)
        mark.setStyleSheet(
            "background: qlineargradient(x1:0,y1:0,x2:1,y2:1, stop:0 #6C63E8, stop:1 #9B8BF5);"
            "color:#FFFFFF; border-radius:10px; font-size:17px; font-weight:700;"
        )
        brand_lay.addWidget(mark)
        texts = QVBoxLayout()
        texts.setSpacing(0)
        name = QLabel("忆迹")
        name.setStyleSheet("color:#FFFFFF; font-size:16px; font-weight:700;")
        sub = QLabel("MEMTRACE")
        sub.setStyleSheet("color:#6F7285; font-size:9px; letter-spacing:1.5px;")
        texts.addWidget(name)
        texts.addWidget(sub)
        brand_lay.addLayout(texts, 1)
        lay.addWidget(brand)

        self.nav_group = QButtonGroup(self)
        self.nav_group.setExclusive(True)
        self.nav_buttons = {}

        for section, items in NAV_GROUPS:
            heading = QLabel(section)
            heading.setStyleSheet(
                "color:#5C5F70; font-size:10px; font-weight:600; padding: 14px 22px 6px 22px; letter-spacing:1px;"
            )
            lay.addWidget(heading)
            for key, text in items:
                btn = button(text, "nav")
                btn.setCheckable(True)
                btn.setMinimumHeight(39)
                btn.clicked.connect(lambda _=False, k=key: self.navigate(k))
                self.nav_group.addButton(btn)
                lay.addWidget(btn)
                self.nav_buttons[key] = btn

        lay.addStretch(1)

        settings_btn = button("设置", "nav")
        settings_btn.setCheckable(True)
        settings_btn.setMinimumHeight(39)
        settings_btn.clicked.connect(lambda: self.navigate("settings"))
        self.nav_group.addButton(settings_btn)
        lay.addWidget(settings_btn)
        self.nav_buttons["settings"] = settings_btn

        line = QFrame()
        line.setFixedHeight(1)
        line.setStyleSheet("background:#23242E; margin: 8px 18px;")
        lay.addWidget(line)

        profile = QFrame()
        profile.setCursor(Qt.CursorShape.PointingHandCursor)
        profile.setStyleSheet("QFrame{background:#1B1C24; border-radius:10px;} QLabel{background:transparent;}")
        p_lay = QHBoxLayout(profile)
        p_lay.setContentsMargins(10, 9, 10, 9)
        p_lay.setSpacing(9)
        avatar = QLabel("")
        avatar.setFixedSize(28, 28)
        avatar.setAlignment(Qt.AlignmentFlag.AlignCenter)
        avatar.setStyleSheet("background:#2E2F45; color:#B7B2F5; border-radius:14px; font-weight:700;")
        p_lay.addWidget(avatar)
        p_texts = QVBoxLayout()
        p_texts.setSpacing(0)
        self.profile_name = QLabel("")
        self.profile_name.setStyleSheet("color:#E6E6EE; font-size:12px; font-weight:600;")
        p_texts.addWidget(self.profile_name)
        storage = QLabel("本地空间 · 仅此设备")
        storage.setStyleSheet("color:#6F7285; font-size:9px;")
        p_texts.addWidget(storage)
        p_lay.addLayout(p_texts, 1)
        self.profile_card = profile
        profile.installEventFilter(self)
        wrap = QWidget()
        wrap_lay = QVBoxLayout(wrap)
        wrap_lay.setContentsMargins(14, 0, 14, 0)
        wrap_lay.addWidget(profile)
        lay.addWidget(wrap)
        self.avatar_label = avatar
        self._refresh_profile()
        return sidebar

    def _refresh_profile(self) -> None:
        profile = self.service.profile() or {}
        name = profile.get("name") or "我"
        self.profile_name.setText(name)
        self.avatar_label.setText(name[:1])

    def eventFilter(self, obj, event):  # noqa: N802
        if obj is getattr(self, "profile_card", None) and event.type() == QEvent.Type.MouseButtonRelease:
            self.navigate("settings")
            return True
        return super().eventFilter(obj, event)

    def _register_pages(self) -> None:
        self.pages = {
            "dashboard": DashboardPage(self.service, self.navigate),
            "wizard": WizardPage(self.service, self.navigate),
            "pegs": PegsPage(self.service, self.navigate),
            "training": TrainingPage(self.service, self.navigate),
            "insights": InsightsPage(self.service, self.navigate),
            "library": LibraryPage(self.service, self.navigate),
            "courses": CoursesPage(self.service, self.navigate),
            "settings": SettingsPage(self.service, self.navigate, restart_onboarding=self._restart_onboarding),
        }
        for page in self.pages.values():
            self.stack.addWidget(page)

    def navigate(self, key: str, **kwargs) -> None:
        if key not in self.pages:
            key = "dashboard"
        page = self.pages[key]
        self.stack.setCurrentWidget(page)
        if hasattr(page, "on_show"):
            page.on_show(**kwargs)
        if key in self.nav_buttons:
            self.nav_buttons[key].setChecked(True)
        self._refresh_profile()

    def _restart_onboarding(self) -> None:
        dialog = OnboardingDialog(self.service, self)
        if dialog.exec() == QDialog.DialogCode.Accepted:
            self._refresh_profile()
            self.navigate("dashboard")
        else:
            self.close()

    def closeEvent(self, event):  # noqa: N802
        self.service.db.close()
        super().closeEvent(event)
