"""design_tokens.py — Streamlit / Python 侧唯一 Design Token 源。

与 design-tokens.css 严格一一对应，规范依据：DESIGN.md。
禁止在业务代码中直接书写间距、圆角、字号、控件高度和图表高度表外数值。
"""

from pathlib import Path
from typing import Dict, Any

ROOT = Path(__file__).resolve().parent
CSS_PATH = ROOT / "design-tokens.css"

# ---------- 间距刻度（4px 基线，唯一合法集合） ----------
SPACE: Dict[str, int] = {
    "0": 0, "1": 4, "2": 8, "3": 12, "4": 16,
    "5": 20, "6": 24, "7": 32, "8": 48, "9": 64,
}
SPACING_VALUES = frozenset(SPACE.values())

# ---------- 圆角（唯一合法集合） ----------
RADIUS: Dict[str, int] = {
    "none": 0, "xs": 2, "sm": 4, "base": 6, "lg": 8,
}
RADIUS_VALUES = frozenset(RADIUS.values())

# ---------- 字号 / 行高（唯一合法集合） ----------
FONT_SIZE: Dict[str, int] = {
    "sm": 12, "body": 14, "h3": 16, "h2": 20, "h1": 24, "metric": 24,
}
FONT_SIZE_VALUES = frozenset(FONT_SIZE.values())
LINE_HEIGHT: Dict[str, int] = {
    "sm": 20, "body": 22, "h3": 24, "h2": 28, "h1": 32, "metric": 32,
}

# ---------- 控件与组件尺寸 ----------
CONTROL_HEIGHT: Dict[str, int] = {"sm": 24, "default": 32, "lg": 40, "touch_min": 44}
TABLE_ROW_HEIGHT = 40
METRIC_CARD_MIN_HEIGHT = 96
TEXTAREA_HEIGHT = 240
BORDER_WIDTH = 1

# ---------- 栅格与布局（Ant Design 24 栅格） ----------
GRID_COLUMNS = 24
LAYOUT_MAX_WIDTH = 1440
SIDEBAR_WIDTH = 280
CONTENT_PADDING_X = {"mobile": 16, "desktop": 24}
CONTENT_PADDING_Y = {"mobile": 12, "desktop": 16}
GRID_GUTTER = {"small": 16, "large": 24}
CARD_PADDING = {"mobile": 16, "desktop": 24}

# 图表容器高度：与 pyecharts InitOpts(height=...) 必须一致，禁止 520/440 混用
CHART_HEIGHT = {"xs": 320, "sm": 360, "md": 400, "lg": 440, "xl": 440, "xxl": 440}
CHART_HEIGHT_DEFAULT = CHART_HEIGHT["lg"]

# ---------- 断点（Ant Design 5，唯一断点表） ----------
BREAKPOINTS: Dict[str, int] = {
    "xs": 0, "sm": 576, "md": 768, "lg": 992, "xl": 1200, "xxl": 1600, "xxxl": 1920,
}

# ---------- 颜色（Ant Design 5 默认亮色系） ----------
COLOR: Dict[str, str] = {
    "primary": "#1677FF",
    "primary_hover": "#4096FF",
    "primary_active": "#0958D9",
    "primary_bg": "#E6F4FF",
    "text": "#1F1F1F",
    "text_secondary": "#595959",
    "text_tertiary": "#8C8C8C",
    "border": "#D9D9D9",
    "border_secondary": "#F0F0F0",
    "bg_layout": "#F5F5F5",
    "bg_container": "#FFFFFF",
    "bg_subtle": "#FAFAFA",
    "success": "#52C41A",
    "warning": "#FAAD14",
    "error": "#FF4D4F",
    "info": "#1677FF",
}

# 图表分类色板（9 种图型共用，来自 Ant 预设色）
CHART_PALETTE = [
    "#1677FF", "#52C41A", "#FAAD14", "#FF4D4F", "#722ED1",
    "#13C2C2", "#EB2F96", "#FA8C16", "#2F54EB", "#A0D911",
]


def streamlit_theme() -> Dict[str, Any]:
    """返回与 design-tokens.css 一致的 .streamlit/config.toml [theme] 配置。"""
    return {
        "primaryColor": COLOR["primary"],
        "backgroundColor": COLOR["bg_layout"],
        "secondaryBackgroundColor": COLOR["bg_container"],
        "textColor": COLOR["text"],
        "font": "sans serif",
    }


def inject_design_tokens() -> None:
    """将 design-tokens.css 注入当前 Streamlit 页面。新建/修改页面时须在开头调用。"""
    import streamlit as st

    css = CSS_PATH.read_text(encoding="utf-8")
    st.markdown(f"<style>{css}</style>", unsafe_allow_html=True)


def chart_init_opts(width: str = "100%", height: int | None = None):
    """生成与容器高度严格一致的 pyecharts InitOpts。"""
    from pyecharts import options as opts

    return opts.InitOpts(
        theme="light",
        width=width,
        height=f"{height or CHART_HEIGHT_DEFAULT}px",
        bg_color=COLOR["bg_container"],
        js_host="",
    )


def assert_token_compliance(spacing=None, radius=None, font_size=None) -> None:
    """开发期断言：拦截表外数值。"""
    for name, values, allowed in (
        ("spacing", spacing or (), SPACING_VALUES),
        ("radius", radius or (), RADIUS_VALUES),
        ("font_size", font_size or (), FONT_SIZE_VALUES),
    ):
        bad = [v for v in values if v not in allowed]
        if bad:
            raise ValueError(f"Token 违规：{name} 含表外数值 {bad}，合法集合为 {sorted(allowed)}")
