# DESIGN.md — 文章 URL 文本采集与词频可视化分析系统 · 前端设计规范

> 本文件是本项目前端视觉的**唯一规范源（Single Source of Truth）**。
> 任何新建或修改的前端页面（HTML / CSS / Streamlit / ECharts / pyecharts）**必须先读取本文件**，并严格使用 `design-tokens.css` 与 `design_tokens.py` 中定义的 Token。
> 禁止在业务代码中随意书写间距、圆角、字号、控件高度和栅格尺寸。

---

## 1. 项目定位、目标用户与技术栈

| 维度 | 结论 |
| --- | --- |
| 项目定位 | 中文文章 URL 采集 → 正则清洗 → jieba 分词 → 9 种词频可视化图表的数据分析看板（中后台 / 数据密集型） |
| 目标用户 | 在校学生、课程实训指导教师、文本分析初学者；以桌面端为主，兼顾平板与手机查阅 |
| 技术栈 | Python 3 + Streamlit（`st.sidebar` / `st.columns` / `st.metric` / `st.dataframe` / `st.iframe` / `st.expander`）+ pyecharts 5 + ECharts 5 |
| 页面结构 | 侧边栏配置区 + 主区（标题/URL 输入 → 4 个 KPI 指标卡 → 双列 Top20 排名表 → 主图表 → 可折叠正文） |
| 关键约束 | 无 React/Vue 构建链；主题通过 `.streamlit/config.toml` + 注入 CSS 控制；图表通过 iframe 内联渲染 |

---

## 2. 六套官方规范通读与对比

以下均来自官方页面原文数值，非二手资料。

| 规范 | 栅格 / 列数 | 间距基准与刻度 | 断点（px / dp） | 对齐与层级要点 | 与本项目契合度 |
| --- | --- | --- | --- | --- | --- |
| **Apple HIG — Layout**<br>https://developer.apple.com/design/human-interface-guidelines/layout | tvOS 2–9 列（两列网格内容宽 860pt、水平 40pt、最小垂直 100pt）；iOS/iPadOS 用 size classes（compact/regular） | tvOS 安全区上下 60pt、左右 80pt；visionOS 按钮中心距 ≥60pt；强调 negative space 分组 | 不提供像素级 Web 断点；按 size class 而非设备类型决定布局 | 顶部 + leading side 放重要内容；对齐表示相关、缩进表示从属；渐进式披露（disclosure / menu / nested view）；控件与内容视觉分离；尊重 safe area；Dynamic Type 大文本需可堆叠 | ⭐⭐ 原则可借鉴，非 Web Token 来源 |
| **Primer React / Primitives**<br>https://github.com/primer/react · https://primer.style/product/primitives/size/ | 4px 基线，弹性列 + 内容最大宽度约束 | `--base-size-*`: 2/4/6/8/12/16/20/24/28/32/40/48/64/80/96 | 320 / 544 / 768 / 1012 / 1280 / 1400 | 字号 12/14/16/20/24/32/40；圆角 3/6/12；紧凑开发者工具排版，正文 14px 为主 | ⭐⭐⭐ 紧凑数据排版可参考，但 React 组件不可直接用 |
| **Material Design 3 — Layout / Canonical Examples**<br>https://m3.material.io/foundations/layout/canonical-examples/overview | 随断点增加列数；单窗格 → 双窗格 → 三窗格；Rulers 全局对齐线 | 8dp 网格，margin / gutter / gap 分层 | Compact <600；Medium 600–839；Expanded 840–1199；Large 1200–1599；Extra-large ≥1600 | 按断点决定 reveal / divide / resize / reposition / swap；正文行宽 40–60 字符；导航与操作随空间迁移 | ⭐⭐⭐ 响应式"窗格迁移"思想可借鉴，断点体系不采用 |
| **Ant Design 5 — Grid / Theme Token**<br>https://ant.design/components/grid/ · https://ant.design/docs/react/customize-theme | **24 栅格**；Row/Col 支持 `span` 1–24、`offset`、`order`、`gutter`（支持 `[水平, 垂直]`）、`align`、`justify` | `sizeUnit=4`、`sizeStep=4`；margin/padding: 4/8/12/16/20/24/32/48 | xs <576；sm ≥576；md ≥768；lg ≥992；xl ≥1200；xxl ≥1600；xxxl ≥1920 | 每行最多 4 个 box、至少 1 个；字号 12/14/16/20/24/30/38；圆角 2/4/6/8；控件高 24/32/40；内容区水平 padding 16/24 | ⭐⭐⭐⭐⭐ **最契合** |
| **Fluent 2 — Layout**<br>https://fluent2.microsoft.design/layout | 12 列为主；columns / gutters / margins / regions；基线网格 + 列网格 + 模块化网格 | 4px 基准 ramp：`sizeNone 0`、`size20 2`、`size40 4`、`size60 6`、`size80 8`、`size100 10`、`size120 12`、`size160 16`、`size200 20`、`size240 24`、`size280 28`、`size320 32`、`size360 36`、`size400 40`、`size480 48`、`size520 52`、`size560 56` | small 320–479；medium 480–639；large 640–1023；x-large 1024–1365；xx-large 1366–1919；xxx-large ≥1920 | 邻近性=相关性；留白越多=层级越高；文字左对齐、对象居中对齐；touch target ≥44×44（iOS/Web）；响应式五法 Reposition / Resize / Reflow / Show-hide / Re-architect | ⭐⭐⭐⭐ 留白与邻近性原则直接采用 |
| **Carbon — Spacing / 2x Grid**<br>https://carbondesignsystem.com/building-blocks/foundations/spacing/overview · https://www.carbondesignsystem.com/elements/2x-grid/overview/ | 2x Grid：8px mini unit；4/8/16 列；padding 16px，gutter 32px（16+16） | `$spacing-01..13`: 2/4/8/12/16/24/32/40/48/64/80/96/160 | Small 320（4 列）；Medium 672（8 列）；Large 1056（16 列）；X-Large 1312（16 列）；Max 1584（16 列） | 间距建立关系与层级；空白让眼睛休息；文字贴齐 padding 边缘；key lines 横竖对齐线；Token 不随断点变，断点处可跳一档 | ⭐⭐⭐⭐ 对齐线与表格基线可借鉴 |

---

## 3. 设计体系选型结论

### 选定：**Ant Design 5 作为唯一主设计体系**

**理由（与项目三方约束一一对应）：**

1. **信息密度匹配**：本项目是「4 指标 + 20 行双列排名表 + 9 类图表 + 参数侧边栏」的典型中后台数据看板。Ant Design 的 24 栅格、`Statistic`/`Table`/`Card`/`Grid` 模式与 4px 尺寸体系正是为此类场景设计；M3 的卡片大留白、Apple 的 tvOS 焦点网格、Primer 的开发者紧凑风格都不如 Ant 贴合。
2. **技术栈匹配**：Streamlit 的 `st.columns` 按比例切分、`st.sidebar` 固定侧栏、`st.metric` 指标卡、`st.expander` 渐进式披露，与 Ant 的 Row/Col、Sider、Statistic、Collapse 一一对应；Ant 的 Token 是纯数值 CSS 变量，可直接映射到 `.streamlit/config.toml` 与注入 CSS，无需 React 构建链。
3. **用户与语言匹配**：中文用户界面、课程实训/数据分析语境，Ant Design 的中文字体渲染、表格数字对齐与中文生态最稳妥。
4. **避免体系冲突**：**只采用一套 Ant Design 断点、一套 4px 间距刻度、一套圆角/字号/控件高度**。其余五套规范**仅吸收不冲突的布局原则**，绝不引入它们的数值断点或替代刻度。

### 辅原则采纳清单（只取原则，不取数值）

| 来源 | 采纳原则 | 在本项目的落地 |
| --- | --- | --- |
| Fluent 2 | 邻近性分组、留白构建层级、文字左对齐/对象居中、44×44 触控目标、Reposition/Resize/Reflow/Show-hide/Re-architect | 组内 8px、块间 24px、章节间 32px；移动端控件 ≥44px；断点处重排而非等比缩小 |
| Apple HIG | 顶部 + leading side 优先、对齐表相关/缩进表从属、渐进式披露、按可用空间而非设备决策布局、safe area、Dynamic Type 可堆叠 | 标题与 URL 输入置顶；正文放 `st.expander`；移动端安全边距 16px；大字号下表格可换行 |
| Carbon | 8px mini unit 节奏、key lines 对齐线、文字贴齐 padding、间距 Token 不随断点改变（断点处跳档） | 页面所有卡片共享同一左/右关键线；图表与表格基线对齐；间距 Token 固定 |
| Material Design 3 | 窗格迁移（1→2 pane）、40–60 字符行宽、断点处 reveal/divide/resize/reposition/swap | 侧边栏在 <992px 折叠，双列排名表在 <768px 合并为单列 |
| Primer | 4px 基线、12/14/16 正文梯度、内容最大宽度、紧凑数据界面 | 正文 14px、辅助 12px、内容最大宽 1440px |

### 明确禁止混用

- ❌ 不使用 M3 的 `600/840/1200/1600dp` 或 Carbon 的 `320/672/1056/1312/1584` 或 Fluent 的 `480/640/1024/1366` 作为 CSS 断点。
- ❌ 不使用 Apple tvOS 的 `60/80pt` 边距、visionOS 的 `60pt` 按钮间距作为 Web 间距。
- ❌ 不把 Primer 的 `3px/12px` 圆角或 M3 的全圆角胶囊与 Ant 的 `2/4/6/8px` 混排。
- ❌ 不混用两套间距刻度（例如 Carbon 的 `10px/20px` 与 Ant 的 `12px/20px`）——本项目统一使用 **4px 倍数刻度**。

---

## 4. 栅格布局规则（Ant Design 24 栅格）

### 4.1 核心参数

| 项 | 值 | Token |
| --- | --- | --- |
| 栅格列数 | 24 列（固定） | `--grid-columns: 24` |
| 页面最大宽度 | 1440px，超出居中 | `--layout-max-width: 1440px` |
| 侧边栏宽度 | 280px（≥992px 固定；<992px 折叠） | `--sidebar-width: 280px` |
| 内容区水平内边距 | 16px（<992px），24px（≥992px） | `--content-padding-x` |
| 内容区垂直内边距 | 12px（<992px），16px（≥992px） | `--content-padding-y` |
| 栅格水平间距 | 16px（<1200px），24px（≥1200px） | `--grid-gutter` |
| 栅格垂直间距 | 16px | `--grid-gutter-vertical` |
| 单行 box 数量 | 最少 1 个，最多 4 个 | — |

### 4.2 Streamlit `st.columns` ↔ 24 栅格换算

| 页面区块 | 桌面（≥992px） | 平板（768–991px） | 手机（<768px） |
| --- | --- | --- | --- |
| 侧边栏 + 主区 | `sidebar 280px` + 主区 flex:1 | `sidebar 280px`（或折叠） | 侧栏折叠为顶部抽屉，主区 100% |
| 4 个 KPI 指标卡 | `st.columns(4)` → 每列 6/24 | `st.columns(2)` × 2 行 → 每列 12/24 | `st.columns(2)` × 2 行 → 每列 12/24 |
| Top20 排名表 | `st.columns(2)` → 每列 12/24（1–10 / 11–20） | `st.columns(2)` → 每列 12/24 | `st.columns(1)` → 1–20 单列 |
| 主图表 | 24/24 通栏 | 24/24 通栏 | 24/24 通栏 |
| 正文折叠区 | 24/24 通栏 | 24/24 通栏 | 24/24 通栏 |

> 实现提示：Streamlit 的 `st.columns` 是等分栅格，不能直接写 `span=6/12/24`；通过 CSS 媒体查询在 `<768px` 时强制 `.block-container div[data-testid="stHorizontalBlock"]` 内子列 `flex-direction: column` 即可实现响应式重排（见 `design-tokens.css`）。

---

## 5. 间距刻度（唯一合法数值）

基于 Ant Design `sizeUnit = 4`、`sizeStep = 4`，与 Fluent 2 的 4px ramp 完全兼容。

| Token | px | 典型用途 |
| --- | ---: | --- |
| `--space-0` | 0 | 重置、贴边 |
| `--space-1` | 4 | 图标与文字微距、表格单元格内微距、边框补偿 |
| `--space-2` | 8 | 组件内部元素间距（标签与输入、指标标题与数值） |
| `--space-3` | 12 | 紧凑卡片内边距、表格单元格垂直 padding |
| `--space-4` | 16 | **默认间距**：卡片内边距（小屏）、组内组件间距、栅格 gutter（小屏） |
| `--space-5` | 20 | 中大内边距（仅 Ant `marginMD`/`paddingMD` 合法档） |
| `--space-6` | 24 | **章节间距**：卡片内边距（大屏）、大屏栅格 gutter、块间留白 |
| `--space-7` | 32 | 主要区块间距、标题与内容间距 |
| `--space-8` | 48 | 页面顶部/底部呼吸留白、图表上方强调留白 |
| `--space-9` | 64 | 仅在超大屏页脚或空状态居中使用 |

**硬性规则：**
- 任何 `margin` / `padding` / `gap` 只能取上表数值（或其 `auto` / `0`）。
- 2px、6px、10px、14px、18px、30px、36px、40px 等**表外数值一律禁止**（`40px` 仅允许作为控件高度 `--control-height-lg`，不得用作间距）。
- 间距 Token 本身不随断点改变；断点处按「跳一档」原则切换（例如卡片 padding 16 → 24，gutter 16 → 24）。

---

## 6. 组件对齐规则

1. **单一关键线（Key Line）**：侧边栏标题、页面 H1、URL 输入框、4 个指标卡左边缘、章节 H2、两张排名表表头、主图表容器左边缘，全部对齐到内容区左关键线；右边缘统一对齐到内容区右关键线。
2. **左对齐为主**：中文正文、标题、表格文本列、指标标签一律左对齐；禁止居中长段落。
3. **数字右对齐 + 等宽数字**：词频、排名、KPI 数值使用 `text-align: right`（指标卡内数值左对齐于卡片，与标签同一起始线）并启用 `font-variant-numeric: tabular-nums`，保证纵向数字位对齐。
4. **对象居中对齐**：图标与文本同行时图标垂直居中；图表标题与图例居中锚定于容器。
5. **缩进层级**：每级从属关系缩进 `--space-4`（16px），不使用任意缩进值。
6. **垂直对齐**：同一 Row 内卡片等高、`align-items: stretch`；表头与卡片顶边处于同一水平基线；双列表格行高一致（40px）。
7. **文字贴齐 padding**：文本不二次添加浏览器默认内边距；所有对齐基于组件 bounding box。

---

## 7. 视觉层级规则

### 7.1 字号与行高（仅以下 6 档合法）

| 层级 | Token | 字号 / 行高 | 字重 | 用途 |
| --- | --- | --- | --- | --- |
| H1 页面标题 | `--font-size-h1` | 24 / 32px | 600 | 页面主标题，全页唯一 |
| H2 区块标题 | `--font-size-h2` | 20 / 28px | 600 | 「词频排名前 20」「当前图型」 |
| H3 卡片/侧栏标题 | `--font-size-h3` | 16 / 24px | 600 | 侧边栏标题、展开区标题 |
| 正文 | `--font-size-body` | 14 / 22px | 400 | 说明、表格正文、按钮、输入框 |
| 辅助说明 | `--font-size-sm` | 12 / 20px | 400 | caption、指标标签、图例、单位 |
| 指标数值 | `--font-size-metric` | 24 / 32px | 600 | `st.metric` 数值，tabular-nums |

> 与 Ant Design 官方 `fontSize=14 / SM=12 / LG=16 / XL=20 / Heading3=24` 对齐；**不使用** 13px、15px、18px、28px 等中间值。

### 7.2 层级表达策略（按强度排序）

1. **位置**：最重要内容位于顶部与 leading side（标题 → URL 输入 → 4 KPI → 排名表 → 图表 → 正文折叠）。
2. **留白**：被更多留白包围的元素感知层级更高（Fluent 2 / Carbon）；H1 上方 0、下方 `--space-6`；区块之间 `--space-7`；图表上方 `--space-6`。
3. **字重与字号**：严格 600 / 400 两档，禁止 500/700 混用。
4. **容器与分隔**：用卡片背景 + 1px 边框分组，优先以留白分组，仅在同一容器内需要切分时加 `--color-border-secondary` 分隔线。
5. **色彩**：仅主色 `--color-primary` 用于主要操作与强调；正文 `--color-text`、次要 `--color-text-secondary`、辅助 `--color-text-tertiary`；状态色仅用于 error/info/warning 提示。
6. **渐进式披露**：长正文放在 `st.expander`，图表参数放侧边栏，减少首屏复杂度（Apple HIG）。

---

## 8. 留白原则

1. **4px 基线**：所有垂直节奏落在 4px 网格上。
2. **邻近性梯度（Fluent 2）**：
   - 同一组件内部（标签↔输入、指标标签↔数值）：`--space-2`（8px）
   - 同一功能组内的组件：`--space-4`（16px）
   - 不同功能区块：`--space-6`（24px）
   - 页面大章节：`--space-7`（32px）
   - 页面上下呼吸区：`--space-8`（48px）
3. **密度与呼吸平衡**：表格内部可以紧凑（行高 40px、单元格 padding 12px），但页面整体不得拥挤；相邻大块之间至少 24px 空白。
4. **优先用留白而非分割线分组**；分割线只在相邻同类列表需要明确边界时使用。
5. **安全区**：页面内容距视口边缘 ≥16px（手机）/ ≥24px（桌面）；不把关键控件贴到视口底部。
6. **行宽**：正文段落控制在 40–60 个汉字/字符以内（M3），过长文本放入可滚动正文区。

---

## 9. 响应式断点规则（唯一断点表：Ant Design 5）

| 断点 | 媒体查询 | 栅格 gutter | 内容水平 padding | 侧边栏 | KPI 列 | 排名表 | 图表容器高度 |
| --- | --- | ---: | ---: | --- | --- | --- | ---: |
| xs | `< 576px` | 16px | 16px | 折叠抽屉 | 2×2 | 单列 1–20 | 320px |
| sm | `≥ 576px` | 16px | 16px | 折叠抽屉 | 2×2 | 单列 1–20 | 360px |
| md | `≥ 768px` | 16px | 16px | 280px 固定 | 4×1 | 双列 10+10 | 400px |
| lg | `≥ 992px` | 16px | 24px | 280px 固定 | 4×1 | 双列 10+10 | 440px |
| xl | `≥ 1200px` | 24px | 24px | 280px 固定 | 4×1 | 双列 10+10 | 440px |
| xxl | `≥ 1600px` | 24px | 24px | 280px 固定（内容 max 1440 居中） | 4×1 | 双列 10+10 | 440px |

**响应式变换原则（Fluent 2 + M3）：**
- `Reflow`：单列 → 多列，先堆叠后并排；`<768px` 双列排名表必须合并为单列。
- `Reposition`：侧边栏从顶部抽屉迁移至左侧固定栏（≥992px）。
- `Resize`：断点跳档调整 padding/gutter/图表高度，**不缩放字号**（字号全断点恒定）。
- `Show/hide`：移动端隐藏次要装饰，保留全部功能（**不得因空间变化删减功能**，Apple HIG）。
- **触控目标**：`<992px` 所有按钮、下拉、滑块、输入框最小高度/宽度 44×44px（Fluent 2）。
- **大文本**：字号放大或文本变长时，水平并排元素改为垂直堆叠，表格行允许增高，不裁剪（Apple HIG Dynamic Type）。

---

## 10. 统一 Design Tokens（禁止随意设置）

完整机器可读定义见 `design-tokens.css`（CSS 变量）与 `design_tokens.py`（Python 常量）。

### 10.1 间距 / 圆角 / 字号 / 控件尺寸白名单

```text
间距：0, 4, 8, 12, 16, 20, 24, 32, 48, 64
圆角：0, 2, 4, 6, 8（仅圆形状态点允许 50%）
字号：12, 14, 16, 20, 24
控件高度：24 (sm), 32 (default), 40 (lg), 44 (mobile touch min)
卡片内边距：16 (<992px), 24 (≥992px)
表格行高：40
指标卡最小高度：96
图表容器高度：320 (xs), 360 (sm), 400 (md), 440 (≥lg)
```

### 10.2 颜色（Ant Design 5 默认亮色系）

| Token | 值 | 用途 |
| --- | --- | --- |
| `--color-primary` | `#1677FF` | 主按钮、链接、选中态 |
| `--color-primary-hover` | `#4096FF` | 悬停 |
| `--color-primary-bg` | `#E6F4FF` | 选中背景 |
| `--color-text` | `#1F1F1F` | 主文本 |
| `--color-text-secondary` | `#595959` | 次要文本 |
| `--color-text-tertiary` | `#8C8C8C` | 说明、caption |
| `--color-border` | `#D9D9D9` | 控件边框 |
| `--color-border-secondary` | `#F0F0F0` | 分隔线 |
| `--color-bg-layout` | `#F5F5F5` | 页面底色 |
| `--color-bg-container` | `#FFFFFF` | 卡片、表格、侧栏底色 |
| `--color-bg-subtle` | `#FAFAFA` | 表头、弱强调块 |
| `--color-success` | `#52C41A` | 成功提示 |
| `--color-warning` | `#FAAD14` | 警告 |
| `--color-error` | `#FF4D4F` | 错误提示 |
| `--color-info` | `#1677FF` | 信息提示 |

**图表分类色板（9 种图型共用，来自 Ant 预设色，禁止临时挑色）：**
`#1677FF, #52C41A, #FAAD14, #FF4D4F, #722ED1, #13C2C2, #EB2F96, #FA8C16, #2F54EB, #A0D911`

### 10.3 当前代码的已知 Token 违规与修正要求

| 位置 | 违规 | 修正 |
| --- | --- | --- |
| `build_chart()` 中 `InitOpts(height="520px")` 与 `st.iframe(..., height=440)` | 内外高度不一致（520 > 440），图表底部被裁切 | 统一由 `CHART_HEIGHT` Token 控制：容器与 pyecharts 初始高度一致（≥lg 为 440px，移动端 320px），内边距另计 |
| `st.text_area(..., height=260)` | 硬编码非 Token 高度 | 改用 `--textarea-height: 240px`（对应 `--space-6 × 10` 档位并登记为组件 Token） |
| `WordCloud(word_size_range=[25, 120])` | 字号不在 12/14/16/20/24 字体阶梯（词云属数据编码，豁免） | 保留数据编码自由度，但须使用图表色板 Token；页面 UI 字号不得豁免 |
| `st.columns(4)` / `st.columns(2)` 在手机端 | 未做断点重排，窄屏挤压 | 通过 `design-tokens.css` 媒体查询重排（见 §4.2） |

---

## 11. 页面实现与视觉检查流程（强制）

> 已封装为 Skill：`frontend-design`（位置：`.workbuddy/skills/frontend-design/SKILL.md`，并同步安装至用户级技能目录）。

**每次新建或修改前端页面，必须执行以下 6 步，不得跳过：**

1. **读规范**：先读取 `DESIGN.md`、`design-tokens.css`、`design_tokens.py`，确认目标布局的栅格换算、断点、Token 值。
2. **按 Token 实现**：所有间距/圆角/字号/尺寸引用 Token；新增尺寸需求必须先登记为 Token，不得就地写数值。
3. **实际渲染截图**：运行
   ```bash
   node .workbuddy/skills/frontend-design/scripts/visual_check.mjs --file <页面.html> --out .design-check/<页面名>
   ```
   Streamlit 页面先启动服务再执行：
   ```bash
   streamlit run app.py --server.port 8501
   node .workbuddy/skills/frontend-design/scripts/visual_check.mjs --url http://127.0.0.1:8501 --out .design-check/app
   ```
   脚本会在 **1440×900（桌面）/ 768×1024（平板）/ 390×844（手机）** 三个视口真实渲染并输出 PNG 与 `report.json`。
4. **人工/视觉复核**：查看截图，逐项核对对齐（关键线一致）、留白（梯度合理）、视觉层级（H1>H2>H3>正文、重点突出）、移动端适配（无横向滚动、无裁切、触控目标 ≥44px、列正确堆叠）。
5. **自动修正**：对 `report.json` 中的 blocking 问题逐条修改源文件；修正后重跑脚本，直到 `blocking = 0`。
6. **交付留证**：在回复中说明修改了哪些 Token/样式，并附上最终截图与检查结果。

### 检查项速查（详见 Skill `references/visual-checklist.md`）

- [ ] 24 栅格换算正确；每行 1–4 个 box；左右关键线一致
- [ ] 所有间距/圆角/字号/控件高度来自白名单，零表外值
- [ ] 页面唯一 H1，字号严格递减，主内容与操作位于顶部/左侧
- [ ] 区块间留白 ≥24px，组内留白 8–16px，无紧贴或过度拥挤
- [ ] 数字 tabular-nums 对齐；表格双列行高一致
- [ ] 390px 宽下无水平溢出、无文字裁切、无元素重叠
- [ ] 移动端触控目标 ≥44×44px
- [ ] 图表容器高度与 ECharts 初始高度一致，无裁切

---

## 12. 来源索引

1. Apple HIG — Layout: https://developer.apple.com/design/human-interface-guidelines/layout
2. Primer React: https://github.com/primer/react ；Primer Primitives Size: https://primer.style/product/primitives/size/
3. Material Design 3 — Canonical Examples / Breakpoints / Grids & spacing: https://m3.material.io/foundations/layout/canonical-examples/overview · https://m3.material.io/m3/pages/breakpoints · https://m3.material.io/foundations/layout/grids-spacing/overview
4. Ant Design — Grid: https://ant.design/components/grid/ ；Customize Theme（Token 默认值）: https://ant.design/docs/react/customize-theme
5. Fluent 2 — Layout: https://fluent2.microsoft.design/layout
6. Carbon Design System — Spacing / 2x Grid: https://carbondesignsystem.com/building-blocks/foundations/spacing/overview · https://www.carbondesignsystem.com/elements/2x-grid/overview/
