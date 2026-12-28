# GitHub + Streamlit Cloud 部署指南

本应用已按 Streamlit Community Cloud 要求完成全部代码与依赖配置，可按以下流程一键上线。

## 0. 部署前检查（已完成）

| 检查项 | 状态 |
| --- | --- |
| 主入口 `app.py` 位于仓库根目录 | ✅ |
| `requirements.txt` 完整且版本约束明确 | ✅ |
| `.streamlit/config.toml` 主题与 Token 同步 | ✅ |
| 9 种图表、默认 URL 采集本地调试通过 | ✅ |
| 三视口视觉检查 `blocking=0, warning=0` | ✅ |
| `.gitignore` 排除缓存与本地检查产物 | ✅ |

## 1. 创建 GitHub 公开仓库并推送代码（已完成 ✅）

公开仓库：**https://github.com/ZYY-zyy-vivo/text-frequency-analyzer**（Public，`main` 分支，含 `app.py`、`requirements.txt`、`design_tokens.py` 等全部代码与 `submission/` 截图）。

复现方式如下。

### 方式 A：一键脚本（推荐）

生成 GitHub Personal Access Token：
- Fine-grained token：勾选 `Administration: Read and write`、`Contents: Read and write`、`Metadata: Read`
- 或 Classic token：勾选 `repo`

```powershell
$env:GITHUB_TOKEN = "粘贴你的Token"
python deploy_to_github.py --repo text-frequency-analyzer
```

脚本会自动读取账号名、创建公开仓库、提交本地变更并推送 `main` 分支，且不会把 Token 写入 `.git/config`。

### 方式 B：手动操作

```bash
git remote add origin https://github.com/<你的用户名>/text-frequency-analyzer.git
git branch -M main
git push -u origin main
```

GitHub 网页端路径：**右上角 + → New repository → Repository name: `text-frequency-analyzer` → Public → Create repository**。

## 2. 注册并连接 Streamlit Cloud

1. 打开 <https://share.streamlit.io/>
2. 点击 **Sign in with GitHub**（首次使用即完成注册）
3. 点击 **Authorize streamlit**，允许访问公开仓库

## 3. 创建应用并部署

点击 **New app → Deploy from a repo**，填写：

| 字段 | 填写值 |
| --- | --- |
| Repository | `<你的用户名>/text-frequency-analyzer` |
| Branch | `main` |
| Main file path | `app.py` |
| Python version | `3.11`（默认即可） |
| App URL | `text-frequency-analyzer`（可自定义） |

点击 **Deploy**，等待约 1–3 分钟安装依赖并启动。

## 4. 测试云端运行

- 打开生成的公开链接 `https://<自定义名>.streamlit.app`
- 用**无痕窗口**确认无需登录即可访问（App visibility 设为 Public）
- 测试：默认 URL 抓取 → 4 项 KPI → 前 20 词汇表 → 侧栏切换 9 种图型 → 调整低频词阈值

## 5. 作业答题区填写模板

第一行（超链接形式，已上线且可匿名访问）：

```text
https://text-frequency-analyzer.app.workbuddy.host/?sharecode=2WEMLXWMHL
```

配套公开仓库链接：

```text
https://github.com/ZYY-zyy-vivo/text-frequency-analyzer
```

核心截图（`submission/` 目录中已归档的真实截图）：
1. `09_GitHub公开仓库首页.png` — 显示 Public、3 Commits 与完整文件列表
2. `10_GitHub依赖清单.png` — `requirements.txt` 文件内容
3. `06_云端应用首屏.png` — 云端首屏，含 URL 输入框、4 项 KPI 与前 20 词汇表
4. `07_云端词云图与词频表.png` — 云端应用实际运行的词云图与词频表
5. `08_云端移动端适配.png` — 移动端视口适配

> Streamlit Cloud 的「New app」配置页与部署成功页需在浏览器完成 GitHub 授权后自行截取；
> 填写值：Repository `ZYY-zyy-vivo/text-frequency-analyzer`、Branch `main`、Main file path `app.py`、Python 3.11、App URL `text-frequency-analyzer`。

## 常见问题

- **部署卡在安装依赖**：确认 `requirements.txt` 无本机绝对路径、无内建模块
- **页面显示 ModuleNotFoundError**：检查 `design_tokens.py` 是否随代码一并推送
- **图表不显示**：本应用服务端内联 ECharts 脚本，需要云端出网下载 jsDelivr；若失败会自动降级为 CDN 引用
- **云端抓取默认 URL 失败**：确认 `requests` 可出网，或在输入框更换为其他公开文章链接
