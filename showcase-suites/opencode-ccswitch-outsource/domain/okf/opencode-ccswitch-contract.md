---
{"type":"concept","title":"OpenCode 与 CC Switch 协同契约"}
---

# OpenCode 与 CC Switch 协同契约

## 为什么必须走 OpenCode CLI 而不是直连上游 API

CC Switch 的「用量统计 → 会话日志」通过扫描 OpenCode 本地 SQLite 数据库（`~/.local/share/opencode/opencode.db` 中的 `session_v2` 与 `session_message`）来统计请求数、输入/输出/推理/缓存命中 Token 与异常状态。

如果脚本绕过 OpenCode 直接用 HTTP 请求模型接口，CC Switch 同步日志会显示 `新增 0 条`，用户无法在统一面板中监控异常与资源消耗。因此本套件强制约定：

1. **所有外包推理必须通过 `opencode run` 发起**，不发起上游 LLM HTTP 直连。
2. **默认不传 `--archived`**，避免会话在列表与日志同步中被隐藏。
3. **每次派发统一注入 `--title "[outsource:<task>] <itemId>"`**，方便在 CC Switch 与 OpenCode 中按任务检索与审计。

## 模型发现口径（双字段兼容）

`~/.config/opencode/opencode.json` 中既可能存在单数键 `provider`（例如 CC Switch 同步写入的主配置），也可能存在复数键 `providers`（用户附加的自定义 Provider）。`discover` 会合并读取两个键、脱敏忽略 `apiKey`，并结合 `opencode models` 实测清单与 `~/.cc-switch/cc-switch.db`（只读）输出完整模型映射。
