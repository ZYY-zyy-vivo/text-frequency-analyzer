# 📊 文章 URL 文本采集与词频可视化分析系统

基于 **Streamlit + jieba + pyecharts** 的文本分析 Web 应用：输入任意公开文章链接，自动采集正文、正则清洗、中文分词与词频统计，并提供 9 种交互式可视化图表。

## 功能特性

- **采集与清洗**：`requests` 抓取网页，`BeautifulSoup` 提取正文，正则去除 HTML 标签与标点
- **分词统计**：`jieba` 中文分词 + `Counter` 词频统计，支持最低词频阈值过滤
- **指标概览**：抓取字符数、分词总数、不同词汇数、过滤后词汇数四项 KPI
- **排名表格**：词频前 20 词汇双列并排展示，桌面/移动端自适应
- **9 种图表**：词云图、柱状图、条形图、折线图、饼图、玫瑰图、散点图、漏斗图、雷达图
- **统一设计体系**：以 Ant Design 5 为主体系，CSS 变量集中管理 Design Tokens，完整规范见 [`DESIGN.md`](DESIGN.md)

## 技术栈

| 层次 | 技术 |
| --- | --- |
| Web 框架 | Streamlit >= 1.59, < 2 |
| 图表 | pyecharts >= 2.0, < 3（ECharts 5.5.0 / echarts-wordcloud 2.1.0） |
| 分词 | jieba >= 0.42, < 1 |
| 解析 / 请求 | beautifulsoup4 >= 4.12, requests >= 2.31 |
| 设计 Token | `design-tokens.css` + `design_tokens.py` |

## 目录结构

```text
app.py                 # Streamlit 应用主入口
design_tokens.py       # Python 侧 Design Tokens 与样式/图表注入
design-tokens.css      # CSS 变量与 24 栅格响应式规则
DESIGN.md              # 设计规范与视觉检查流程
requirements.txt       # 完整依赖清单
.streamlit/config.toml # Streamlit 主题配置
.vscode/               # VS Code 运行与调试配置
```

## 本地运行

```bash
python -m pip install -r requirements.txt
python -m streamlit run app.py --server.port 8501
```

浏览器打开 `http://127.0.0.1:8501` 即可使用。

## 在线访问

| 项目 | 地址 |
| --- | --- |
| GitHub 公开仓库 | https://github.com/ZYY-zyy-vivo/text-frequency-analyzer |
| 已上线的公开应用 | https://text-frequency-analyzer.app.workbuddy.host/?sharecode=2WEMLXWMHL |

云端应用已验证：默认 URL 采集、4 项 KPI、前 20 词汇表、9 种图型（含词云图）与移动端适配均正常。真实运行截图见 [`submission/`](submission/) 中 `06`–`10` 号图片。

## Streamlit Cloud 部署

1. 公开仓库已就绪：`ZYY-zyy-vivo/text-frequency-analyzer`（`main` 分支）
2. 登录 [Streamlit Cloud](https://share.streamlit.io)（Sign in with GitHub，首次需授权 Streamlit）
3. **New app** 填写：Repository `ZYY-zyy-vivo/text-frequency-analyzer`、Branch `main`、Main file path `app.py`、Python 3.11、App URL `text-frequency-analyzer`
4. 点击 **Deploy**，等待 1–3 分钟即可获得 `https://text-frequency-analyzer.streamlit.app`

> 注：Streamlit Cloud 的 GitHub 授权需在浏览器完成，无法通过脚本代登录。

## 使用说明

默认分析 Python 官方中文教程，也可在输入框中填写任意可公开访问的网页 URL（`http://` 或 `https://`）。在侧边栏切换图型、调整低频词过滤阈值，点击「重新抓取该 URL」刷新数据。
