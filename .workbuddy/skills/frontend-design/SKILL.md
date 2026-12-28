---
name: frontend-design
description: 本项目前端设计规范与视觉检查闭环。每当新建或修改前端页面（HTML/CSS/Streamlit/ECharts/pyecharts）时必须先加载本 Skill：读取 DESIGN.md 与统一 Design Tokens，按 Token 实现，随后实际渲染桌面/平板/移动端截图，自动检查对齐、留白、视觉层级、Token 合规与移动端适配，发现问题自动修正并复验至零阻塞问题。触发词：前端页面、UI、样式、布局、Streamlit 页面、图表页面、视觉检查、截图验收、DESIGN.md。
---

# frontend-design — 前端设计规范与视觉验收 Skill

本 Skill 固化了「**先读规范 → 只用 Token 实现 → 真实渲染截图 → 自动检查 → 自动修正 → 复验**」的强制闭环。核心目标是杜绝随意间距/圆角/字号/尺寸，避免多套设计体系混用造成的视觉冲突。

## 0. 何时触发

- 新建、修改任何前端页面或组件（HTML / CSS / Streamlit / pyecharts / ECharts 内联页）
- 调整布局、栅格、间距、字号、配色、响应式断点
- 用户要求「做页面 / 改样式 / 检查页面 / 截图验收 / 适配手机端」

## 1. 强制流程（不可跳过任何一步）

### Step 1 — 读取规范与 Token（先读，后写代码）

按顺序读取项目根目录：

1. `DESIGN.md` — 设计体系选型、栅格/间距/对齐/层级/留白/断点规则、禁止项
2. `design-tokens.css` — CSS 变量唯一源（间距、圆角、字号、控件尺寸、颜色、栅格）
3. `design_tokens.py` — Python/Streamlit 侧常量与 `inject_design_tokens()`、`chart_init_opts()`
4. `.streamlit/config.toml` — Streamlit 主题（须与 Token 同步）

本项目选定 **Ant Design 5** 为唯一主设计体系（24 栅格、4px 刻度、576/768/992/1200/1600 断点）；其余五套规范仅吸收不冲突的布局原则，**禁止引入其它体系的断点或数值刻度**。

### Step 2 — 按 Token 实现

- 所有 `margin` / `padding` / `gap` / `border-radius` / `font-size` / `height` 只引用 Token 变量或 Python 常量。
- Streamlit 页面开头调用 `from design_tokens import inject_design_tokens; inject_design_tokens()`。
- pyecharts 图表高度必须调用 `chart_init_opts()`，与容器高度一致（当前默认 440px），禁止 `520px` / `440px` 内外不一致。
- 若现有需求不在白名单中：**先登记为新 Token 并同步 DESIGN.md / design-tokens.css / design_tokens.py / references/tokens.json**，再使用；不得就地写魔法数值。
- 允许的数值白名单见 `references/tokens.json`。

### Step 3 — 实际渲染并截图

使用无第三方依赖的 CDP 截图与合规检查脚本（Node 22 + 本机 Edge 无头模式）：

```bash
# 静态 HTML 页面
node <SKILL_DIR>/scripts/visual_check.mjs --file <页面.html> --out .design-check/<页面名>

# Streamlit 页面（先启动服务）
streamlit run app.py --server.port 8501
node <SKILL_DIR>/scripts/visual_check.mjs --url http://127.0.0.1:8501 --out .design-check/<页面名>
```

脚本自动渲染三个视口并输出截图与 `report.json`：

| 视口 | 尺寸 | 检查重点 |
| --- | --- | --- |
| desktop | 1440×900 | 24 栅格、关键线对齐、4 KPI 一行、双列排名表、留白梯度 |
| tablet | 768×1024 | md 断点、侧边栏出现、4 KPI 一行、双列表格 |
| mobile | 390×844 | 单列/2×2 重排、无横向溢出、触控目标 ≥44px、无裁切 |

### Step 4 — 人工视觉复核

打开三张 PNG（桌面/平板/手机）逐项核对 `references/visual-checklist.md`：

- **对齐**：顶部标题、输入框、卡片、表头、图表是否共享同一左右关键线；数字是否等宽右对齐
- **留白**：组内 8–16px、块间 24px、章节间 32px；不紧贴、不松散
- **视觉层级**：全页唯一 H1，24 > 20 > 16 > 14 > 12 递减，主操作与核心指标在首屏顶部/左侧
- **移动端适配**：无横向滚动、无文字裁切、无元素重叠、列正确堆叠、按钮 ≥44×44px

### Step 5 — 自动修正 + 复验

按 `report.json` 中的 `issues` 逐条修正源文件（**优先修改 Token 或布局类，不靠临时 `!important` 打补丁**），然后重跑 Step 3，直到 `summary.blocking === 0`。阻塞项包括：

`TOKEN_VIOLATION`、`HORIZONTAL_OVERFLOW`、`OFFSCREEN_ELEMENT`、`TOUCH_TARGET_TOO_SMALL`、`H1_COUNT`、`HEADING_SCALE`、`ELEMENT_OVERLAP`、`SECTION_GAP_TOO_SMALL`、`ALIGNMENT_MISMATCH`、`CHART_HEIGHT_MISMATCH`、`TEXT_CLIPPED`。

### Step 6 — 交付留证

在回复中说明：读取了哪些规范、选用了哪些 Token、修正了哪些问题、最终截图路径与 `report.json` 结果（`blocking = 0`）。

## 2. Streamlit 页面标准模板

```python
import streamlit as st
from design_tokens import inject_design_tokens, chart_init_opts, CHART_HEIGHT

st.set_page_config(page_title="...", layout="wide")
inject_design_tokens()  # 必须先注入统一 Token

st.title("页面标题")            # H1 · 24px
st.caption("说明文字")          # caption · 12px
url = st.text_input("请输入文章 URL：")

c1, c2, c3, c4 = st.columns(4)  # 桌面 4×1，手机自动重排为 2×2
c1.metric("抓取字符数", 0)

st.subheader("词频排名前 20")   # H2 · 20px
left, right = st.columns(2)     # <768px 自动合并为单列

chart = build_chart(...).with_init_opts(chart_init_opts())  # 高度与容器一致
st.iframe(render_chart(chart), height=CHART_HEIGHT["lg"])
```

## 3. 常见违规与标准修法

| 违规 | 错误写法 | 标准修法 |
| --- | --- | --- |
| 表外间距 | `margin: 18px; padding: 10px` | `margin: var(--space-4); padding: var(--space-3)` |
| 表外字号 | `font-size: 15px` | `font-size: var(--font-size-body)` |
| 混用体系圆角 | `border-radius: 12px` | `border-radius: var(--radius-lg)`（8px） |
| 硬编码图表高度 | `height="520px"` + `iframe height=440` | `chart_init_opts()` + `CHART_HEIGHT` |
| 手机端 4 列挤压 | `st.columns(4)` 无媒体查询 | 使用 `design-tokens.css` 中的 `<768px` 重排规则 |
| 用分隔线代替留白 | 每段之间 `<hr>` | 用 `--space-6` / `--space-7` 分组 |

## 4. 参考文件

- `references/visual-checklist.md` — 逐项视觉检查清单与判定标准
- `references/tokens.json` — 机器可读 Token 白名单（供检查脚本使用）
- `scripts/visual_check.mjs` — 无依赖 CDP 渲染截图 + Token 合规检查脚本
