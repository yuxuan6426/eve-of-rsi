# 生生 · Eve of RSI — 生产参考工作区（workspace-showcase）

- 先读 [README.md](README.md)、[运行与数据维护](workflows/workspace-maintenance.md) 及对应套件的 `GUIDE.md`。
- 根仓管理生产台账（`registry.json`）、开发态隔离台账（`registry-dev.json`）、主心跳（`heartbeat.mjs`）、事件驱动壳层 Hook（`hooks/asc-hook.mjs`）、维护脚本（`maintenance/`）与工作流说明（`workflows/`）；每个运行中的套件位于 `suites/<名称>`，拥有独立的 Git 根、规则账本、验收用例、OKF 经验与历史压缩归档（`history/`）。
- **永久根目录硬约束**：正式工作区必须落在固定、持久的本地目录（Windows 推荐 `D:\ASC` 或 `%USERPROFILE%\ASC`，macOS/Linux 推荐 `~/ASC`），**严禁**放在对话日期目录（如 `Documents\Codex\YYYY-MM-DD\`）、`outputs/`、`Downloads/` 或系统临时目录下再绑定正式宿主入口。
- **生产态与开发态硬隔离**：`registry.json` 仅登记正式生产套件；`registry-dev.json` 登记处于实验/开发态的隔离套件，必须满足 `.local/hosts.json == []`（严禁绑定全局宿主目录），未经显式点名不得被主动引用；人工按需巡检使用 `node heartbeat.mjs status-dev` 与 `node heartbeat.mjs run-dev`。
- **事件驱动壳层替代计划任务**：推荐将 `hooks/asc-hook.mjs` 挂载到 Antigravity / Codex / Claude Code 的原生生命周期 Hook（`SessionStart` / `PostToolUse` / `Stop`），不再依赖 Windows 计划任务；单套件调用前可用 `asc.mjs ensure` 做毫秒级自检，提交达阈值时用 `asc.mjs compact` 无损压缩历史。
- 本分支随仓提供 `showcase-suites/` 17 颗精选示范细胞可读快照；克隆到固定永久目录后先运行 `node maintenance/bootstrap-showcase.mjs` 初始化全部独立 Git 套件并对 13 颗跨平台零 Conda 细胞完成首轮心跳（具备 Conda/领域工具链的环境可追加 `--all` 全量体检）。
- 提交保留本机 Git 作者和提交者，消息末尾分行记录实际 `Agent-Harness` 与 `Agent-Model` 全称。
