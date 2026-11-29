"""全局视觉主题。"""

from __future__ import annotations

from pathlib import Path

_ASSETS = Path(__file__).resolve().parent.parent / "assets"
CHECK_ICON = (_ASSETS / "check.svg").as_posix()
CHEVRON_ICON = (_ASSETS / "chevron-down.svg").as_posix()

BG = "#F5F6F8"
CARD = "#FFFFFF"
SIDEBAR = "#141519"
INK = "#17181D"
MUTED = "#6E7280"
LINE = "#E8E9EE"
ACCENT = "#5B5BD6"
ACCENT_DARK = "#4A4AC4"
ACCENT_SOFT = "#EFEFFC"
GREEN = "#2E9E6B"
GREEN_SOFT = "#E8F6EF"
AMBER = "#C08018"
AMBER_SOFT = "#FCF2DE"
RED = "#CF4B4B"
RED_SOFT = "#FBEBEB"

QSS = f"""
* {{
    font-family: "Noto Sans CJK SC", "Microsoft YaHei UI", "PingFang SC", "Segoe UI";
    font-size: 13px;
    color: {INK};
    outline: none;
}}
QWidget {{
    background: transparent;
}}
QMainWindow, QDialog {{
    background: {BG};
}}
QWidget#Sidebar {{
    background: {SIDEBAR};
}}
QWidget#Content {{
    background: {BG};
}}
QScrollArea {{
    border: none;
    background: transparent;
}}
QScrollArea > QWidget > QWidget {{
    background: transparent;
}}

QLabel[class="h1"] {{ font-size: 27px; font-weight: 700; }}
QLabel[class="h2"] {{ font-size: 20px; font-weight: 700; }}
QLabel[class="h3"] {{ font-size: 15px; font-weight: 600; }}
QLabel[class="body"] {{ font-size: 13px; }}
QLabel[class="muted"] {{ color: {MUTED}; }}
QLabel[class="tiny"] {{ color: {MUTED}; font-size: 11px; }}
QLabel[class="mono"] {{ font-family: "JetBrains Mono", "Noto Sans Mono CJK SC", monospace; }}
QLabel[class="accent"] {{ color: {ACCENT}; }}
QLabel[class="white"] {{ color: #FFFFFF; }}
QLabel[class="heroNumber"] {{ font-size: 44px; font-weight: 700; color: #FFFFFF; }}

QFrame[class="card"] {{
    background: {CARD};
    border: 1px solid {LINE};
    border-radius: 14px;
}}
QFrame[class="soft"] {{
    background: #F7F8FA;
    border: 1px solid #EFF0F4;
    border-radius: 10px;
}}
QFrame[class="hero"] {{
    border-radius: 16px;
    background: qlineargradient(x1:0, y1:0, x2:1, y2:1,
        stop:0 #4B4BC8, stop:0.55 #5F5AD9, stop:1 #7C6BE8);
}}
QFrame[class="divider"] {{
    background: {LINE};
    border: none;
    max-height: 1px;
    min-height: 1px;
}}
QFrame[class="typeCard"] {{
    background: {CARD};
    border: 1px solid {LINE};
    border-radius: 12px;
}}
QFrame[class="typeCard"]:hover {{
    border: 1px solid #C3C3F2;
    background: #FCFCFF;
}}
QFrame[class="typeCard"][selected="true"] {{
    border: 2px solid {ACCENT};
    background: #F7F7FE;
}}
QFrame[class="clickRow"] {{
    background: transparent;
    border: none;
    border-radius: 8px;
}}
QFrame[class="clickRow"]:hover {{
    background: #F7F8FA;
}}

QPushButton {{
    background: {CARD};
    border: 1px solid #DFE1E7;
    border-radius: 9px;
    padding: 8px 14px;
    font-size: 13px;
}}
QPushButton:hover {{
    background: #F7F8FA;
    border-color: #CDD0D8;
}}
QPushButton:pressed {{
    background: #EFF0F4;
}}
QPushButton:disabled {{
    color: #ADB0B9;
    background: #F4F5F7;
    border-color: #E9EAEF;
}}
QPushButton[class="primary"] {{
    background: {ACCENT};
    border: 1px solid {ACCENT};
    color: #FFFFFF;
    font-weight: 600;
}}
QPushButton[class="primary"]:hover {{
    background: {ACCENT_DARK};
    border-color: {ACCENT_DARK};
}}
QPushButton[class="primary"]:disabled {{
    background: #C9C9EC;
    border-color: #C9C9EC;
    color: #FFFFFF;
}}
QPushButton[class="soft"] {{
    background: {ACCENT_SOFT};
    border: 1px solid {ACCENT_SOFT};
    color: {ACCENT};
    font-weight: 600;
}}
QPushButton[class="soft"]:hover {{
    background: #E4E4FA;
}}
QPushButton[class="ghost"] {{
    background: transparent;
    border: none;
    color: {MUTED};
    padding: 6px 8px;
}}
QPushButton[class="ghost"]:hover {{
    color: {INK};
    background: #F1F2F5;
}}
QPushButton[class="danger"] {{
    background: transparent;
    border: 1px solid #F0D2D2;
    color: {RED};
}}
QPushButton[class="danger"]:hover {{
    background: {RED_SOFT};
}}
QPushButton[class="white"] {{
    background: #FFFFFF;
    border: none;
    color: {ACCENT_DARK};
    font-weight: 600;
}}
QPushButton[class="white"]:hover {{
    background: #F1F0FF;
}}
QPushButton[class="nav"] {{
    background: transparent;
    border: none;
    border-left: 3px solid transparent;
    color: #A2A5B2;
    text-align: left;
    padding: 10px 16px;
    border-radius: 0px;
    font-size: 13px;
}}
QPushButton[class="nav"]:hover {{
    color: #FFFFFF;
    background: #1D1E26;
}}
QPushButton[class="nav"]:checked {{
    color: #FFFFFF;
    background: #26273A;
    border-left: 3px solid #9B8BF5;
    font-weight: 600;
}}
QPushButton[class="chip"] {{
    background: #F5F6F9;
    border: 1px solid #E8E9EE;
    border-radius: 14px;
    padding: 5px 12px;
    font-size: 12px;
    color: {MUTED};
}}
QPushButton[class="chip"]:hover {{
    border-color: {ACCENT};
    color: {ACCENT};
    background: #F8F8FE;
}}
QPushButton[class="chip"]:checked {{
    background: {ACCENT_SOFT};
    border: 1px solid {ACCENT};
    color: {ACCENT};
    font-weight: 600;
}}
QPushButton[class="segment"] {{
    background: transparent;
    border: none;
    border-radius: 7px;
    padding: 7px 14px;
    color: {MUTED};
}}
QPushButton[class="segment"]:checked {{
    background: #FFFFFF;
    color: {INK};
    font-weight: 600;
}}
QPushButton[class="ratePass"] {{
    background: {GREEN_SOFT};
    border: 1px solid #CBEBDD;
    color: {GREEN};
    font-weight: 600;
    padding: 10px 18px;
}}
QPushButton[class="ratePass"]:hover {{ background: #DCF2E7; }}
QPushButton[class="rateFuzzy"] {{
    background: {AMBER_SOFT};
    border: 1px solid #F0DFB8;
    color: {AMBER};
    font-weight: 600;
    padding: 10px 18px;
}}
QPushButton[class="rateFuzzy"]:hover {{ background: #F8EBCF; }}
QPushButton[class="rateFail"] {{
    background: {RED_SOFT};
    border: 1px solid #F2D4D4;
    color: {RED};
    font-weight: 600;
    padding: 10px 18px;
}}
QPushButton[class="rateFail"]:hover {{ background: #F7DFDF; }}

QLineEdit, QTextEdit, QPlainTextEdit, QSpinBox, QComboBox {{
    background: #FFFFFF;
    border: 1px solid #DFE1E7;
    border-radius: 8px;
    padding: 8px 10px;
    selection-background-color: {ACCENT};
    selection-color: #FFFFFF;
}}
QLineEdit:focus, QTextEdit:focus, QPlainTextEdit:focus, QSpinBox:focus, QComboBox:focus {{
    border: 1px solid {ACCENT};
}}
QLineEdit:disabled, QTextEdit:disabled {{
    background: #F5F6F8;
    color: #9B9EAA;
}}
QLineEdit[class="search"] {{
    background: #FFFFFF;
    border: 1px solid {LINE};
    border-radius: 9px;
    padding-left: 12px;
}}
QTextEdit {{
    padding: 8px;
}}
QComboBox::drop-down {{
    border: none;
    width: 26px;
}}
QComboBox::down-arrow {{
    image: url("{CHEVRON_ICON}");
    width: 10px;
    height: 6px;
}}
QComboBox QAbstractItemView {{
    background: #FFFFFF;
    border: 1px solid {LINE};
    border-radius: 8px;
    selection-background-color: {ACCENT_SOFT};
    selection-color: {INK};
    padding: 4px;
    outline: none;
}}

QProgressBar {{
    background: #ECEEF2;
    border: none;
    border-radius: 4px;
    max-height: 8px;
    min-height: 8px;
    text-align: center;
    color: transparent;
}}
QProgressBar::chunk {{
    background: {ACCENT};
    border-radius: 4px;
}}

QScrollBar:vertical {{
    background: transparent;
    width: 9px;
    margin: 2px;
}}
QScrollBar::handle:vertical {{
    background: #D5D8DF;
    border-radius: 4px;
    min-height: 30px;
}}
QScrollBar::handle:vertical:hover {{
    background: #BFC3CC;
}}
QScrollBar::add-line:vertical, QScrollBar::sub-line:vertical,
QScrollBar::add-page:vertical, QScrollBar::sub-page:vertical {{
    height: 0px;
    background: transparent;
}}
QScrollBar:horizontal {{
    background: transparent;
    height: 9px;
    margin: 2px;
}}
QScrollBar::handle:horizontal {{
    background: #D5D8DF;
    border-radius: 4px;
    min-width: 30px;
}}
QScrollBar::add-line:horizontal, QScrollBar::sub-line:horizontal,
QScrollBar::add-page:horizontal, QScrollBar::sub-page:horizontal {{
    width: 0px;
    background: transparent;
}}

QToolTip {{
    background: #1E1F26;
    color: #FFFFFF;
    border: none;
    padding: 6px 9px;
    border-radius: 6px;
}}
QCheckBox {{
    spacing: 8px;
}}
QCheckBox::indicator {{
    width: 16px;
    height: 16px;
    border: 1px solid #C9CCD5;
    border-radius: 4px;
    background: #FFFFFF;
}}
QCheckBox::indicator:hover {{
    border-color: {ACCENT};
}}
QCheckBox::indicator:checked {{
    background: {ACCENT};
    border: 1px solid {ACCENT};
    image: url("{CHECK_ICON}");
}}
QRadioButton {{
    spacing: 6px;
}}
QRadioButton::indicator {{
    width: 15px;
    height: 15px;
    border: 1px solid #C9CCD5;
    border-radius: 8px;
    background: #FFFFFF;
}}
QRadioButton::indicator:hover {{
    border-color: {ACCENT};
}}
QRadioButton::indicator:checked {{
    border: 5px solid {ACCENT};
    background: #FFFFFF;
}}
QMessageBox {{
    background: {BG};
}}
"""
