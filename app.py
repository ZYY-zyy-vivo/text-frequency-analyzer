"""文章 URL 文本采集与词频可视化分析（Token 合规版）

规范依据：DESIGN.md / design-tokens.css / design_tokens.py
变更要点：
  1. 页面开头注入统一 Design Tokens（inject_design_tokens）
  2. pyecharts 图表高度改用 chart_init_opts()，与 st.iframe 容器严格一致，消除 520/440 裁切
  3. 图表配色统一使用 CHART_PALETTE（Ant Design 5 色板）
  4. text_area 高度改用 TEXTAREA_HEIGHT Token
  5. 4 KPI / 双列排名表由 design-tokens.css 媒体查询自动响应式重排
"""

import re
import requests
import jieba
import streamlit as st
from bs4 import BeautifulSoup
from collections import Counter
from pyecharts import options as opts
from pyecharts.charts import WordCloud, Bar, Line, Pie, Scatter, Funnel, Radar

from design_tokens import (
    CHART_HEIGHT,
    CHART_PALETTE,
    TEXTAREA_HEIGHT,
    chart_init_opts,
    inject_design_tokens,
)

st.set_page_config(page_title="文章词频可视化分析系统", page_icon="📊", layout="wide")
inject_design_tokens()  # 必须先注入统一 Token

DEFAULT_URL = "https://docs.python.org/zh-cn/3/tutorial/introduction.html"
HEADERS = {
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
                  "(KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36"
}

CHART_TYPES = [
    "词云图", "柱状图", "条形图", "折线图", "饼图",
    "玫瑰图", "散点图", "漏斗图", "雷达图"
]


@st.cache_data(show_spinner="正在采集文章并进行分词统计...")
def fetch_and_count(url: str):
    """请求 URL 抓取正文，清洗文本后分词并统计词频。"""
    r = requests.get(url, headers=HEADERS, timeout=15)
    r.raise_for_status()
    try:
        html = r.content.decode("utf-8")
    except UnicodeDecodeError:
        html = r.content.decode(r.apparent_encoding or "gbk", errors="replace")

    soup = BeautifulSoup(html, "html.parser")
    body = soup.find("body") or soup
    for tag in body.find_all(["script", "style", "nav", "header", "footer"]):
        tag.decompose()
    raw_text = body.get_text(separator="\n", strip=True)

    # 正则表达式去除 HTML 标签与标点符号
    clean = re.sub(r"<[^>]+>", "", raw_text)
    clean = re.sub(r"[^\u4e00-\u9fa5a-zA-Z0-9\s]", "", clean)

    words = [w for w in jieba.lcut(clean) if w.strip()]
    return raw_text, Counter(words)


def _apply_palette(chart):
    """为图表应用统一色板 Token。"""
    try:
        chart.set_colors(CHART_PALETTE)
    except AttributeError:
        pass
    return chart


def build_chart(chart_type: str, data: list, max_freq: int):
    """根据所选图型构建 pyecharts 图表，data 为 (词, 词频) 列表。

    高度统一由 chart_init_opts() 提供，与 st.iframe 容器高度一致。
    """
    words = [w for w, _ in data]
    freqs = [c for _, c in data]
    init_opts = chart_init_opts()  # 440px，与 CHART_HEIGHT['lg'] 一致

    if chart_type == "词云图":
        return _apply_palette(
            WordCloud(init_opts=init_opts)
            .add("", data, word_size_range=[25, 120], shape="circle")
            .set_global_opts(title_opts=opts.TitleOpts(title="词频词云图"))
        )

    if chart_type == "柱状图":
        return _apply_palette(
            Bar(init_opts=init_opts)
            .add_xaxis(words).add_yaxis("词频", freqs)
            .set_global_opts(title_opts=opts.TitleOpts(title="词频柱状图"),
                             xaxis_opts=opts.AxisOpts(axislabel_opts=opts.LabelOpts(rotate=45)))
        )

    if chart_type == "条形图":
        return _apply_palette(
            Bar(init_opts=init_opts)
            .add_xaxis(words).add_yaxis("词频", freqs)
            .reversal_axis()
            .set_series_opts(label_opts=opts.LabelOpts(position="right"))
            .set_global_opts(title_opts=opts.TitleOpts(title="词频条形图"))
        )

    if chart_type == "折线图":
        return _apply_palette(
            Line(init_opts=init_opts)
            .add_xaxis(words).add_yaxis("词频", freqs, is_smooth=True)
            .set_global_opts(title_opts=opts.TitleOpts(title="词频折线图"),
                             xaxis_opts=opts.AxisOpts(axislabel_opts=opts.LabelOpts(rotate=45)))
        )

    if chart_type == "饼图":
        return _apply_palette(
            Pie(init_opts=init_opts)
            .add("", data, radius=["30%", "70%"])
            .set_global_opts(title_opts=opts.TitleOpts(title="词频饼图"))
            .set_series_opts(label_opts=opts.LabelOpts(formatter="{b}: {c} ({d}%)"))
        )

    if chart_type == "玫瑰图":
        return _apply_palette(
            Pie(init_opts=init_opts)
            .add("", data, radius=["20%", "75%"], rosetype="area")
            .set_global_opts(title_opts=opts.TitleOpts(title="词频玫瑰图"))
        )

    if chart_type == "散点图":
        return _apply_palette(
            Scatter(init_opts=init_opts)
            .add_xaxis(words).add_yaxis("词频", freqs)
            .set_global_opts(title_opts=opts.TitleOpts(title="词频散点图"),
                             xaxis_opts=opts.AxisOpts(axislabel_opts=opts.LabelOpts(rotate=45)))
        )

    if chart_type == "漏斗图":
        return _apply_palette(
            Funnel(init_opts=init_opts)
            .add("", sorted(data, key=lambda x: -x[1]))
            .set_global_opts(title_opts=opts.TitleOpts(title="词频漏斗图"))
        )

    # 雷达图
    indicators = [opts.RadarIndicatorItem(name=w, max_=max_freq) for w, _ in data]
    return _apply_palette(
        Radar(init_opts=init_opts)
        .add_schema(indicators)
        .add("词频", [freqs])
        .set_global_opts(title_opts=opts.TitleOpts(title="词频雷达图"))
    )


CDN_ECHARTS = "https://cdn.jsdelivr.net/npm/echarts@5.5.0/dist/echarts.min.js"
CDN_WORDCLOUD = "https://cdn.jsdelivr.net/npm/echarts-wordcloud@2.1.0/dist/echarts-wordcloud.min.js"


@st.cache_data(show_spinner=False)
def _load_js(url: str) -> str:
    """服务端下载并缓存图表脚本，避免浏览器端 CDN 加载失败。"""
    return requests.get(url, timeout=20).text


def _inject_js(html: str, pattern: str, cdn_url: str) -> str:
    try:
        code = _load_js(cdn_url).replace("</script>", "<\\/script>")
        return re.sub(pattern, lambda m: "<script>" + code + "</script>", html, count=1)
    except Exception:
        return re.sub(pattern, lambda m: f'<script src="{cdn_url}"></script>', html, count=1)


def render_chart(chart):
    """内联 ECharts 脚本生成可直接渲染的 HTML，保证图表稳定显示。"""
    html = chart.render_embed()
    html = _inject_js(html, r'<script[^>]+src="[^"]*echarts-wordcloud\.min\.js"[^>]*></script>', CDN_WORDCLOUD)
    html = _inject_js(html, r'<script[^>]+src="[^"]*echarts\.min\.js"[^>]*></script>', CDN_ECHARTS)
    return html


# ---------------- 页面主体（H1 · 24px，位于顶部 leading side） ----------------
st.title("📊 文章 URL 文本采集与词频可视化分析")
st.caption("输入文章链接 → 采集文本 → 正则清洗 → jieba 分词 → 交互式图表展示")

url = st.text_input("请输入文章 URL：", value=DEFAULT_URL)

# ---------------- 侧边栏（20px 内边距由 Token 控制） ----------------
st.sidebar.markdown("### ⚙️ 图表与筛选设置")  # H3 · 16px（全页唯一 H1 保留给主标题）
chart_type = st.sidebar.selectbox("选择图型（共 9 种）", CHART_TYPES)
st.sidebar.markdown("---")

if url.strip():
    try:
        raw_text, counter = fetch_and_count(url.strip())
        max_freq = max(counter.values(), default=1)

        st.sidebar.subheader("低频词过滤")
        min_freq = st.sidebar.slider(
            "最低词频阈值（低于该值的词将被过滤）",
            min_value=1, max_value=max(2, min(max_freq, 30)),
            value=1, step=1
        )
        if st.sidebar.button("🔄 重新抓取该 URL"):
            st.cache_data.clear()
            st.rerun()

        # 先过滤低频词，再取排名前 20
        filtered = [(w, c) for w, c in counter.most_common() if c >= min_freq]
        top20 = filtered[:20]

        # 关键指标（桌面 4×1，手机 2×2）
        col1, col2, col3, col4 = st.columns(4)
        col1.metric("抓取字符数", len(raw_text))
        col2.metric("分词总数", sum(counter.values()))
        col3.metric("不同词汇数", len(counter))
        col4.metric("过滤后词汇数", len(filtered))

        # 前 20 词汇排名表（桌面双列并排，<768px 自动合并单列）
        st.subheader("词频排名前 20 的词汇")
        if top20:
            left, right = st.columns(2)
            with left:
                st.dataframe(
                    [{"排名": idx, "词汇": w, "词频": c}
                     for idx, (w, c) in enumerate(top20[:10], start=1)],
                    width="stretch", hide_index=True
                )
            with right:
                st.dataframe(
                    [{"排名": idx, "词汇": w, "词频": c}
                     for idx, (w, c) in enumerate(top20[10:], start=11)],
                    width="stretch", hide_index=True
                )
        else:
            st.warning("当前阈值下没有符合条件的词汇，请调低最低词频阈值。")

        # 图表展示（容器与 ECharts 高度共用同一 Token）
        if top20:
            st.subheader(f"当前图型：{chart_type}")
            chart = build_chart(chart_type, top20, max_freq)
            st.iframe(render_chart(chart), height=CHART_HEIGHT["lg"])

        with st.expander("查看抓取到的正文文本"):
            st.text_area("正文内容", raw_text[:10000], height=TEXTAREA_HEIGHT)

    except Exception as e:
        st.error(f"采集或分析失败：{type(e).__name__} - {e}")
        st.info("请检查 URL 是否完整（需包含 http:// 或 https://）、网站是否可访问。")
else:
    st.info("请在上方输入框中填写文章 URL。")
