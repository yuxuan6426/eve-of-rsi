# AI Ping (`aiping`) 平台隔离档案

- **官网与文档**：https://aiping.cn
- **OpenAI 兼容 Base URL**：`https://aiping.cn/api/v1`
- **默认密钥变量**：`AIPING_API_KEY`（支持 Windows 用户环境变量与 `.env` 文件；多队员扩展可按 `AIPING_API_KEY_1`、`AIPING_API_KEY_2` 或在 `fleet` 槽位清单中显式声明）
- **零消耗探针接口**：
  - 余额查询：`GET /api/v1/user/remain/points`，返回 `data.gift_remain`、`data.recharge_remain`、`data.total_remain`（单位：CNY）
  - 模型清单：`GET /api/v1/models`，返回在线聚合模型列表（涵盖 DeepSeek、Qwen3、GLM、Kimi、MiniMax 等）

## 平台能力与路由特性

- **网络连通性**：国内直连可用，单 Key 场景默认直连即可。
- **多模态识图**：支持标准 `messages[].content` 图像输入（`image_url` data URL）；实测推荐优先 `GLM-4.5V`（延迟约 2.1s，图表与数字读取稳定），备选 `Qwen3-VL-30B-A3B-Instruct`。
- **可选扩展参数**：支持通过 `routeProvider` / `extraBody.provider` 指定底层服务商，或通过 `enableThinking` / `extraBody.enable_thinking` 控制思考模式；高吞吐短文本与结构化 JSON 批处理建议设 `enableThinking: false`（实测 `Qwen3-32B` + `DeepSeek-V3.2` p50 ≈ 1.9s，JSON 合法率 100%）。
- **多 Key 慢并发建议**：单 Key 保持 2 并发叠加随机错峰；多队员 Key 同时在单机运行时，优先为每个槽位配置独立 `proxyUrl`（`AIPING_API_KEY_1_PROXY` 等），无代理条件时由引擎自动启用增强软隔离（单槽位并发 1 + 同平台串行错峰 + 互斥客户端请求头轮廓）。

<!-- compute-fleet:calibration:start -->
## 实测校准口径（自动回写）

- **校准时间**：`2026-12-31T11:20:42.356Z`（模式：`gentle`）
- **探针模型**：`Qwen3-32B`
- **默认输出上限策略**：支持省略 `max_tokens`（释放模型原生完整输出上限）
- **实测推荐超时**：`240000ms`（短探针延迟 `5485ms`）
- **安全并发建议**：单 Key `2`（温和校准未做压测，可传 `--mode stress` 探顶）
- **JSON 模式实测**：支持 `response_format: json_object`
- **文档口径核对**：实测接口行为与文档口径一致，可按校准上限满额释放模型输出
<!-- compute-fleet:calibration:end -->
