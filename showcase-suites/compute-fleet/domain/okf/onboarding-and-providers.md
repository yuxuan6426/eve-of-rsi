---
{"type":"method","title":"多平台隔离接入与配置规范","description":"通过双层隔离目录与环境变量/文档链接快速接入多个第三方平台"}
---

# 多平台隔离接入与配置规范

本套件通过双层目录实现“一套内核接入任意多个第三方平台、每个平台资产完全隔离”：

1. **内置参考层**（`domain/providers/<id>/`）：存放随套件分发的标准参考适配器（如 `aiping`、`openai-compat`）。
2. **用户隔离层**（`data/providers/<id>/`）：用户通过 `cli.mjs onboard` 新接入的每个平台都拥有独立目录，包含：
   - `provider.json`：Base URL、文档链接、鉴权方式、端点路径与推荐模型；
   - `okf.md`：仅属于该平台的接口细节、限流策略与踩坑记录；
   - `.env.example`：密钥与多槽位代理变量模板（真实密钥放在独立 `.env` 文件或 Windows 环境变量中，永不写入 `provider.json` 或 Git）；
   - `scripts/` 与可选 `adapter.mjs`：该平台专属的余额解析或请求体扩展钩子。

## 凭据加载优先级

单个槽位的密钥按以下顺序解析：
1. 显式传入的 `--env-file` 或平台/槽位指定的 `envFile`；
2. 当前进程环境变量 `process.env`；
3. Windows 用户级注册表环境变量 `HKCU\Environment`。

## 新平台入驻校准与全量输出释放

1. **入驻必校准**：新平台接入后执行 `cli.mjs onboard ... --verify` 或 `cli.mjs calibrate --provider <id>`（默认 `gentle`，可选 `--mode stress` 阶梯探顶并发并在首遇 429 立即收敛），自动实测延迟、可接受的最高 `max_tokens` 阶梯（优先探测省略 `max_tokens` → `32768` → `16384` → `8192` → `4096`）、`json_object` 支持度并与文档口径核对后自动回写该平台的 `provider.json`（`calibratedLimits`）与 `okf.md`。
2. **默认跑满模型输出上限（`maxTokens: "auto"`）**：批处理与全部内置配方默认不设 `1024` 类低上限，优先采用平台校准口径（支持省略时直接省略 `max_tokens` 释放模型原生输出上限，否则自动抬升至校准最大值），避免长推理/长文生成被截断；仅在用户显式指定数值时才收紧。

