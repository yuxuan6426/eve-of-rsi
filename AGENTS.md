# 生生 · Eve of RSI — 生产参考工作区（workspace-showcase）

- 先读 [README.md](README.md)、[运行与数据维护](workflows/workspace-maintenance.md) 及对应套件的 `GUIDE.md`。
- 根仓管理工作区登记（`registry.json`）、主心跳（`heartbeat.mjs`）、维护脚本（`maintenance/`）与工作流说明（`workflows/`）；每个运行中的套件位于 `suites/<名称>`，拥有独立的 Git 根、规则账本、验收用例与 OKF 经验。
- 本分支随仓提供 `showcase-suites/` 可读快照；本地克隆后先运行 `node maintenance/bootstrap-showcase.mjs` 初始化独立 Git 套件并完成首次全量心跳体检。
- 提交保留本机 Git 作者和提交者，消息末尾分行记录实际 `Agent-Harness` 与 `Agent-Model` 全称。
