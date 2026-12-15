# Git 与 GitHub 正式首发门禁清单

## 1. 身份与账号预检
- 推送前核验 `gh api user --jq .login` 与目标账号一致，防止推错个人/组织账号。
- 核验 `git config user.name` 与 `git config user.email`，所有 Agent 提交末尾分行附真实 `Agent-Harness` 与 `Agent-Model`。

## 2. 单次首发根提交重建
公开首推前，将开发期零碎试错提交收束为每个发布分支干净的 1 次根提交：
```bash
git checkout --orphan <branch>-release
git add -A
git commit -m "feat: initial open-source release ..."
git branch -M <branch>-release <branch>
git rev-list --count <branch>   # 必须为 1
```

## 3. 官方标准 LICENSE 获取
始终直接拉取 GitHub 官方 SPDX 模板并仅替换版权年份与持有人行：
```bash
gh api licenses/apache-2.0 --jq .body | sed 's/\[yyyy\] \[name of copyright owner\]/2026 <Owner>/' > LICENSE
```

## 4. 公开仓元数据与 Pages / Release
- 创建公开仓时同时设置简洁准确的 `--description`、`--homepage` 与精准的 `--add-topic`。
- 推送 `gh-pages` 分支时带 `.nojekyll` 与同版 `LICENSE`；推送后检查 `gh api repos/<owner>/<repo>/pages` 确认 `https_enforced: true` 且线上返回 `HTTP 200`。
- 使用 `gh release create <tag>` 附带聚焦用户价值的双语 Release Notes。
