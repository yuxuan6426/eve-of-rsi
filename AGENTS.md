# 生生 · Eve of RSI — 生产参考工作区（workspace-showcase）

- 先读 [README.md](README.md)、[运行与数据维护](workflows/workspace-maintenance.md) 及对应套件的 `GUIDE.md`。
- 根仓管理工作区登记（`registry.json`）、主心跳（`heartbeat.mjs`）、维护脚本（`maintenance/`）与工作流说明（`workflows/`）；每个运行中的套件位于 `suites/<名称>`，拥有独立的 Git 根、规则账本、验收用例与 OKF 经验。
- **永久根目录硬约束**：正式工作区必须落在固定、持久的本地目录（Windows 推荐 `D:\ASC` 或 `%USERPROFILE%\ASC`，macOS/Linux 推荐 `~/ASC`），**严禁**放在对话日期目录（如 `Documents\Codex\YYYY-MM-DD\`）、`outputs/`、`Downloads/` 或系统临时目录下再绑定正式宿主入口。
- 本分支随仓提供 `showcase-suites/` 可读快照；克隆到固定永久目录后先运行 `node maintenance/bootstrap-showcase.mjs` 初始化独立 Git 套件并完成首次全量心跳体检（脚本内置临时/会话目录拦截守卫；仅一次性沙箱演练可显式传 `--allow-ephemeral`）。
- 提交保留本机 Git 作者和提交者，消息末尾分行记录实际 `Agent-Harness` 与 `Agent-Model` 全称。
