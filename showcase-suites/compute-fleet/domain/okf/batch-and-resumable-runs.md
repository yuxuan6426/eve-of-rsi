---
{"type":"method","title":"批处理引擎、AIMD 与断点续跑","description":"JSONL 原子检查点、429 AIMD 控速、402 槽位故障转移与吞吐遥测"}
---

# 批处理引擎、AIMD 与断点续跑

## 产物与检查点结构

每次批处理运行输出到 `--out <run-dir>`：
- `results.jsonl`：每完成一条立即 `fsync` 追加一条 JSON 记录（含 `custom_id`、`providerId`、`slotId`、`model`、`latencyMs`、`usage`、`content`，结构化任务附带 `jsonValid` 与 `parsedJson`）。
- `errors.jsonl`：重试耗尽后的失败条目明细（密钥已自动脱敏）。
- `run-config.json`：无明文密钥的运行参数快照，供 `cli.mjs resume --run <run-dir>` 一键断点续跑。
- `summary.json`：汇总完成率、RPM、吞吐 `tok/s`、延迟 `p50/p95`、按模型与按槽位拆分统计，以及 `--track-balance` 开启时的余额前后差值。

## 限流与配额容错

- **HTTP 429**：触发该槽位的 AIMD 控制器——并发上限折半（最低至 `aimdMinConcurrency`），应用 `Retry-After` 或指数退避；当同编队存在其他健康槽位时自动重排至其他槽位，连续 4 次成功后平滑恢复并发 +1。
- **HTTP 402 / 配额耗尽**：立即将该槽位标记为 `exhausted` 摘除，并将队列中剩余任务无缝切换至同平台或跨平台其他健康槽位继续消耗。
