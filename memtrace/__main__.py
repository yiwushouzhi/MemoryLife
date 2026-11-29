"""忆迹 MemTrace 启动入口。"""

from __future__ import annotations

import argparse
import sys

from PySide6.QtGui import QFont
from PySide6.QtWidgets import QApplication, QDialog

from .demo import seed_demo
from .services import Service
from .main_window import MainWindow
from .ui.onboarding import OnboardingDialog
from .ui.theme import QSS


def main() -> int:
    parser = argparse.ArgumentParser(description="忆迹 MemTrace")
    parser.add_argument("--demo", action="store_true", help="载入示例数据后启动")
    args = parser.parse_args()

    app = QApplication(sys.argv)
    app.setApplicationName("忆迹 MemTrace")
    app.setOrganizationName("MemTrace")
    app.setStyle("Fusion")
    app.setStyleSheet(QSS)
    app.setFont(QFont("Noto Sans CJK SC", 10))

    service = Service()
    if args.demo:
        seed_demo(service)

    if not service.is_onboarded():
        dialog = OnboardingDialog(service)
        if dialog.exec() != QDialog.DialogCode.Accepted:
            return 0

    window = MainWindow(service)
    window.show()
    return app.exec()


if __name__ == "__main__":
    sys.exit(main())
