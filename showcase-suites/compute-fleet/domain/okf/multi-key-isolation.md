---
{"type":"method","title":"多 Key 槽位隔离与慢并发调度","description":"多队员多平台 Key 在单机编队运行时的自适应代理隧道与无代理增强软隔离策略"}
---

# 多 Key 槽位隔离与慢并发调度

当一名队长在同一台设备上协同调度多名队员的第三方平台 Key 时，吞吐应靠**跨平台、跨槽位横向叠加**，而不是把单个 Key 拉到突发高并发。

## 隔离策略矩阵

| 场景 | 生效模式 (`egressMode`) | 单 Key 并发 | 跨槽位行为 |
| --- | --- | --- | --- |
| 同平台仅 1 个槽位 | `single-slot-direct` / `single-slot-proxy` | `perKeyConcurrency`（默认 2） | 随机错峰 + 独立连接池 |
| 同平台 ≥2 槽位且各自绑定不同 `proxyUrl` | `distinct-proxies` | `perKeyConcurrency`（默认 2） | 各自独立代理隧道并行 + 互斥客户端请求头轮廓 |
| 同平台 ≥2 槽位但缺少独立代理（`isolationMode=auto`） | `shared-soft-isolated` | 自动压至 `1` | 同平台串行错峰（900–2400ms 随机间隔）+ 短连接不复用 + 互斥请求头轮廓；跨平台仍并行 |
| 同平台 ≥2 槽位缺少独立代理且 `isolationMode=strict-proxy` | 直接拦截 (`DISTINCT_PROXY_REQUIRED`) | 0 | 拒绝启动，要求补齐各槽位独立代理 |
| 同平台 ≥2 槽位误绑相同 `proxyUrl` | 直接拦截 (`DUPLICATE_SLOT_PROXY`) | 0 | 防止配置疏漏导致共享出口 |

## 实操建议

1. 具备代理基建时，在 `.env` 中按 `AIPING_API_KEY_1_PROXY=http://...`、`AIPING_API_KEY_2_PROXY=http://...` 为每个队员槽位配对独立出口。
2. 仅做常规批处理时，默认省略跑前/跑后定时余额探针，仅在需要核算消耗时显式传入 `--track-balance`。
3. 本机用户主目录路径默认在发包前脱敏为 `<LOCAL_HOME>`，避免 Prompt 泄露个人主机目录特征。
