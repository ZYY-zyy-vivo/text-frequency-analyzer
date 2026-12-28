"""一键创建 GitHub 公开仓库并推送当前项目代码。

用法：
    python deploy_to_github.py --token <YOUR_PAT>
    # 或先设置环境变量 GITHUB_TOKEN 后直接运行
    # 可选：--repo text-frequency-analyzer --private（默认公开）

Token 权限要求：
    Fine-grained PAT: Administration(RW) + Contents(RW) + Metadata(R)
    Classic PAT: repo（全选）
Token 仅在内存中用于 API 与一次性 git push，不会写入 .git/config 或任何文件。
"""

import argparse
import json
import os
import subprocess
import sys
import urllib.error
import urllib.request

API = "https://api.github.com"
DEFAULT_REPO = "text-frequency-analyzer"
ROOT = os.path.dirname(os.path.abspath(__file__))


def api(method: str, path: str, token: str, payload: dict | None = None):
    data = json.dumps(payload).encode("utf-8") if payload is not None else None
    req = urllib.request.Request(
        f"{API}{path}",
        data=data,
        method=method,
        headers={
            "Authorization": f"Bearer {token}",
            "Accept": "application/vnd.github+json",
            "X-GitHub-Api-Version": "2022-11-28",
            "User-Agent": "workbuddy-deploy-script",
        },
    )
    with urllib.request.urlopen(req, timeout=20) as resp:
        body = resp.read().decode("utf-8")
        return json.loads(body) if body else {}, resp.status


def run(cmd: list[str], env: dict | None = None):
    safe = [c.split("@")[-1] if "x-access-token:" in c else c for c in cmd[:3]]
    print("+", " ".join(safe) + (" ..." if len(cmd) > 3 else ""))
    subprocess.run(cmd, cwd=ROOT, check=True, env=env)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--token", default=os.environ.get("GITHUB_TOKEN", ""))
    parser.add_argument("--repo", default=DEFAULT_REPO)
    parser.add_argument("--private", action="store_true")
    args = parser.parse_args()

    token = args.token.strip()
    if not token:
        print("缺少 GitHub PAT：请设置 GITHUB_TOKEN 或使用 --token 传入", file=sys.stderr)
        sys.exit(1)

    user, _ = api("GET", "/user", token)
    owner = user["login"]
    name = user.get("name") or owner
    email = user.get("email") or f"{owner}@users.noreply.github.com"
    print(f"GitHub 账号: {owner} ({name})")

    repo_path = f"/repos/{owner}/{args.repo}"
    try:
        repo, _ = api("GET", repo_path, token)
        print(f"仓库已存在: {repo['html_url']}")
    except urllib.error.HTTPError as e:
        if e.code != 404:
            raise
        repo, status = api("POST", "/user/repos", token, {
            "name": args.repo,
            "description": "文章 URL 文本采集与词频可视化分析系统（Streamlit + jieba + pyecharts）",
            "homepage": "https://streamlit.io/cloud",
            "private": args.private,
            "has_issues": True,
            "auto_init": False,
        })
        print(f"已创建 {'私有' if args.private else '公开'} 仓库: {repo['html_url']} (HTTP {status})")

    run(["git", "config", "user.name", name])
    run(["git", "config", "user.email", email])
    pending = subprocess.run(["git", "status", "--porcelain"], cwd=ROOT,
                             capture_output=True, text=True).stdout.strip()
    if pending:
        run(["git", "add", "-A"])
        run(["git", "commit", "-m", "feat: 更新部署配置与依赖清单"])

    push_url = f"https://x-access-token:{token}@github.com/{owner}/{args.repo}.git"
    run(["git", "push", push_url, "main:main"])

    # 清除临时凭据地址，仓库 origin 保持干净
    clean_url = f"https://github.com/{owner}/{args.repo}.git"
    run(["git", "remote", "add", "origin", clean_url]) if not subprocess.run(
        ["git", "remote", "get-url", "origin"], cwd=ROOT, capture_output=True
    ).returncode == 0 else run(["git", "remote", "set-url", "origin", clean_url])

    print("\n=== 部署完成 ===")
    print("GitHub 仓库:", repo["html_url"])
    print("Streamlit Cloud: https://share.streamlit.io/")
    print("  Repository:", f"{owner}/{args.repo}")
    print("  Branch: main")
    print("  Main file path: app.py")
    print("  Python version: 3.11")
    print("预期公开链接: https://" + args.repo + ".streamlit.app")


if __name__ == "__main__":
    main()
