# ASC 工作区心跳与壳层 Hook

## 手工与按需巡检（[heartbeat.mjs](heartbeat.mjs)）

在此目录运行 `node heartbeat.mjs register --suite <独立套件目录>`（开发态隔离套件使用 `register-dev`，确保无全局宿主绑定）。核对 `registry.json` 后提交登记变更。用 `run` 强制巡检全部生产套件并校验全图拓扑契约，`graph` 查看工作区契约依赖 DAG 与爆炸半径，`status` 查看最近结果，`tick` 按 12/24 小时门控巡检。按登记逐项调用套件 `pulse`，任一失败时仍完成其余巡检，汇总到 `.local/digest.json`。

## 事件驱动壳层生命周期 Hook（[asc-hook.mjs](asc-hook.mjs)）

优先使用宿主原生 Hook 替代 OS 计划任务，覆盖 `antigravity`、`codex` 与 `claude` 三宿主：

- `SessionStart`：`node asc-hook.mjs --host <host> --event session-start --root <工作区>`。零子进程检查并静默修复缺失/漂移的归属薄入口，提示 `.local/inbox` 待验收规则、达到压缩阈值的套件或开发态宿主泄漏；全健康时返回 `{}`（零 token 开销）。
- `PostToolUse`：`node asc-hook.mjs --host <host> --event post-tool --root <工作区>`。静默记录本轮触达的生产套件与工具报错状态，永远返回 `{}`。
- `Stop`：`node asc-hook.mjs --host <host> --event stop --root <工作区>`。仅在当轮触达生产套件且发生过工具报错、又尚未提交经验或规则时，至多唤醒一次去重反刍；顺滑执行与重复唤醒均直接放行。
