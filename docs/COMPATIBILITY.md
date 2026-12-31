# 兼容范围与发布证据

## 首发可用表达

> **生生 · Eve of RSI**（协议系列 **ASC 2.0** · 当前发行版 **`v2.2.1`**）支持 Windows 与 POSIX 上的 WorkBuddy、Codex、Antigravity 与 Claude Code 技能接入。套件以原生极简薄入口加载统一运行说明，借助项目检查点接续任务，经版本化契约端口组合，并在领域验收后通过 OKF 传递经过验证的新方法。

首发使用本机 Node.js 24+ 和 Git，其他依赖随领域包而定。体验与实测范围如下：

- **Windows 启动器**：跳过 PATH 首位的 Node 22.23.4，使用后续 Node 24.15.0；直接调用旧 Node 或指向缺失 Git 均明确报错；含中文和空格的目录、参数、检查点与交付通过（PowerShell 7 启动通过；Windows PowerShell 5.1 受执行策略限制时走 Node 绝对路径入口）。
- **WorkBuddy**：实验入口在真实业务会话读取 ASC 运行说明与 OKF 并在首次交付前执行 `learn`；正式部署的技能文件与绑定通过审计。
- **Codex**：本地正式套件的技能入口与绑定通过审计，在独立副本完成真实课件执行与文件核对（当前以 Windows 本机为主）。
- **跨会话与迁移**：母版覆盖真实中断与跨进程接续；套件改名、代码或环境指纹变化时拒绝误续跑并保留原版本恢复路径；旧版入口通过迁移工具复核。
- **环境准备**：启动器探测本机常用工具，Python 样例创建私有 venv，npm 验收覆盖锁定依赖重建与版本回退（空白 Windows 整机与跨架构覆盖持续扩展）。
- **其他系统及宿主**：满足 Node.js 24+ 与 Git 要求时可通过 Node CLI 直接调用，其他宿主须支持同类薄入口发现。

## 可随克隆重放的结果

母版 ASC 2.0（发行版 `v2.2.1`）功能基线运行源码检查与 **16 个自动化测试**（[自动化用例](../test/acceptance.test.mjs)、[壳层生命周期用例](../test/shell-lifecycle.test.mjs) 与 [契约拓扑门禁用例](../test/topology.test.mjs)），全数通过。测试覆盖独立生成、冷启动、真实 Git 提交、入口维护、强制中断、续跑、规则发布与撤回、Python 及 npm 环境重建，以及 `asc.mjs ensure` 毫秒级快路径与慢路径自愈、`asc.mjs compact` 多 epoch 无损归档压缩、三宿主（Antigravity / Codex / Claude Code）壳层 Hook（`SessionStart` / `PostToolUse` / `Stop`）协议、防循环门禁、`< 500B` 契约卡、白名单 `resolve`（含 `ASC_SUITE_MAP`）与工作区零三角 DAG 拓扑门禁。见 [验收记录](VERIFICATION.md)。

文本示例的输入是“甲”、空行和“乙”。按照仓库上手步骤，结果为 `{"lines":2,"characters":2}`，末尾有 LF。这个结果文件的 SHA-256 为

```text
6c3d2de16a9885cb39e04400866313ff3de83d7328f143a96bc81a12c4b238b8
```

提交 ID 和本地运行环境指纹随实际生成的仓库及主机而变化。仓库示例可核对内容、状态与同一次运行对应的文件指纹。见 [Windows 演示步骤](WINDOWS.md)。

## 真实生产实践摘要

除本仓库可零依赖复跑的文本与 Python 样例外，ASC 2.0 也在本机多套件生产工作区完成真实业务验证：

- **品牌化办公 Bot 工坊（[`asc-bot-forge`](https://github.com/yuxuan6426/asc-bot-forge)）**：独立 ASC 2.0（`v2.2.1`）细胞仓库，覆盖声明式 `bot-spec.json`、1+12 模型矩阵、双端受限 MCP、`ASC_SUITE_MAP` 零前置多套件契约注入与安装包零泄露扫描，固化“开发态遵循 ASC 2.0，客户裸机安装即用”的交付链路。
- **解耦多模态音视频与教学动画组群（`media-evidence` / `video-voice` / `video-assembly` / `physanim`）**：各自隔离 Conda/Python 与 FFmpeg 锁环境，通过 48kHz PCM WAV 与词级时间码工件协议及版本化 `exports / consumes` 端口平级接力，升级任一单点不击穿整条流水线。
- **`targeted-resume` 岗位定制简历（[`yuchen486/targeted-resume`](https://github.com/yuchen486/targeted-resume)）**：私有履历严格留在本地数据边界，跨会话通过 `growth` 持续入账并可撤回，输出 A4 单页 PDF/HTML 并通过 `audit:copy`、`inspect:pdf` 与无损历史压缩实测。
- **跨宿主壳层自愈与双台账隔离工作区**：Antigravity / Codex / Claude Code 三宿主 `asc-hook.mjs` 替代系统计划任务，启动零子进程自愈薄入口且稳态零上下文开销，生产与开发台账硬隔离。
- **跨进程交互验收（几何画板案例）**：验证检查点中断、另一进程接续、原生重开保存与逐页 SHA-256 核验，以及 OKF 经验经反证后的适用条件收敛。

上述案例涉及的私有业务原件与单机日志由独立本地边界保管。公开可完整克隆复现的参考工作区位于本仓库 `workspace-showcase` 分支，仓库内开箱演示使用文本与 Python 样例。
