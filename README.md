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
  <img alt="Protocol ASC 2.0" src="https://img.shields.io/badge/Protocol-ASC%202.0-C2410C?style=flat-square" />
  <img alt="Release v2.2.1" src="https://img.shields.io/badge/Release-v2.2.1-0F172A?style=flat-square" />
  <img alt="Cross-Harness" src="https://img.shields.io/badge/Harnesses-Codex%20%7C%20Antigravity%20%7C%20Claude%20Code%20%7C%20WorkBuddy-1E3A5F?style=flat-square" />
  <img alt="Node.js 24+" src="https://img.shields.io/badge/Node.js-24%2B-0F172A?style=flat-square" />
  <img alt="Apache-2.0 License" src="https://img.shields.io/badge/License-Apache--2.0-334155?style=flat-square" />
</p>

<p align="center">
  <sub><strong>版本与协议口径</strong>：协议系列名为 <code>ASC 2.0</code>（Autonomous Self-Growing Skill Cell 2.0），当前仓库发行版与 <code>package.json</code> / Git Tag 统一为 <strong><code>v2.2.1</code></strong>（含 v2.1 壳层自愈 Hook / <code>ensure</code> / 无损 <code>compact</code> 与 v2.2 版本化契约端口 / 零三角 DAG 门禁）。</sub>
</p>

---

> **「生生之谓易。」**
>
> **简单任务根本不需要 Skill；真正需要 Skill 的，都是最怕理解偏移的复杂长链路。**

今天你花了一整晚在 Codex 里跑通了一条复杂工作流，顺手让它封装成一个 Skill；明天你切换到 Antigravity、Claude Code 或 WorkBuddy 想复用它，问题立刻暴露——它原本不是按这套宿主写的，就算新模型勉强读懂了自然语言说明，**只要有一处步骤理解偏移，整条复杂链路就会悄无声息地跑歪**。

更糟的是，用得越久，烦恼越密：技能装多了，`SKILL.md` 越写越长，还没开工就把系统上下文塞爆；技能脚本和业务项目搅在一起，依赖互相打架；昨晚踩平的坑，今早换个对话又重踩一遍；想让 AI 自己迭代技能，又怕它随手改坏昨天好好的流程；而当多个技能开始串联协作（`A` 引用 `B`，`C` 照抄 `A` 的链路把 `A` 和 `B` 一块绑死），整套技能体系更会迅速退化成牵一发崩全身的蜘蛛网。

**「生生 · Eve of RSI」**（底层协议 **ASC 2.0 · Autonomous Self-Growing Skill Cell**）就是为彻底解决这六个真实痛点而设计的——把每一项复杂能力封装成独立运转、自带边界、契约清晰、会安全成长、也会自我修复的 **Git 技能细胞**，在 **RSI 前夜**，把秩序与平静还给长期和 AI 共事的人。

## 为什么要用生生？你能直接获得的 6 个好处

- **1. 换个 Harness 就跑偏 → 一次封装，全宿主同义执行**
  把步骤、输入输出契约、环境与验收抽离出提示词，固化进统一协议与独立细胞 CLI；Codex 封好的复杂技能，切到 Antigravity、Claude Code 或 WorkBuddy 走同一套确定性协议，不靠模型临场猜意图。
- **2. `SKILL.md` 越写越长，塞爆上下文 → 常驻零负担、按需逐层加载**
  注册到任何宿主目录的永远只有极简薄入口（正文仅 1 行指令，含元信息与归属标记共 7 行 / ~200 字节）；命中任务时才按需展开 `GUIDE.md`、运行说明与相关经验，装几十个技能依然不降智。
- **3. 依赖打架、临时文件弄脏业务项目 → 目录极度干净、迁机秒复现**
  运行环境、临时作业与写锁隔离在细胞内部 `.local/`，业务项目只保留输入、检查点与成品；不同技能的 Python / Node 依赖互不冲突，私有材料绝不混入技能包，换台电脑克隆细胞仓即可冷启动。
- **4. 教过的坑明天忘，改了又怕改坏 → 能力越用越强，且随时可逆**
  验收通过后自动把有效方法写进细胞自有 **OKF 经验库**；想改变行为的新规则须先闯过全量验收门禁再原子启用，上线后支持随时单条撤回，正在跑的旧任务不受影响。
- **5. 入口漂移、历史膨胀、计划任务像病毒 → 零常驻、毫秒级自愈、轻盈可回溯**
  事件驱动壳层 Hook（[asc-hook.mjs](hub/asc-hook.mjs)）+ 调用前 `ensure` + 无损历史压缩 `compact`，彻底告别系统计划任务；会话启动零子进程静默修复薄入口，报错恢复轮单次去重反刍，提交达阈值自动无损归档至 `history/epoch-NNN.jsonl`。
- **6. 多技能组合变成“蜘蛛网”过度链接 → 像高内聚芯片一样自由插拔组合**
  版本化 `exports / consumes` 契约 + `< 500B` 契约卡 + `resolve` 白名单寻址 + 全图 DAG 门禁（[topology.mjs](cell/lib/topology.mjs) / [resolve.mjs](cell/lib/resolve.mjs)）；高阶细胞只写本领域纯 LoRA 增量，`heartbeat.mjs graph` 自动阻断环路、传递三角（`C→A→B` 且 `C→B`）与开发态泄露，并支持 `ASC_SUITE_MAP` 零前置打包分发。

## AI-Native 一键接入（复制给任意 Coding Agent）

这份 README 写给人类读懂产品价值与工作逻辑；真正动手部署、封装细胞或演练自进化闭环，只需把下面的 Prompt 直接贴给 **Codex / Antigravity / Claude Code / WorkBuddy / Cursor**（下方核心场景均附带对应 GitHub 路径链接的 AI-Native Prompt）：

```text
请为我部署并体验「生生 · Eve of RSI」（协议系列：ASC 2.0，当前发行版：v2.2.1）自生长技能细胞环境。

【参考来源（对应 v2.2.1 主干与 Tag）】
- 仓库主页：https://github.com/yuxuan6426/eve-of-rsi
- 当前发行版：https://github.com/yuxuan6426/eve-of-rsi/releases/tag/v2.2.1
- 正式规范：https://github.com/yuxuan6426/eve-of-rsi/blob/main/SPEC.md
- 代理约定：https://github.com/yuxuan6426/eve-of-rsi/blob/main/AGENTS.md
- Windows 指引：https://github.com/yuxuan6426/eve-of-rsi/blob/main/docs/WINDOWS.md

【执行步骤】
1. 核对本机具备 Node.js 24+、Git 与有效 Git 提交身份；克隆仓库并核对 package.json 版本为 2.2.1（或最新主干），执行 npm run verify 确认环境就绪。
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

核心工作逻辑只有四句话：
1. **薄入口接入**：宿主只加载正文 1 行的极简 `SKILL.md`（含元信息与归属注释共 7 行 / ~200 字节）；命中任务时才按需读取细胞内的 `GUIDE.md`、`ASC-RUN.md` 与相关 OKF 经验。
2. **双边界隔离**：细胞在自己的 `.local/` 锁环境与临时区里干活，绝不污染业务项目；业务项目干净持有输入、检查点（`.asc/tasks/`）与最终成品，随时支持跨会话、跨宿主 `resume`。
3. **契约化组合与零三角拓扑门禁（v2.2 / 当前 v2.2.1）**：多细胞协作（`A + B + C = X`）一律在 `skill.json` 显式声明版本化 `exports / consumes`（`asc.<domain>.<cap>@<major>`），通过 `< 500B` 的 `asc.mjs contract` 极简契约卡与 `asc.mjs resolve` 白名单寻址（支持 `ASC_SUITE_MAP` 独立打包注入）协作；主心跳 `heartbeat.mjs graph` 与 `SessionStart` 钩子自动拦截路径硬编码穿透、循环依赖、传递三角（`C→A→B` 且 `C→B`）及开发态泄露。
4. **可逆自生长、壳层自愈与无损压缩**：三宿主壳层 Hook（`SessionStart` / `PostToolUse` / `Stop`）替代系统计划任务——启动零子进程自愈薄入口、报错恢复轮至多唤醒一次去重反刍；调用前 `ensure` 毫秒级放行或单细胞自愈；规则变更经 `queue` 入箱、通过全量验收才原子推进 `refs/asc/live` 且支持单条撤回；提交达阈值通过 `compact` 无损归档至 `history/INDEX.md` 并保持单根精简。

<details>
<summary><strong>AI-Native Prompt：把你现有的复杂工作流封装成跨宿主通用的第一颗自生长细胞</strong></summary>

```text
请帮我按「生生 · Eve of RSI」（ASC 2.0 协议 · v2.2.1 发行版）规范，把我当前项目的复杂能力封装成一颗跨 Harness 零偏移、极简薄入口、带版本化契约声明的自生长技能细胞。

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
请在我已部署的「生生 · Eve of RSI」（ASC 2.0 · v2.2.1）技能细胞的一次性临时克隆中，完整演练「OKF 经验回流 → 规则候选门禁验证 → 原子切换 refs/asc/live → 单条撤回」。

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

<details>
<summary><strong>AI-Native Prompt：审计并解耦多细胞组合拓扑（消除过度链接、路径穿透与传递三角）</strong></summary>

```text
请按「生生 · Eve of RSI」（ASC 2.0 协议 · v2.2.1 发行版）的契约与拓扑门禁规范，对我工作区内的多技能引用链路做全图解耦审计。

【参考路径】
- 契约与反过度链接正式规范：https://github.com/yuxuan6426/eve-of-rsi/blob/main/SPEC.md
- 拓扑门禁与爆炸半径分析实现：https://github.com/yuxuan6426/eve-of-rsi/blob/main/cell/lib/topology.mjs
- 白名单能力寻址器实现：https://github.com/yuxuan6426/eve-of-rsi/blob/main/cell/lib/resolve.mjs
- 领域包契约声明约定：https://github.com/yuxuan6426/eve-of-rsi/blob/main/creator/AUTHORING.md

【要求】
1. 扫描所有套件是否存在写死兄弟套件绝对/越界相对路径、复制底层网关代码或隐式串联引用。
2. 将底层可复用基座沉淀为显式 exports（asc.<domain>.<cap>@<major>），确保每颗细胞的 asc.mjs contract 输出严格 < 500 字节；高阶细胞仅保留本领域纯 LoRA 增量，并通过 consumes 白名单 + asc.mjs resolve（兼容 ASC_SUITE_MAP 零前置分发）寻址。
3. 运行 node heartbeat.mjs graph 与 node heartbeat.mjs run，确认零环路、零传递三角（C→A→B 且 C→B）、零未声明隐式边与零开发态套件泄露，并输出 Mermaid 契约依赖图与各基座细胞的爆炸半径。
```

</details>

## 三个真实复杂任务的最佳实践

简单问答看不出这套协议的威力，真正体现差距的是**重依赖、多步骤、绝不能中途跑偏或弄丢进度**的真实复杂任务：

- **品牌化桌面办公 Bot 工坊 · [`yuxuan6426/asc-bot-forge`](https://github.com/yuxuan6426/asc-bot-forge)**：本身即独立的 ASC 2.0 细胞仓库，把 OpenMausBot 二次开发、1+12 模型矩阵、双端受限 MCP、多套件 `ASC_SUITE_MAP` 零前置契约注入与安装包零泄露扫描固化进可重复验收的细胞工作流，实现「开发遵循 ASC 2.0，客户裸机安装即用」。
- **解耦多模态音视频与科学教学成片组群 · `media-evidence` + `video-voice` + `music-production` + `video-assembly` + `physanim`**（全链路教学视频案例见 [`teaching-experiment-video`](https://github.com/yuxuan6426/teaching-experiment-video)）：同族组群细胞各自管理独立 Conda/Python 锁环境，通过版本化 `exports / consumes` 契约与标准 48kHz WAV / 词级时间码工件协议接力；高阶教学动画细胞仅固化物理求解与接触帧动效 LoRA 增量，主心跳全图 DAG 门禁拦截任何跨仓路径穿透与传递三角，换宿主或单点升级均零击穿续跑。
- **岗位定制一页简历与职业事实增长库 · [`yuchen486/targeted-resume`](https://github.com/yuchen486/targeted-resume)**：最直观地体现“数据边界干净 + 能力随日常持续生长”。个人履历与联系方式严格隔离在私有数据边界内，跨会话通过 `growth` 持续录入新成果并随时可撤回；每次投递按真实 JD 硬判据导出纯黑白 A4 单页 PDF 与离线 HTML，并强制通过文案审计（`audit:copy`）与 PDF 视觉检视（`inspect:pdf`）。

## 生产参考工作区与生态联动（17 颗示范细胞）

独立分支 **[`workspace-showcase`](https://github.com/yuxuan6426/eve-of-rsi/tree/workspace-showcase)** 1:1 复刻脱敏后的真实工作区根目录（生产/开发态双台账隔离、全图契约 DAG 与零三角拓扑门禁 `topology.mjs`、三宿主事件驱动壳层 Hook `hooks/asc-hook.mjs`、跨宿主同名入口去重、规则故障恢复演练），内置 **17 颗**已升级至最新 `v2.2.1`（`ensure` / `compact` / `contract` / `resolve`）17 文件内核、开箱可浏览源码的实战细胞：

- **元能力、发布与蓝图（7 颗）**：
  - **`skills-creat`**：造细胞的母细胞，内置 `check-host` 与跨宿主多发现根去重 `lib/discovery.mjs`；
  - **`no-negative-echo`**（上游：[`yuxuan6426/no-negative-echo`](https://github.com/yuxuan6426/no-negative-echo)）：OKF 经验 → 规则原子启用 → 锁冲突自愈 → 单条撤回的演进标杆；
  - **`agent-letters`**（上游：[`yuxuan6426/agent-letters`](https://github.com/yuxuan6426/agent-letters) · 在线期刊：[letters.yuxuan.wiki](https://letters.yuxuan.wiki)）：将工程排障与 Agent 协作心得沉淀为公开期刊文章与案例包；
  - **`blueprint-figure-svg`**：瑞士网格论文 Figure 1 纯矢量蓝图细胞（纯矢量 Lint 门禁 + 2× 无头渲染审校，直接生成了本页全部架构图）；
  - **`blueprint-pages-kit`**：瑞士蓝图 A2 零依赖 GitHub Pages 产品页细胞（直接构建并验收了本项目的 [在线互动产品页](https://yuxuan6426.github.io/eve-of-rsi/)）；
  - **`grill-me`**：跨宿主结构化深度对齐访谈细胞（先查代码库 → 沿依赖树一次 1 题 → 首项 `(Recommended)` → DAG 决策账本编译）；
  - **`oss-launch-kit`**：从零到开源首发 6 阶段总控细胞（5 道脱敏/许可/断链硬门禁 + 线上验活 + 社媒字数校验）。
- **科研计算与三维教学可视化（3 颗）**：
  - **`physanim`**：数学与物理教学动画、动态解题与科学可视化细胞（支持黑红速剪、课堂预测、参数探究、MATLAB 复核与 MP4/HTML/SVG 交付）；
  - **`matlab-prl-figure-kit`**：MATLAB PRL 风格科研静态图与动图细胞（内建中英文字体、矢量导出与期刊版式核验）；
  - **`sculta`**：Sculta 参数化三维建模与装配细胞（建模后自动生成离线 Three.js 交互拆解网页并打开预览）。
- **跨云 GPU 算力调度（2 颗）**：
  - **`inkstone-compute`**（上游：[`yuxuan6426/inkstone-compute`](https://github.com/yuxuan6426/inkstone-compute)）：书生·端砚 Intern Discovery 云盘管理、训练作业与开发机工作流；
  - **`moark-compute`**（上游：[`yuxuan6426/moark-compute`](https://github.com/yuxuan6426/moark-compute)）：模力方舟无浏览器 GPU 容器调度、SSH 执行与 SFTP 同步细胞。
- **解耦多模态音视频与资料排版（5 颗）**：
  - **`media-evidence`**：参考媒体与本地视频拆解细胞（交付带精确时间码与来源核验的镜头拆解与素材清单）；
  - **`video-voice`**：旁白清单与语音时间戳合成细胞（生成 WAV 与精准字幕并支持已验收缓存重放）；
  - **`video-assembly`**：画面、旁白、配乐与字幕成片装配细胞（交付成片、时间线与解耦的剪映草稿计划）；
  - **`gemini-doc-typeset`**：独立多文体 Gemini 任务模式「一份两式（`.docx` + `.pdf`）」纯白无底纹排版封装原子细胞（内置讲义/论文/项目方案/通用四套预设，导出公开契约 `asc.doc.gemini-typeset-pack@1`）；
  - **`exam-review-forge`**：多源课程资料复习流水线细胞（消费 `asc.doc.gemini-typeset-pack@1` 契约，保留课程扫描、双赛道题库聚类与纯黑白配图专属能力，实现零三角解耦）。

<details>
<summary><strong>AI-Native Prompt：一键冷启动 17 细胞生产参考工作区并体验壳层 Hook 与心跳自检</strong></summary>

```text
请为我克隆并冷启动「生生 · Eve of RSI」（ASC 2.0 协议 · v2.2.1 发行版）的生产参考工作区分支（workspace-showcase），体验 17 颗独立细胞的主心跳巡检、契约拓扑门禁、壳层 Hook 自愈与规则故障恢复。

【参考路径】
- 分支主页与说明：https://github.com/yuxuan6426/eve-of-rsi/blob/workspace-showcase/README.md
- 壳层生命周期 Hook：https://github.com/yuxuan6426/eve-of-rsi/blob/workspace-showcase/hooks/asc-hook.mjs
- 一键冷启动脚本：https://github.com/yuxuan6426/eve-of-rsi/blob/workspace-showcase/maintenance/bootstrap-showcase.mjs
- 规则故障恢复演练：https://github.com/yuxuan6426/eve-of-rsi/blob/workspace-showcase/maintenance/verify-rule-recovery.mjs

【执行步骤】
1. 严禁把正式工作区克隆在临时目录、当前对话日期目录（如 Documents/Codex/YYYY-MM-DD/）或 outputs/ 下！先确认固定永久根目录（Windows 推荐 D:\ASC 或 %USERPROFILE%\ASC，macOS/Linux 推荐 ~/ASC），再执行：
   git clone -b workspace-showcase --single-branch https://github.com/yuxuan6426/eve-of-rsi.git <固定永久路径>
2. 进入该永久目录运行 node maintenance/bootstrap-showcase.mjs（脚本内置临时/outputs 目录路径守卫，确保工作区落在正式路径；一次性沙箱演练可显式加 --allow-ephemeral），将 showcase-suites/ 初始化为 suites/ 下的独立 Git 细胞并执行全量主心跳。
3. 可按需将 hooks/asc-hook.mjs 挂载到 Antigravity / Codex / Claude Code 的原生 hooks 配置，并运行 node maintenance/verify-rule-recovery.mjs "<当前 Harness 全称>" "<当前模型全称>" 体验锁冲突自动恢复与单条规则撤回。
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
node text-report/asc.mjs contract
node hub/heartbeat.mjs register --suite ./text-report
node hub/heartbeat.mjs graph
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

- **[SPEC.md](SPEC.md)** — ASC 2.0 正式规范：归属边界、薄入口发现、检查点、OKF、契约拓扑与原子规则事务
- **[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)** — 系统架构蓝图、任务与经验回流时序、维护入口契约
- **[creator/AUTHORING.md](creator/AUTHORING.md)** — 编写跨宿主领域包、契约声明与规则候选提案
- **[docs/WINDOWS.md](docs/WINDOWS.md)** — Windows PowerShell 7 完整上手与 WorkBuddy / Codex / Antigravity 接入
- **[docs/COMPATIBILITY.md](docs/COMPATIBILITY.md)** — 兼容范围与真实生产实践摘要
- **[docs/VERIFICATION.md](docs/VERIFICATION.md)** — 自动化验收用例矩阵与复现记录
- **[docs/MAINTENANCE.md](docs/MAINTENANCE.md)** — 变更归属、复验步骤与 `learn` 经验回流演练

<details>
<summary><strong>AI-Native Prompt：基于母版内核二次开发或贡献 PR</strong></summary>

```text
请先阅读「生生 · Eve of RSI」（ASC 2.0 协议 · v2.2.1 发行版）母版的正式规范与维护约定，再协助我修改或扩展 ASC 2.0 内核。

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
