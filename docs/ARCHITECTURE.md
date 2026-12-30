# 架构与数据流 · 生生（ASC 2.0）

> **简体中文** · [English](ARCHITECTURE.en.md)

## 系统图

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="../assets/architecture-zh-dark.svg" />
    <source media="(prefers-color-scheme: light)" srcset="../assets/architecture-zh-light.svg" />
    <img alt="生生 · Eve of RSI 自生长闭环架构（ASC 2.0 瑞士网格蓝图）" src="../assets/architecture-zh-light.svg" width="90%" />
  </picture>
</p>

母版负责生成和验证。封装器只复制显式声明的领域文件与固定的通用文件，将每个套件作为独立 Git 仓库交付。源目录与生成目录均可移动。移动套件后，宿主需要按新位置重新登记。见 [生成清单](../cell/lib/pack.mjs) · [宿主入口实现](../cell/lib/hosts.mjs)。

| 数据 | 所在位置 | 如何换设备 |
| --- | --- | --- |
| 套件代码、领域说明、验收、OKF 与规则账本 | 对应套件的 Git 历史 | 克隆独立套件，保留任务引用的历史提交 |
| 用户输入、任务状态、阶段成果和交付 | 业务项目目录 | 按项目保留输入和完整的 `.asc/tasks/<id>/`，以及相应的交付文件 |
| 环境、技能登记、未处理候选与本地回执 | 套件的 `.local/` | 依赖环境和宿主登记在新设备重建。迁机前单独确认尚待处理的候选 |
| 巡检对象和最近结果 | 心跳工作区的 `registry.json` 与 `.local/digest.json` | 按新设备的套件路径登记并运行巡检 |

## 任务和经验回流

```mermaid
flowchart TD
    A["读取领域用法、ASC 运行说明及相关 OKF"] --> B["预检并准备工具"]
    B -->|依赖可用| C["plan 后 run，或读取项目记录后 resume"]
    B -->|缺项或不兼容| D["报告具体工具与路径覆盖项"]
    D --> B
    C -->|中断或按阶段停下| E["保留项目记录、产出与哈希"]
    E --> C
    C --> F["验证交付"]
    F -->|未通过| C
    F -->|通过| G["首次回复前复盘证据和已有经验"]
    G -->|经过验证且可复用| H["learn 提交主题、索引和清单"]
    G -->|已有经验、项目特例或证据待查| I["在项目中说明并交付"]
    H -->|成功或保留失败回执| I
```

- 标准任务先记录 suite、revision、rules、runtime、输入与目标。运行中的记录指向当前步骤。成功写入阶段结果后才推进检查点。接续时核对套件名、代码差异、环境指纹、输入和阶段文件。仅规则变化时读取任务固定的历史规则。套件代码或环境不符时可用记录里的版本恢复。有已交付记录时可重新校验结果。见 [任务实现](../cell/lib/task.mjs)。
- 生产交付调用领域适配器的 `verify`。套件的领域检查由 `test` 提供，多用于冷启动、巡检或候选规则验收。两个检查都可覆盖真实领域行为，具体范围以适配器为准。见 [领域包编写](../creator/AUTHORING.md)。
- 完成业务验收后，助手对照 OKF 去重和判断适用范围。`learn` 返回 Git 提交和知识主题路径。经验主题提供可复用的方法，规则变更由带来源和验收依据的独立事件发布。见 [运行说明](../cell/ASC-RUN.md) · [经验写入](../cell/lib/knowledge.mjs) · [规则实现](../cell/lib/rules.mjs)。

## 运行环境和维护入口

| 入口 | 状态或回执 | 常见用途 |
| --- | --- | --- |
| `bind --host` | 写入已登记技能目录和本地登记记录 | 首次接入宿主 |
| `audit` | 核对已装环境、已登记入口、领域验收 | 检查当前状态 |
| `pulse` | 按需重建环境、修复已登记入口、运行领域验收和处理候选 | 单套件维护与心跳巡检 |
| `rebuild --ref <commit>` | 按指定 Git 版本的配置重建运行环境 | 复验特定依赖版本。恢复全部代码时同时检出所需提交 |
| `contract` / `resolve` | 输出 `< 500B` 契约卡片或按 `consumes` 白名单解析提供方公开入口 | 低上下文跨套件协作与便携包寻址（[寻址器](../cell/lib/resolve.mjs)） |
| `heartbeat.mjs run` / `graph` | 汇总所有登记套件的 `pulse` 结果并校验全图契约 DAG（零环路、零传递三角、隔离防火墙） | 定期或人工巡检与爆炸半径分析（[拓扑门禁](../cell/lib/topology.mjs)） |

Windows 启动器定位已有 Node.js 与 Git，并在进程内传递所选 Git 路径。环境接口按领域声明准备依赖。文本样例无需领域安装，Python 样例使用系统解释器创建私有 venv，带 npm 锁的适配器可用已锁定的依赖。见 [Windows 快速开始](WINDOWS.md) · [环境实现](../cell/lib/env.mjs) · [心跳用法](../hub/README.md)。
