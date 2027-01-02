<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/banner-dark.svg" />
    <source media="(prefers-color-scheme: light)" srcset="assets/banner-light.svg" />
    <img alt="生生 · Eve of RSI — 生产参考工作区 (workspace-showcase)" src="assets/banner-light.svg" width="100%" />
  </picture>
</p>

<p align="center">
  <strong>简体中文</strong> · <a href="README.en.md">English</a> · <a href="https://github.com/yuxuan6426/eve-of-rsi/tree/main">核心母版 (`main`)</a> · <a href="https://yuxuan6426.github.io/eve-of-rsi/">在线互动产品页</a>
</p>

<p align="center">
  <img alt="Protocol ASC 2.0" src="https://img.shields.io/badge/Protocol-ASC%202.0-C2410C?style=flat-square" />
  <img alt="Release v2.2.1" src="https://img.shields.io/badge/Release-v2.2.1-0F172A?style=flat-square" />
  <img alt="19 Showcase Cells" src="https://img.shields.io/badge/Cells-19%20Reference%20Cells-1E3A5F?style=flat-square" />
  <img alt="Zero-Cron Shell Hook" src="https://img.shields.io/badge/Hooks-Antigravity%20%7C%20Codex%20%7C%20Claude-0F172A?style=flat-square" />
  <img alt="Apache-2.0 License" src="https://img.shields.io/badge/License-Apache--2.0-334155?style=flat-square" />
</p>

---

> 本分支为独立 orphan 分支，1:1 展示基于 **「生生 · Eve of RSI」（ASC 2.0 协议 · 发行版 `v2.2.1`）** 搭建的脱敏生产级工作区根目录（生产/开发双台账隔离 + 全图契约 DAG 与零三角门禁 + 三宿主事件驱动壳层 Hook + 19 颗实战示范细胞）。
> 寻找核心规范、通用细胞母版与自动化验收，请切换回 **[`main` 分支](https://github.com/yuxuan6426/eve-of-rsi/tree/main)**；体验零依赖交互产品页，请访问 **[在线互动产品页](https://yuxuan6426.github.io/eve-of-rsi/)**（源码见 [`gh-pages`](https://github.com/yuxuan6426/eve-of-rsi/tree/gh-pages)）。

[运行与数据维护](workflows/workspace-maintenance.md) · [项目调用与接续](workflows/project-tasks.md) · [多平台算力批处理 (`compute-fleet`)](https://github.com/yuxuan6426/compute-fleet) · [办公 Bot 工坊实践](https://github.com/yuxuan6426/asc-bot-forge) · [解耦音视频与教学成片实践](https://github.com/yuxuan6426/teaching-experiment-video) · [`targeted-resume` 实践](https://github.com/yuchen486/targeted-resume)

## AI-Native 一键冷启动（复制给任意 Coding Agent）

把下面的 Prompt 直接贴给 **Codex / Claude Code / Antigravity / WorkBuddy / Cursor**，即可自动拉取本分支、初始化 19 颗独立 Git 技能细胞、跑通主心跳与规则故障恢复演练，并按需挂载跨宿主壳层 Hook：

```text
请为我克隆并冷启动「生生 · Eve of RSI」（ASC 2.0 协议 · v2.2.1 发行版）的生产参考工作区（workspace-showcase），完成主心跳体检、契约拓扑门禁与规则故障恢复演练。

【参考路径】
- 分支说明：https://github.com/yuxuan6426/eve-of-rsi/blob/workspace-showcase/README.md
- 工作区约定：https://github.com/yuxuan6426/eve-of-rsi/blob/workspace-showcase/AGENTS.md
- 壳层生命周期 Hook：https://github.com/yuxuan6426/eve-of-rsi/blob/workspace-showcase/hooks/asc-hook.mjs
- 一键冷启动：https://github.com/yuxuan6426/eve-of-rsi/blob/workspace-showcase/maintenance/bootstrap-showcase.mjs
- 规则恢复演练：https://github.com/yuxuan6426/eve-of-rsi/blob/workspace-showcase/maintenance/verify-rule-recovery.mjs

【执行步骤】
1. 核对本机具备 Node.js 24+、Git、有效 Git 提交身份、Python 3.10+ 与本机 Chrome/Edge（供 blueprint-figure-svg 与 blueprint-pages-kit 2× 无头渲染验收）。
2. **严禁克隆在临时目录、对话日期目录（如 Documents/Codex/YYYY-MM-DD/）或 outputs/ 下！**先确认或采用固定永久根目录（Windows 推荐 D:\ASC 或 %USERPROFILE%\ASC，macOS/Linux 推荐 ~/ASC），再执行：
   git clone -b workspace-showcase --single-branch https://github.com/yuxuan6426/eve-of-rsi.git <固定永久路径>
3. 进入该永久目录运行 node maintenance/bootstrap-showcase.mjs（默认初始化全部 19 颗独立 Git 细胞并体检 15 颗跨平台零 Conda 细胞；如本机具备 Conda/MATLAB 等重工具链可追加 --all 全量体检；一次性沙箱演练可显式加 --allow-ephemeral）。
4. 运行 node maintenance/verify-rule-recovery.mjs "<当前 Harness 全称>" "<当前模型全称>" 验证锁冲突中断恢复与单条规则撤回。
5. 汇报固定工作区绝对路径、初始化结果与主心跳回执，并按我的宿主（Antigravity / Codex / Claude Code）给出 hooks/asc-hook.mjs 的挂载配置供我确认。
```

## 这个分支展示什么？

真实生产工作区的根仓不存放业务私有数据，不再安装系统计划任务，而是由事件驱动壳层 Hook 与双台账驱动极简清晰的运维骨架：

```text
.
├── heartbeat.mjs                         # 生产/开发双台账主心跳与全图拓扑门禁（run / graph / tick / register / status / status-dev / run-dev / register-dev / unregister）
├── topology.mjs                          # 版本化 exports/consumes 契约校验、零环路/零传递三角 DAG 门禁与爆炸半径分析
├── io.mjs                                # 原子写入、进程级 SQLite 写锁与 Git 工具封装
├── invoke-unit.ps1                       # 面向登记套件的统一工具作业入口
├── registry.json                         # 生产态套件登记与固定提交基线（冷启动后自动填充）
├── registry-dev.json                     # 开发态硬隔离套件登记模板（必须满足 .local/hosts.json == []）
├── hooks/
│   └── asc-hook.mjs                      # Antigravity / Codex / Claude Code 三宿主事件驱动壳层 Hook（SessionStart / PostToolUse / Stop）
├── maintenance/
│   ├── bootstrap-showcase.mjs            # 一键将 showcase-suites/ 19 颗快照初始化为 suites/ 独立 Git 套件并执行首轮心跳
│   ├── verify-rule-recovery.mjs          # 规则原子发布中断恢复与单条撤回端到端压测脚本
│   ├── restore-suites.mjs                # 按 registry.json 从独立套件 Git 来源精确检出并恢复整个工作区
│   └── recover-codex-entries.mjs         # Codex 宿主入口演练、原子回滚与重放工具
├── workflows/
│   ├── project-tasks.md                  # 跨会话项目调用与检查点接续约定
│   └── workspace-maintenance.md          # 宿主发现、壳层 Hook、历史压缩与数据边界维护规范
└── showcase-suites/                      # 19 颗已升级至 v2.2.1（ensure/compact/contract/resolve）17 文件新内核、可直接浏览源码的精选示范细胞
    ├── skills-creat/                     # 元封装细胞 + check-host + 跨宿主多发现根去重
    ├── no-negative-echo/                 # OKF 经验 → 规则原子激活 / 故障恢复 / 单条撤回标杆
    ├── agent-letters/                    # 工程复盘期刊文章与可复用 GitHub 案例包制作细胞
    ├── blueprint-figure-svg/             # 瑞士网格论文 Figure 1 纯矢量蓝图 SVG 制作、Lint 与 2× 渲染验收
    ├── blueprint-pages-kit/              # 瑞士蓝图 A2 零依赖 GitHub Pages 产品页脚手架与 2× 实拍验收
    ├── grill-me/                         # 跨宿主结构化深度对齐访谈细胞 + DAG 决策简报编译
    ├── oss-launch-kit/                   # 从零到开源首发 6 阶段总控细胞（5 道硬门禁 + 线上验活 + 社媒字数校验）
    ├── physanim/                         # 数学与物理教学动画、动态解题与科学可视化细胞
    ├── matlab-prl-figure-kit/            # MATLAB PRL 风格科研静态图/动图与中英字体矢量门禁（含 environment.json）
    ├── sculta/                           # Sculta 参数化三维建模与离线 Three.js 交互拆解网页（含 environment.json）
    ├── compute-fleet/                    # 多平台多 Key 慢并发第三方算力批处理与入驻校准细胞（导出 asc.compute.fleet-*@1）
    ├── opencode-ccswitch-outsource/      # 经 OpenCode CLI 调度 CC Switch 预配第三方外包模型并强制会话日志落盘审计
    ├── inkstone-compute/                 # 书生·端砚 Intern Discovery 云盘管理与训练作业调度
    ├── moark-compute/                    # 模力方舟无浏览器 GPU 容器调度、SSH 执行与 SFTP 同步
    ├── media-evidence/                   # 参考媒体与本机视频拆解（时间码镜头表与来源核验）
    ├── video-voice/                      # 旁白清单与语音时间戳合成 WAV / 字幕及缓存重放（含 environment.json）
    ├── video-assembly/                   # 画面、旁白、配乐与字幕成片装配与解耦草稿计划（含 environment.json）
    ├── gemini-doc-typeset/               # 独立多文体 Gemini 一份两式（.docx + .pdf）排版封装原子细胞（导出 asc.doc.gemini-typeset-pack@1）
    └── exam-review-forge/                # 多源课程资料复习流水线（经公开契约与 compute-fleet、gemini-doc-typeset 双向解耦）
```

## 19 颗精选示范细胞（全量升级 v2.2.1 `ensure` / `compact` / `contract` / `resolve` 内核）

### 1. 元能力、发布与蓝图工程（7 颗）

- **`skills-creat`** — 造细胞的母细胞；内置 `check-host` 与跨宿主多发现根去重，以及含 `ensure` / `compact` / `contract` / `resolve` 的 17 文件完整细胞母版。
  入口：[lib/discovery.mjs](showcase-suites/skills-creat/lib/discovery.mjs) · [cell/lib/topology.mjs](showcase-suites/skills-creat/cell/lib/topology.mjs)
- **`no-negative-echo`** — 经验到规则原子演化标杆（上游：[`yuxuan6426/no-negative-echo`](https://github.com/yuxuan6426/no-negative-echo)）；完整演练 OKF → 启用规则 → 中断恢复 → 单条撤回。
  入口：[domain/okf/paths.md](showcase-suites/no-negative-echo/domain/okf/paths.md) · [replay.mjs](showcase-suites/no-negative-echo/replay.mjs)
- **`agent-letters`** — 知识外溢与社区联动细胞（上游：[`yuxuan6426/agent-letters`](https://github.com/yuxuan6426/agent-letters) · 期刊：[letters.yuxuan.wiki](https://letters.yuxuan.wiki)）。
  入口：[domain/original/SKILL.md](showcase-suites/agent-letters/domain/original/SKILL.md) · [domain/adapter.mjs](showcase-suites/agent-letters/domain/adapter.mjs)
- **`blueprint-figure-svg`** — 出版级纯矢量蓝图制图细胞；内置纯矢量/零阴影 Lint 门禁、Chrome/Edge 2× 无头渲染与避障路由 OKF（`main` 全套架构图即由本细胞自举产出）。
  入口：[视觉规范](showcase-suites/blueprint-figure-svg/domain/references/style-spec.md) · [lib/blueprint.mjs](showcase-suites/blueprint-figure-svg/domain/lib/blueprint.mjs)
- **`blueprint-pages-kit`** — A2 零依赖蓝图产品页细胞；内置零外链 CDN、断链拦截与 375px+1440px 双视口 CDP 零溢出门禁，直接构建并验收了 [在线互动产品页](https://yuxuan6426.github.io/eve-of-rsi/)。
  入口：[产品叙事规范](showcase-suites/blueprint-pages-kit/domain/references/product-story-spec.md) · [lib/site-audit.mjs](showcase-suites/blueprint-pages-kit/domain/lib/site-audit.mjs)
- **`grill-me`** — 跨宿主深度对齐访谈细胞；先查代码库 → 沿设计依赖树一次只问 1 题 → 首项 `(Recommended)` → DAG 决策简报编译。
  入口：[访谈协议](showcase-suites/grill-me/domain/references/interview-protocol.md) · [lib/decision-tree.mjs](showcase-suites/grill-me/domain/lib/decision-tree.mjs)
- **`oss-launch-kit`** — 从零到开源首发 6 阶段总控细胞；内置脱敏/SPDX/断链/窄屏宽表/禁 Mermaid 硬门禁 + 线上验活与社媒字数校验 CLI，通过显式 `consumes` 契约松耦合接力 `grill-me` 与 `blueprint-*`。
  入口：[domain/skill.json](showcase-suites/oss-launch-kit/domain/skill.json) · [lib/launch-audit.mjs](showcase-suites/oss-launch-kit/domain/lib/launch-audit.mjs)

### 2. 科研计算与三维教学可视化（3 颗）

- **`physanim`** — 数学与物理教学动画与科学可视化细胞；覆盖题图、实验视频、参数探究、MATLAB 复核与 MP4/HTML/SVG 交付。
  入口：[domain/guide.md](showcase-suites/physanim/domain/guide.md) · [OKF 索引](showcase-suites/physanim/domain/okf/index.md)
- **`matlab-prl-figure-kit`** — MATLAB PRL 风格科研静态图/动图细胞（含 `environment.json` 锁环境）；内置中英文字体、矢量输出与期刊排版核验。
  入口：[domain/guide.md](showcase-suites/matlab-prl-figure-kit/domain/guide.md) · [domain/environment.json](showcase-suites/matlab-prl-figure-kit/domain/environment.json)
- **`sculta`** — 参数化三维建模与离线 Three.js 预览细胞（含 `environment.json` 锁环境）；建模装配并做几何检查后自动产出交互拆解网页。
  入口：[domain/guide.md](showcase-suites/sculta/domain/guide.md) · [domain/adapter.mjs](showcase-suites/sculta/domain/adapter.mjs)

### 3. 跨云与第三方算力调度（4 颗）

- **`compute-fleet`** — 多平台多 Key 慢并发第三方算力批处理与限时配额调度细胞（独立开源仓：[`yuxuan6426/compute-fleet`](https://github.com/yuxuan6426/compute-fleet) · [在线产品页](https://yuxuan6426.github.io/compute-fleet/)）；支持 `.env`/环境变量加开发文档链接隔离入驻、`calibrate` 双档实测校准并默认释放完整输出上限、自适应代理/软隔离防关联、429 AIMD 与 JSONL 断点续跑，导出 `asc.compute.fleet-probe@1` / `fleet-batch@1` / `fleet-onboard@1`。
  入口：[domain/guide.md](showcase-suites/compute-fleet/domain/guide.md) · [domain/skill.json](showcase-suites/compute-fleet/domain/skill.json)
- **`opencode-ccswitch-outsource`** — 经 OpenCode CLI 调度用户在 CC Switch 中预配第三方外包模型执行单次或批量任务的最佳实践细胞；强制全量经由 OpenCode 会话日志落盘，便于在 CC Switch 用量统计中实时监控异常、Token 与资源消耗，同时节约主 Agent 额度并规避 Windows 命令行长度上限。
  入口：[domain/guide.md](showcase-suites/opencode-ccswitch-outsource/domain/guide.md) · [domain/cli.mjs](showcase-suites/opencode-ccswitch-outsource/domain/cli.mjs) · [OKF 契约](showcase-suites/opencode-ccswitch-outsource/domain/okf/opencode-ccswitch-contract.md)

- **`inkstone-compute`** — 书生·端砚 Intern Discovery 算力工作流（上游：[`yuxuan6426/inkstone-compute`](https://github.com/yuxuan6426/inkstone-compute)）；AK/SK 与 `discovery-ctl` 云盘管理、训练作业与开发机分辨。
  入口：[domain/guide.md](showcase-suites/inkstone-compute/domain/guide.md) · [domain/adapter.mjs](showcase-suites/inkstone-compute/domain/adapter.mjs)
- **`moark-compute`** — 模力方舟无浏览器 GPU 容器调度（上游：[`yuxuan6426/moark-compute`](https://github.com/yuxuan6426/moark-compute)）；容器创建、SSH 执行、SFTP 同步与沐曦默认路由。
  入口：[domain/guide.md](showcase-suites/moark-compute/domain/guide.md) · [domain/adapter.mjs](showcase-suites/moark-compute/domain/adapter.mjs)

### 4. 解耦多模态音视频与文档排版（5 颗）

- **`media-evidence`** — 参考媒体与本地视频拆解细胞；输出带时间码和来源核验的拆解报告、素材清单与拍摄说明。
  入口：[domain/guide.md](showcase-suites/media-evidence/domain/guide.md) · [domain/adapter.mjs](showcase-suites/media-evidence/domain/adapter.mjs)
- **`video-voice`** — 旁白语音与精准字幕合成细胞（含 `environment.json`）；支持已验收缓存重放与语音时间戳对齐。
  入口：[domain/guide.md](showcase-suites/video-voice/domain/guide.md) · [domain/environment.json](showcase-suites/video-voice/domain/environment.json)
- **`video-assembly`** — 多轨成片装配与解耦草稿计划细胞（含 `environment.json`）；从画面、旁白、配乐与字幕生成成片、时间线及可解耦剪映草稿计划。
  入口：[domain/guide.md](showcase-suites/video-assembly/domain/guide.md) · [domain/environment.json](showcase-suites/video-assembly/domain/environment.json)
- **`gemini-doc-typeset`** — 独立多文体 Gemini 任务模式「一份两式（`.docx` + `.pdf`）」纯白无底纹排版封装原子细胞；内置讲义/论文/项目方案/通用四套预设，导出公开契约 `asc.doc.gemini-typeset-pack@1`。
  入口：[domain/guide.md](showcase-suites/gemini-doc-typeset/domain/guide.md) · [domain/skill.json](showcase-suites/gemini-doc-typeset/domain/skill.json)
- **`exam-review-forge`** — 多源课程资料复习流水线细胞；通过 `consumes` 按白名单可选消费 [`compute-fleet`](showcase-suites/compute-fleet/domain/skill.json)（`asc.compute.fleet-probe@1` / `fleet-batch@1`）与 [`gemini-doc-typeset`](showcase-suites/gemini-doc-typeset/domain/skill.json)（`asc.doc.gemini-typeset-pack@1`），保留课程扫描、双赛道题库聚类与纯黑白配图专属能力。
  入口：[domain/guide.md](showcase-suites/exam-review-forge/domain/guide.md) · [OKF 索引](showcase-suites/exam-review-forge/domain/okf/index.md)

## 手动冷启动命令

基础 15 颗跨平台细胞仅需 **Node.js 24+**、**Git**、**Python 3.10+** 与 **Chrome / Edge**；其余 4 颗带 `environment.json` 的专业细胞（`matlab-prl-figure-kit`、`sculta`、`video-voice`、`video-assembly`）在具备 Conda / 对应领域工具链时传 `--all` 一并体检：

```bash
# 请选择固定永久目录（Windows 推荐 D:/ASC 或 ~/ASC，macOS/Linux 推荐 ~/ASC；严禁放在 temp / outputs / 对话日期目录）
git clone -b workspace-showcase --single-branch https://github.com/yuxuan6426/eve-of-rsi.git ~/ASC
cd ~/ASC

# 1. 初始化全部 19 颗独立 Git 套件到 suites/，登记并对 15 颗跨平台细胞跑主心跳
# （追加 --all 可将 4 颗 Conda/重工具链细胞一并登记体检；一次性沙箱试验加 --allow-ephemeral）
node maintenance/bootstrap-showcase.mjs

# 2. 查看主心跳状态与契约拓扑图 / 体验毫秒级调用前门禁 / 输出 <500B 契约卡片
node heartbeat.mjs status
node heartbeat.mjs graph
node suites/grill-me/asc.mjs ensure
node suites/grill-me/asc.mjs contract
node suites/no-negative-echo/asc.mjs compact --check true

# 3. 执行「规则发布中断恢复 + 单条撤回」端到端演练
node maintenance/verify-rule-recovery.mjs "Your Harness" "Your Full Model Name"
```

## 挂载三宿主壳层 Hook（替代系统计划任务）

[hooks/asc-hook.mjs](hooks/asc-hook.mjs) 统一支持 `--host antigravity|codex|claude` 与 `--event session-start|post-tool|stop`，零子进程、全健康稳态返回 `{}`（零上下文开销）：

- **Antigravity**：在 `~/.gemini/config/hooks.json` 添加 `asc-shell-lifecycle`（`SessionStart`、`PostToolUse` 匹配 `run_command|read_file|view_file`、`Stop`）。
- **Codex**：在 `~/.codex/hooks.json` 的 `hooks` 下接入 `SessionStart`、`PostToolUse`、`Stop`（可与现有 `UserPromptSubmit` 无冲突共存）。
- **Claude Code**：在 `~/.claude/settings.json` 的 `hooks` 下接入 `SessionStart`、`PostToolUse`（`Bash|Read`）、`Stop`。

## 开源协议

本分支沿用 [Apache License 2.0](LICENSE)（各示范细胞原始上游组件保留其原有开源许可声明，如 `no-negative-echo`、`agent-letters`、`inkstone-compute` 与 `moark-compute` 的 MIT 许可）。
