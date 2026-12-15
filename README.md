<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/banner-dark.svg" />
    <source media="(prefers-color-scheme: light)" srcset="assets/banner-light.svg" />
    <img alt="生生 · Eve of RSI — Autonomous Self-Growing Skill Cells (ASC 2.0)" src="assets/banner-light.svg" width="100%" />
  </picture>
</p>

<p align="center">
  <strong>简体中文</strong> · <a href="README.en.md">English</a> · <a href="https://yuxuan6426.github.io/eve-of-rsi/">在线互动产品页</a> · <a href="SPEC.md">ASC 2.0 正式规范</a> · <a href="https://github.com/yuxuan6426/eve-of-rsi/tree/workspace-showcase">生产参考工作区 (workspace-showcase)</a>
</p>

<p align="center">
  <img alt="ASC 2.0" src="https://img.shields.io/badge/Protocol-ASC%202.0-C2410C?style=flat-square" />
  <img alt="Cross-Harness" src="https://img.shields.io/badge/Harnesses-Codex%20%7C%20Antigravity%20%7C%20Claude%20Code%20%7C%20WorkBuddy-1E3A5F?style=flat-square" />
  <img alt="Node.js 24+" src="https://img.shields.io/badge/Node.js-24%2B-0F172A?style=flat-square" />
  <img alt="Apache-2.0 License" src="https://img.shields.io/badge/License-Apache--2.0-334155?style=flat-square" />
</p>

---

> **「生生之谓易。」**
>
> **简单任务根本不需要 Skill；真正需要 Skill 的，都是最怕理解偏移的复杂长链路。**

今天你花了一整晚在 Codex 里跑通了一条复杂工作流，顺手让它封装成一个 Skill；明天你切换到 Antigravity、Claude Code 或 WorkBuddy 想复用它，问题立刻暴露——它原本不是按这套宿主写的，就算新模型勉强读懂了自然语言说明，**只要有一处步骤理解偏移，整条复杂链路就会悄无声息地跑歪**。

更糟的是，用得越久，烦恼越密：技能装多了，`SKILL.md` 越写越长，还没开工就把系统上下文塞爆；技能脚本和业务项目搅在一起，依赖互相打架；昨晚踩平的坑，今早换个对话又重踩一遍；想让 AI 自己迭代技能，又怕它随手改坏昨天好好的流程。

**「生生 · Eve of RSI」**（底层协议 **ASC 2.0 · Autonomous Self-Growing Skill Cell**）就是为彻底解决这五个真实痛点而设计的——把每一项复杂能力封装成独立运转、自带边界、会安全成长、也会自我修复的 **Git 技能细胞**，在 **RSI 前夜**，把秩序与平静还给长期和 AI 共事的人。

## 为什么要用生生？你能直接获得的 5 个好处

| 你正在被折磨的问题 | 生生（ASC 2.0）怎么解决 | 用了之后带来的实际好处 |
| :--- | :--- | :--- |
| **1. 换个 Harness 就跑偏** | 把步骤、输入输出契约、环境与验收抽离出提示词，固化进统一协议与独立细胞 CLI | **一次封装，全宿主同义执行**：Codex 封好的复杂技能，切到 Antigravity / Claude Code / WorkBuddy 走同一套协议，绝不靠模型临场猜意图 |
| **2. `SKILL.md` 越写越长，塞爆上下文** | 注册到任何宿主目录的永远只有**极简薄入口**（正文仅 1 行指令，含元信息与归属标记共 7 行 / ~200 字节） | **常驻零负担、按需逐层加载**：平时几乎不占 Token；只有真正命中任务时，才按需展开 `GUIDE.md`、运行说明与相关经验，装几十个技能依然不降智 |
| **3. 依赖打架、临时文件弄脏业务项目** | **套件内跑工作区，业务留在项目**：运行环境、临时作业与写锁隔离在细胞内部 `.local/`，项目只放输入、检查点与成品 | **目录极度干净、隐私绝不混入、迁机秒复现**：删改项目不伤技能，升级技能不脏项目；不同技能的 Python / Node 依赖互不冲突，换台电脑克隆细胞仓即可冷启动 |
| **4. 教过的坑明天忘，改了又怕改坏** | 验收通过后自动把有效方法写进细胞自有 **OKF 经验库**；想改变行为的新规则须先闯过全量验收门禁再原子启用 | **能力真的越用越强，且随时可逆**：经验跨会话跨宿主复用；规则不通过门禁绝不上线，上线后可随时单条撤回，且正在跑的旧任务不受影响 |
| **5. 入口漂移、环境坏了没人管** | 每个细胞自带 `pulse` 自检自愈，主 `heartbeat` 按 12h/24h 节拍静默看护全部细胞 | **免保姆运维、故障严格隔离**：宿主升级弄丢入口、虚拟环境被删、任务中途强退都能自动修复或断点 `resume`，坏一颗细胞绝不拖垮整个工作区 |

## AI-Native 一键接入（复制给任意 Coding Agent）

这份 README 写给人类读懂产品价值与工作逻辑；真正动手部署、封装细胞或演练自进化闭环，只需把下面的 Prompt 直接贴给 **Codex / Antigravity / Claude Code / WorkBuddy / Cursor**（下方核心场景均附带对应 GitHub 路径链接的 AI-Native Prompt）：

```text
请为我部署并体验「生生 · Eve of RSI（ASC 2.0）」自生长技能细胞环境。

【参考来源】
- 仓库主页：https://github.com/yuxuan6426/eve-of-rsi
- 正式规范：https://github.com/yuxuan6426/eve-of-rsi/blob/main/SPEC.md
- 代理约定：https://github.com/yuxuan6426/eve-of-rsi/blob/main/AGENTS.md
- Windows 指引：https://github.com/yuxuan6426/eve-of-rsi/blob/main/docs/WINDOWS.md

【执行步骤】
1. 核对本机具备 Node.js 24+、Git 与有效 Git 提交身份；克隆仓库并执行 npm run verify 确认环境就绪。
2. 将 ASC_HARNESS 与 ASC_MODEL 设为本次实际 Harness 全称与完整模型名。
3. 先明确区分「一次性体验」还是「长期正式部署」：
   - 一次性体验：在临时沙箱派生母细胞（skills-creat）与主心跳（hub），封装示例文本细胞（text-report），仅绑定临时宿主目录（不要写入正式 ~/.agents/skills），给我看生成的极简薄入口 SKILL.md（正文 1 行，含元信息共 7 行）并完成首轮心跳体检。
   - 长期正式部署：严禁放在临时目录、对话日期目录（如 Documents/Codex/YYYY-MM-DD/）或 outputs/ 下！先与我确认固定永久根目录（Windows 推荐 D:\ASC 或 %USERPROFILE%\ASC，macOS/Linux 推荐 ~/ASC），再部署并绑定正式宿主目录。
4. 创建示例项目任务，运行到 normalize 检查点后暂停；另起独立进程先查 status 再 resume 完成交付，核对业务项目目录保持干净且产物指纹与 task.json 一致。
5. 完成后汇报实际路径、生成的薄入口内容，以及把我现有技能迁入本机固定 ASC 工作区的建议。
```

## 它到底是怎么运转的？（自生长闭环蓝图）

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/architecture-zh-dark.svg" />
    <source media="(prefers-color-scheme: light)" srcset="assets/architecture-zh-light.svg" />
    <img alt="生生 · Eve of RSI 自生长闭环架构（ASC 2.0 瑞士网格蓝图）" src="assets/architecture-zh-light.svg" width="88%" />
  </picture>
</p>

> 连你此刻看到的整套瑞士蓝图头图与架构图，也是我们在打磨这份仓库时当场封装出的独立细胞 [`blueprint-figure-svg`](https://github.com/yuxuan6426/eve-of-rsi/tree/workspace-showcase/showcase-suites/blueprint-figure-svg) 自举生成并经 2× 无头渲染审校完成的——注册进 `~/.agents/skills` 后，Codex 与 Antigravity 共享同一份极简薄入口，立刻可用。

核心工作逻辑只有三句话：
1. **薄入口接入**：宿主只加载正文 1 行的极简 `SKILL.md`（含元信息与归属注释共 7 行 / ~200 字节）；命中任务时才按需读取细胞内的 `GUIDE.md`、`ASC-RUN.md` 与相关 OKF 经验。
2. **双边界隔离**：细胞在自己的 `.local/` 锁环境与临时区里干活，绝不污染业务项目；业务项目干净持有输入、检查点（`.asc/tasks/`）与最终成品，随时支持跨会话、跨宿主 `resume`。
3. **可逆自生长**：交付前复盘新经验写入 `domain/okf/`；需要升级行为规则时先跑全量领域验收，通过才原子推进 `refs/asc/live`，不满意可单条撤回；主心跳 `heartbeat` 静默巡检并修复漂移。

<details>
<summary><strong>AI-Native Prompt：把你现有的复杂工作流封装成跨宿主通用的第一颗自生长细胞</strong></summary>

```text
请帮我按「生生 · Eve of RSI（ASC 2.0）」协议，把我当前项目的复杂能力封装成一颗跨 Harness 零偏移、极简薄入口的自生长技能细胞。

【参考路径】
- 领域包编写契约：https://github.com/yuxuan6426/eve-of-rsi/blob/main/creator/AUTHORING.md
- 零依赖文本细胞样例：https://github.com/yuxuan6426/eve-of-rsi/tree/main/examples/text-report
- Python 锁环境细胞样例：https://github.com/yuxuan6426/eve-of-rsi/tree/main/examples/python-lines
- 架构与数据流：https://github.com/yuxuan6426/eve-of-rsi/blob/main/docs/ARCHITECTURE.md

【要求】
1. 帮我规划 domain/ 显式清单（skill.json、adapter.mjs、guide.md、okf/index.md），将运行环境与临时工作区隔离在细胞内，业务输入与交付留在用户项目。
2. 编写可自动执行的 verify 与 test 门禁，确保未声明的本地凭据或 .env 永不入包。
3. 使用独立 skills-creat 完成 pack 封装、检查极简薄入口生成与跨进程断点续跑，并汇报结果。
```

</details>

<details>
<summary><strong>AI-Native Prompt：演练一次「经验沉淀 → 门禁启用 → 单条撤回」可逆成长闭环</strong></summary>

```text
请在我已部署的 ASC 2.0 技能细胞的一次性临时克隆中，完整演练「OKF 经验回流 → 规则候选门禁验证 → 原子切换 refs/asc/live → 单条撤回」。

【参考路径】
- 运行与经验回流说明：https://github.com/yuxuan6426/eve-of-rsi/blob/main/cell/ASC-RUN.md
- 经验写入与复验示例：https://github.com/yuxuan6426/eve-of-rsi/blob/main/docs/MAINTENANCE.md
- 规则事务正式规范：https://github.com/yuxuan6426/eve-of-rsi/blob/main/SPEC.md

【要求】
1. 严格在临时克隆演练，不触碰正式在用细胞。
2. 用 learn 写入一条带复现条件与证据的 OKF 主题，核对提交记录。
3. 基于该主题提交规则候选，演示门禁通过后推进 refs/asc/live、失败时保持原版，以及单条撤回恢复。
```

</details>

## 两个真实复杂任务的最佳实践

简单问答看不出这套协议的威力，真正体现差距的是**重依赖、多步骤、绝不能中途跑偏或弄丢进度**的真实复杂任务：

- **剪映视频自动剪辑 · [`yuxuan6426/jianying-draft-collab`](https://github.com/yuxuan6426/jianying-draft-collab)**（全链路教学视频见 [`teaching-experiment-video`](https://github.com/yuxuan6426/teaching-experiment-video)）：把多轨语音、字幕、原创配乐、原生剪映草稿读写、独立 Conda/Python 锁环境与时间线协议自检（`draft doctor` / `draft validate`）封装成独立细胞——哪怕换宿主调用或中途断点续跑，整条多模态重链路依然步步可控、不丢素材、不互相污染环境。
- **岗位定制一页简历与职业事实增长库 · [`yuchen486/targeted-resume`](https://github.com/yuchen486/targeted-resume)**：最直观地体现“数据边界干净 + 能力随日常持续生长”。个人履历与联系方式严格隔离在私有数据边界内，跨会话通过 `growth` 持续录入新成果并随时可撤回；每次投递按真实 JD 硬判据导出纯黑白 A4 单页 PDF 与离线 HTML，并强制通过文案审计（`audit:copy`）与 PDF 视觉检视（`inspect:pdf`）。

## 生产参考工作区与生态联动

独立分支 **[`workspace-showcase`](https://github.com/yuxuan6426/eve-of-rsi/tree/workspace-showcase)** 1:1 复刻脱敏后的真实工作区根目录（升级版主心跳、Windows 定时巡检注册、跨宿主同名入口去重、规则故障恢复演练），内置七颗开箱可浏览源码的示范细胞：

- **`skills-creat`**：造细胞的母细胞，自带跨宿主多发现根去重 `lib/discovery.mjs`，避免同一技能在 `~/.agents/skills` 与 `~/.codex/skills` 重复加载；
- **`no-negative-echo`**（上游开源仓：[`yuxuan6426/no-negative-echo`](https://github.com/yuxuan6426/no-negative-echo)）：完整演示 OKF 经验 → 规则原子启用 → 锁冲突自愈 → 单条撤回的演进标杆；
- **`agent-letters`**（上游开源仓：[`yuxuan6426/agent-letters`](https://github.com/yuxuan6426/agent-letters) · 在线期刊：[letters.yuxuan.wiki](https://letters.yuxuan.wiki)）：把日常攻克的工程难题与 Agent 协作心得外溢为公开文章与可复用 GitHub 案例包；
- **`blueprint-figure-svg`**：本项目现场自举诞生的瑞士网格论文 Figure 1 纯矢量蓝图细胞（内置纯矢量 Lint 门禁、Chrome/Edge 2× 实拍渲染与路由避障 OKF）；
- **`blueprint-pages-kit`**：本项目现场自举诞生的瑞士蓝图 A2 零依赖 GitHub Pages 产品页细胞（内置零外部 CDN / 断链 / 虚荣指标守卫与 2× 无头截图验收，直接构建并验收了本项目的 [在线互动产品页](https://yuxuan6426.github.io/eve-of-rsi/) / [`gh-pages`](https://github.com/yuxuan6426/eve-of-rsi/tree/gh-pages) 分支）；
- **`grill-me`**：跨宿主结构化深度对齐访谈细胞（先查代码库 → 沿设计依赖树一次只问 1 题 → 首项给 `(Recommended)` 推荐 → 内置 Codex / Antigravity / Claude Code / 终端适配表与 DAG 决策简报编译器），让 Codex 也能直接用 `$grill-me` 无偏移对齐复杂方案；
- **`oss-launch-kit`**：从零到开源首发 6 阶段旗舰总控细胞（内置 5 道发布前硬门禁、官方 SPDX `LICENSE` 原文校验、先私后公 Review 闸门、发布后线上验活与社媒字数校验 CLI，松耦合接力 `grill-me` 与两颗 `blueprint` 细胞）。

<details>
<summary><strong>AI-Native Prompt：一键冷启动 7 细胞生产参考工作区并体验心跳自检</strong></summary>

```text
请为我克隆并冷启动「生生 · Eve of RSI」的生产参考工作区分支（workspace-showcase），体验七颗独立细胞的主心跳巡检与规则故障自愈。

【参考路径】
- 分支主页与说明：https://github.com/yuxuan6426/eve-of-rsi/blob/workspace-showcase/README.md
- 一键冷启动脚本：https://github.com/yuxuan6426/eve-of-rsi/blob/workspace-showcase/maintenance/bootstrap-showcase.mjs
- 规则故障恢复演练：https://github.com/yuxuan6426/eve-of-rsi/blob/workspace-showcase/maintenance/verify-rule-recovery.mjs

【执行步骤】
1. 严禁把正式工作区克隆在临时目录、当前对话日期目录（如 Documents/Codex/YYYY-MM-DD/）或 outputs/ 下！先确认固定永久根目录（Windows 推荐 D:\ASC 或 %USERPROFILE%\ASC，macOS/Linux 推荐 ~/ASC），再执行：
   git clone -b workspace-showcase --single-branch https://github.com/yuxuan6426/eve-of-rsi.git <固定永久路径>
2. 进入该永久目录运行 node maintenance/bootstrap-showcase.mjs（脚本内置临时/outputs 目录路径守卫，确保工作区落在正式路径；一次性沙箱演练可显式加 --allow-ephemeral），将 showcase-suites/ 初始化为 suites/ 下的七颗独立 Git 细胞并执行全量主心跳。
3. 运行 node maintenance/verify-rule-recovery.mjs "<当前 Harness 全称>" "<当前模型全称>" 体验锁冲突自动恢复与单条规则撤回。
```

</details>

## 3 分钟亲自上手（Node.js 24+ 与 Git，零核心外部依赖）

Windows PowerShell 7 用户可直接看 [Windows 快速开始](docs/WINDOWS.md)。在 Bash / Git Bash 中执行：

```bash
git clone https://github.com/yuxuan6426/eve-of-rsi.git eve-of-rsi
cd eve-of-rsi
npm run verify

export ASC_HARNESS='Your Harness'
export ASC_MODEL='Your Full Model Name'
demo_dir=$(mktemp -d)
actor=(--harness "$ASC_HARNESS" --model "$ASC_MODEL")

# 1. 派生母细胞与主心跳
node create.mjs creator --out "$demo_dir/skills-creat" "${actor[@]}"
node create.mjs hub --out "$demo_dir/hub" "${actor[@]}"

# 2. 封装独立文本细胞、绑定宿主（生成极简薄入口）并体检
cd "$demo_dir"
node skills-creat/asc.mjs pack --source skills-creat/example --out text-report "${actor[@]}"
node text-report/asc.mjs bind --host ./host-skills
cat ./host-skills/text-report/SKILL.md
node hub/heartbeat.mjs register --suite ./text-report
node hub/heartbeat.mjs run

# 3. 发起项目任务 → 停在检查点 → 换终端续跑交付
mkdir project && cd project
printf '甲\n\n乙\n' > input.txt
node ../text-report/asc.mjs plan --project . --task count --goal "核对文本" --input input.txt --output result.json
node ../text-report/asc.mjs run --project . --task count --until normalize
node ../text-report/asc.mjs status --project . --task count
node ../text-report/asc.mjs resume --project . --task count
cat result.json
```

你将亲眼看到宿主目录里极简的 `SKILL.md`（正文仅 1 行，含元信息与归属注释共 7 行）、项目内自动留档的 `.asc/tasks/count/task.json` 检查点，以及跨进程续跑后的准确交付 `{"lines":2,"characters":2}`。如需跑完整自动化验证套件，在仓库根目录执行 `npm test`。

## 文档导航

| 文档 | 内容 |
| :--- | :--- |
| [SPEC.md](SPEC.md) | ASC 2.0 正式规范：归属边界、薄入口发现、检查点、OKF 与原子规则事务 |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | 系统架构蓝图、任务与经验回流时序、维护入口契约 |
| [creator/AUTHORING.md](creator/AUTHORING.md) | 编写你自己的跨宿主领域包与规则候选提案 |
| [docs/WINDOWS.md](docs/WINDOWS.md) | Windows PowerShell 7 完整上手与 WorkBuddy / Codex 接入 |
| [docs/COMPATIBILITY.md](docs/COMPATIBILITY.md) | 兼容范围与真实生产实践摘要 |
| [docs/VERIFICATION.md](docs/VERIFICATION.md) | 自动化验收用例矩阵与复现记录 |
| [docs/MAINTENANCE.md](docs/MAINTENANCE.md) | 变更归属、复验步骤与 `learn` 经验回流演练 |

<details>
<summary><strong>AI-Native Prompt：基于母版内核二次开发或贡献 PR</strong></summary>

```text
请先阅读「生生 · Eve of RSI」母版的正式规范与维护约定，再协助我修改或扩展 ASC 2.0 内核。

【必读路径】
- 维护约定：https://github.com/yuxuan6426/eve-of-rsi/blob/main/AGENTS.md
- 正式规范：https://github.com/yuxuan6426/eve-of-rsi/blob/main/SPEC.md
- 变更归属：https://github.com/yuxuan6426/eve-of-rsi/blob/main/docs/MAINTENANCE.md

【约束】
1. 任何内核改动须同步检查 cell/lib/pack.mjs 生成清单，确保独立封装与冷启动重建语义不被破坏。
2. 改动完成后以实际 ASC_HARNESS 与 ASC_MODEL 跑通 npm run verify 与 npm test，并在提交末尾分行署名 Agent-Harness 与 Agent-Model。
```

</details>

## 开源协议

本项目基于 [Apache License 2.0](LICENSE) 开源。
