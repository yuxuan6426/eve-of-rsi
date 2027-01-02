# OpenCode × CC Switch 模型外包调度套件

将不便于直接接入业务代码、但已由用户在 **CC Switch** 中预先配置好的外部模型，统一经由 **OpenCode CLI** 调度执行单次与批量外包任务，既为主 Agent 节约额度，又确保每一笔请求完整写入 OpenCode 会话日志供 **CC Switch → 用量统计（会话日志）** 实时监控异常与资源消耗。

详细机制、Windows 运行细节与日志口径见 [OKF 知识库索引](okf/index.md)。

## 核心铁律（代码级强约束）

1. **全量经由 OpenCode CLI 执行（`executionChannel = "opencode-cli"`）**：本套件所有外包推理均通过 `opencode run --model <provider/model> --format json --title "<tag>"` 发起，不直接向模型厂商上游 HTTP 接口发包，确保 CC Switch 可持续同步并监控全部调用日志、Token 消耗与异常状态。
2. **优先调度 CC Switch 已配置模型**：每次派发前先读取 `~/.config/opencode/opencode.json`（同时兼容 `provider` 与 `providers` 字段）及 `opencode models` 实测清单，核验目标 `provider/model` 已就绪；默认要求命中用户已配置的 Provider（如需临时使用 OpenCode 内置免费模型，可显式传入 `--allow-unconfigured` 或通过规则配置放行）。
3. **强制可追踪会话标题与非归档策略**：每次调用自动写入规范化 `--title`（默认前缀 `[outsource:<task>]`），且默认不启用 `--archived`，便于在 OpenCode 与 CC Switch 中按任务维度快速检索与排障。
4. **Windows 无卡死与零密钥泄露**：子进程固定 `stdin: 'ignore'`，支持 `opencode.CMD` / `opencode.exe` 自动解析；所有回执、日志、清单均自动脱敏，绝不输出明文 `apiKey` 或鉴权头。

## 专用 CLI 用法

```bash
# 1. 零消耗探测当前 CC Switch / OpenCode 已配置与可用模型清单（自动脱敏）
node <suite>/domain/cli.mjs discover

# 2. 单次外包任务（自动写入可追踪标题并在 CC Switch 会话日志中可见）
node <suite>/domain/cli.mjs run \
  --model stepcanvas/step-canvas-internal \
  --task ui-review \
  --prompt "请审查 src/App.tsx 的可访问性并输出修改建议" \
  --dir . \
  --out ./.opencode-runs/ui-review.json

# 3. 从文件或目录启动可断点续跑的批量外包任务（每条独立 OpenCode 会话，支持并发与自动跳过已完成项）
node <suite>/domain/cli.mjs batch \
  --manifest ./tasks/outsource-batch.json \
  --out ./.opencode-runs/batch-v1 \
  --concurrency 2

# 4. 中断后一键续跑与进度查询（零重复消耗）
node <suite>/domain/cli.mjs resume --run ./.opencode-runs/batch-v1
node <suite>/domain/cli.mjs status --run ./.opencode-runs/batch-v1

# 5. 只读查看近期 OpenCode 外包会话日志、Token 消耗与异常汇总（与 CC Switch 同源）
node <suite>/domain/cli.mjs logs --prefix "[outsource:" --limit 20
```

## 标准 ASC 2 检查点任务（离线校验与调度计划编译）

发起大批量外包前，可使用标准 ASC 2 检查点入口执行纯本地离线策略核验与计划编译，确认模型合规、通道锁定为 `opencode-cli` 并留存 SHA-256 计划回执：

```bash
node <suite>/asc.mjs plan --project . --task outsource-check --goal "校验并编译 OpenCode 外包调度计划" --input task.json --output compiled-plan.json
node <suite>/asc.mjs run --project . --task outsource-check
```

## 规则扩展键（`rules.json`）

可通过 `asc.mjs apply` / `queue` 在不改源码的前提下演进调度策略：
- `defaultModel` (`provider/model` 字符串)：未显式指定 `--model` 时的默认外包模型。
- `requireConfiguredProvider` (布尔，默认 `true`)：是否仅允许调度在 `opencode.json` 中显式配置的 Provider。
- `defaultConcurrency` (`1..8` 整数，默认 `2`)：批量外包默认并发会话数。
- `defaultTimeoutSec` (`30..1800` 整数，默认 `300`)：单个 OpenCode 会话超时秒数。
- `titlePrefix` (`string`，默认 `[outsource]`)：写入 OpenCode 会话标题的统一标签前缀。
- `blockedModelPatterns` (`string[]`)：按正则拦截禁止外包的模型 ID。
