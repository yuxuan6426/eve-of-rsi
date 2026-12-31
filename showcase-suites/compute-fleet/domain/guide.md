# Compute Fleet（多平台多 Key 慢并发第三方算力批处理套件 · 开发版）

将大规模文本处理、结构化提取、多模态识图与限时算力配额消费从低并发 Agent 对话中解耦，交给可断点续跑的 JSONL 并发批处理管线直接执行。单个套件支持同时接入多个第三方平台与多名队员的 API Key，按平台物理隔离各自的能力清单、专属脚本与踩坑经验。

延伸细节见 [OKF 知识库索引](okf/index.md)。

## 核心架构特性

1. **双层多平台隔离存储**：
   - 内置参考平台放在 `domain/providers/<id>/`（首发提供 `aiping` 与通用 `openai-compat`）；
   - 用户新接入的第三方平台仅需提供 **`.env` 文件或系统环境变量 + 开发文档链接**，通过 `onboard` 命令自动落盘到各自独立的 `data/providers/<id>/`（含独立 `provider.json`、`okf.md`、`.env.example` 与 `scripts/`，绝不写入真实密钥，多平台互不污染）。
2. **多平台多 Key 慢并发与自适应防关联隔离**：
   - **每槽位硬隔离**：每个 Key 槽位拥有独立的 HTTP/TLS 连接池（不共享 socket）、互斥的常规开发者客户端请求头轮廓（8 套标准客户端轮廓按槽位互斥分配）、随机错峰间隔与 Prompt 本机用户目录路径自动脱敏（替换为 `<LOCAL_HOME>`）；
   - **自适应双模策略（默认 `isolationMode: "auto"`）**：
     - 具备独立代理基建时：按槽位绑定各自独立的 `proxyUrl`（零依赖 HTTP `CONNECT` + TLS 隧道），并强校验同平台多 Key 不得误绑同一代理；
     - 无代理条件时：同平台多槽位自动降级为**增强软隔离**（单槽位并发压至 `1`、同平台槽位间串行错峰避免同 IP 齐发、关闭同平台长连接复用、加权随机挑选槽位），而不同平台之间仍保持并行推进；
     - 也可通过 `rules.json` 或 `--isolation-mode strict-proxy` 切换为多 Key 强代理隔离模式。
3. **高吞吐批处理与断点续跑**：
   - 支持单平台单 Key、单平台多 Key、跨平台多 Key 混合编队（`fleet`）；
   - 内置单槽位 **429 AIMD 自适应降速与恢复**、**402/配额耗尽自动摘除与故障转移**、多模型分片/扇出、文本/严格 JSON/多模态本地识图，以及 `fsync` 原子落盘的 JSONL 断点续跑（`resume` 零重复消耗）。

## 常用 CLI 工作流

```bash
# 1. 查看已接入平台（含内置与 data/providers/ 用户隔离平台）
node <suite>/domain/cli.mjs providers

# 2. 快速接入任意新第三方平台（仅需 env 变量或 env 文件 + 开发文档链接，加 --verify 自动实测校准并回写口径）
node <suite>/domain/cli.mjs onboard \
  --provider my-cloud \
  --doc-url https://docs.example.com/api \
  --base-url https://api.example.com/v1 \
  --env-var MY_CLOUD_API_KEY \
  --balance-path /user/balance \
  --verify

# 2b. 对已接入平台运行实测校准（默认 gentle 核验延迟/最大输出阶梯/JSON/文档口径；--mode stress 阶梯探顶并发并在首遇 429 收敛）
node <suite>/domain/cli.mjs calibrate --provider aiping --mode gentle
node <suite>/domain/cli.mjs calibrate --provider aiping --mode stress --max-stress-concurrency 8

# 3. 零消耗探针：核对余额、在线模型清单与槽位隔离状态（默认探测 aiping）
node <suite>/domain/cli.mjs probe --provider aiping --models

# 4. 查看内置高频配方并派生项目任务目录
node <suite>/domain/cli.mjs recipes
node <suite>/domain/cli.mjs init-task --recipe structured-extract --dir ./tasks/extract-demo --provider aiping --models Qwen3-32B,DeepSeek-V3.2

# 5. 预演、运行与断点续跑（支持 --limit 分段控制与 --track-balance 前后余额核对）
node <suite>/domain/cli.mjs run --manifest ./tasks/extract-demo/task.json --out ./runs/demo-1 --dry-run
node <suite>/domain/cli.mjs run --manifest ./tasks/extract-demo/task.json --out ./runs/demo-1 --track-balance
node <suite>/domain/cli.mjs resume --run ./runs/demo-1 --track-balance
node <suite>/domain/cli.mjs status --run ./runs/demo-1
```

## 标准 ASC 2 离线计划校验

```bash
node <suite>/asc.mjs plan --project . --task fleet-check --goal "校验多平台多 Key 批处理计划与隔离策略" --input task.json --output compiled-plan.json
node <suite>/asc.mjs run --project . --task fleet-check
```

## 规则扩展键（`rules.json`）

- `isolationMode` (`"auto" | "strict-proxy" | "soft"`，默认 `"auto"`)：多 Key 槽位防关联隔离模式。
- `perKeyConcurrency` (`1..16`，默认 `2`)：单 Key 默认慢并发上限。
- `maxTotalConcurrency` (`1..64`，默认 `16`)：全编队总并发上限。
- `minJitterMs` / `maxJitterMs` (`0..10000` / `0..30000`，默认 `350` / `1400`)：单槽位请求错峰随机窗口。
- `sharedGapMinMs` / `sharedGapMaxMs` (`0..15000` / `0..30000`，默认 `900` / `2400`)：无代理软隔离模式下同平台跨槽位随机间隔。
- `headerProfileMode` (`"per-slot" | "minimal" | "fixed"`，默认 `"per-slot"`)：客户端请求头轮廓分配模式。
- `sanitizeLocalPaths` (`boolean`，默认 `true`)：发送前自动脱敏本机用户主目录路径。
- `blockedModelPatterns` (`string[]`，默认 `[]`)：按需配置的模型拦截正则列表。
- `aimdMinConcurrency` (`1..16`，默认 `1`) / `aimdCooldownMs` (`500..60000`，默认 `3000`)：429 AIMD 降速底线与基础退避时间。
- `defaultMaxSpend` (`number | null`，默认 `null`)：可选默认消费上限提示。
