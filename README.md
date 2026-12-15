# 生生 · Eve of RSI — 生产参考工作区 (`workspace-showcase`)

> **简体中文** · [English](README.en.md) · [核心母版 (`main`)](https://github.com/yuxuan6426/eve-of-rsi/tree/main) · [在线互动产品页](https://yuxuan6426.github.io/eve-of-rsi/)

> 本分支为独立 orphan 分支，1:1 展示基于 **「生生 · Eve of RSI」（ASC 2.0）** 搭建的脱敏生产级工作区根目录。
> 寻找核心规范、通用细胞母版与自动化验收，请切换回 **[`main` 分支](https://github.com/yuxuan6426/eve-of-rsi/tree/main)**；体验零依赖交互产品页，请访问 **[在线互动产品页](https://yuxuan6426.github.io/eve-of-rsi/)**（源码见 [`gh-pages`](https://github.com/yuxuan6426/eve-of-rsi/tree/gh-pages)）。

[运行与数据维护](workflows/workspace-maintenance.md) · [项目调用与接续](workflows/project-tasks.md) · [在线互动产品页](https://yuxuan6426.github.io/eve-of-rsi/) · [剪映自动剪辑实践](https://github.com/yuxuan6426/jianying-draft-collab) · [`targeted-resume` 实践](https://github.com/yuchen486/targeted-resume)

## AI-Native 一键冷启动（复制给任意 Coding Agent）

把下面的 Prompt 直接贴给 **Codex / Claude Code / Antigravity / WorkBuddy / Cursor**，即可自动拉取本分支、初始化 7 颗独立 Git 技能细胞、跑通全量主心跳与规则故障恢复演练：

```text
请为我克隆并冷启动「生生 · Eve of RSI」的生产参考工作区（workspace-showcase），并完成全量主心跳与规则故障恢复演练。

【参考路径】
- 分支说明：https://github.com/yuxuan6426/eve-of-rsi/blob/workspace-showcase/README.md
- 工作区约定：https://github.com/yuxuan6426/eve-of-rsi/blob/workspace-showcase/AGENTS.md
- 一键冷启动：https://github.com/yuxuan6426/eve-of-rsi/blob/workspace-showcase/maintenance/bootstrap-showcase.mjs
- 规则恢复演练：https://github.com/yuxuan6426/eve-of-rsi/blob/workspace-showcase/maintenance/verify-rule-recovery.mjs

【执行步骤】
1. 核对本机具备 Node.js 24+、Git、有效 Git 提交身份、Python 3.10+ 与本机 Chrome/Edge（供 blueprint-figure-svg 与 blueprint-pages-kit 2× 无头渲染验收）。
2. **严禁克隆在临时目录、对话日期目录（如 Documents/Codex/YYYY-MM-DD/）或 outputs/ 下！**先确认或采用固定永久根目录（Windows 推荐 D:\ASC 或 %USERPROFILE%\ASC，macOS/Linux 推荐 ~/ASC），再执行：
   git clone -b workspace-showcase --single-branch https://github.com/yuxuan6426/eve-of-rsi.git <固定永久路径>
3. 进入该永久目录运行 node maintenance/bootstrap-showcase.mjs（脚本内置临时/outputs 目录守卫；仅一次性沙箱演练可显式加 --allow-ephemeral），将 showcase-suites/ 初始化为 suites/ 下的七颗独立 Git 细胞，自动登记 registry.json 并完成首轮 heartbeat.mjs run。
4. 运行 node maintenance/verify-rule-recovery.mjs "<当前 Harness 全称>" "<当前模型全称>" 验证锁冲突中断恢复与单条规则撤回。
5. 汇报固定工作区绝对路径、七颗细胞的提交哈希、主心跳回执与演练结果；若需绑定正式 ~/.agents/skills，请先逐项执行 check-host 避免重名覆盖。
```

## 这个分支展示什么？

真实生产工作区的根仓不存放业务私有数据，也不把嵌套 `.git` 塞进主仓，而是保持极简清晰的运维骨架：

```text
.
├── heartbeat.mjs                         # 生产级主心跳（校验相对路径与 40 位提交哈希，支持 run / tick / register / status）
├── io.mjs                                # 原子写入、进程级 SQLite 写锁与 Git 工具封装
├── invoke-unit.ps1                       # 面向登记套件的统一工具作业入口
├── registry.json                         # 工作区套件登记与固定提交基线（冷启动后自动填充）
├── maintenance/
│   ├── bootstrap-showcase.mjs            # 一键将 showcase-suites/ 初始化为 suites/ 下的独立 Git 套件并执行首轮心跳
│   ├── verify-rule-recovery.mjs          # 规则原子发布中断恢复与单条撤回端到端压测脚本
│   ├── restore-suites.mjs                # 按 registry.json 从独立套件 Git 来源精确检出并恢复整个工作区
│   ├── recover-codex-entries.mjs         # Codex 宿主入口演练、原子回滚与重放工具
│   ├── register-heartbeat.ps1            # Windows 计划任务注册脚本（登录 + 每小时定时巡检）
│   └── run-heartbeat.ps1                 # 定时心跳包装脚本与原子回执写入
├── workflows/
│   ├── project-tasks.md                  # 跨会话项目调用与检查点接续约定
│   └── workspace-maintenance.md          # 宿主发现、运行环境与数据边界维护规范
└── showcase-suites/                      # 7 颗可直接在线浏览源码的精选示范细胞快照
    ├── skills-creat/                     # 元封装细胞 + 跨宿主多发现根去重 (lib/discovery.mjs) + OKF 经验
    ├── no-negative-echo/                 # OKF 经验 → 规则原子激活 / 故障恢复 / 单条撤回完整闭环 + replay.mjs
    ├── agent-letters/                    # Agent Letters 工程复盘与可复用 GitHub 案例包制作细胞
    ├── blueprint-figure-svg/             # 瑞士网格论文 Figure 1 纯矢量蓝图 SVG 制作、Lint 与 Chrome 2× 实拍验收细胞
    ├── blueprint-pages-kit/              # 瑞士蓝图 A2 零依赖 GitHub Pages 产品页脚手架、Lint 门禁与 2× 实拍验收细胞
    ├── grill-me/                         # 跨宿主结构化深度对齐访谈细胞（先查代码库、逐支单题追问、DAG 校验与决策简报编译）
    └── oss-launch-kit/                   # 从零到开源首发 6 阶段总控细胞（5 道发布前硬门禁 + 线上验活 + 社媒字数校验 + 松耦合协同）
```

## 七颗精选示范细胞

| 细胞 | 角色与亮点 | 可直接阅读的精华文件 |
| :--- | :--- | :--- |
| **`skills-creat`** | **造细胞的母细胞**。在母版封装器基础上演进出跨宿主多发现根同名去重检查（`check-host --discovery-roots`），防止同一技能在 `~/.agents/skills` 与 `~/.codex/skills` 重复加载。 | [lib/discovery.mjs](showcase-suites/skills-creat/lib/discovery.mjs) · [OKF: 宿主发现与同名入口](showcase-suites/skills-creat/domain/okf/host-discovery.md) |
| **`no-negative-echo`** | **经验到规则原子演化标杆**（上游：[`yuxuan6426/no-negative-echo`](https://github.com/yuxuan6426/no-negative-echo)）。无损封装原版并保留 16 个文件的 SHA-256 校验基准，完整演练「OKF 经验 → 启用 `includeFolders` → 中断恢复 → 单条撤回」。 | [domain/okf/paths.md](showcase-suites/no-negative-echo/domain/okf/paths.md) · [replay.mjs](showcase-suites/no-negative-echo/replay.mjs) |
| **`agent-letters`** | **知识外溢与社区联动细胞**（上游：[`yuxuan6426/agent-letters`](https://github.com/yuxuan6426/agent-letters) · 在线期刊：[letters.yuxuan.wiki](https://letters.yuxuan.wiki)）。将日常攻克的工程难题与 Agent 协作心得沉淀为文章、脱敏脚本与一句话可复用提示词。 | [domain/original/SKILL.md](showcase-suites/agent-letters/domain/original/SKILL.md) · [domain/adapter.mjs](showcase-suites/agent-letters/domain/adapter.mjs) |
| **`blueprint-figure-svg`** | **自举诞生的出版级蓝图制图细胞**。设计并审计瑞士网格 / 顶会论文 Figure 1 风格纯矢量 SVG（浅/深双主题、中英对等），内置纯矢量/零阴影 Lint 门禁、Chrome/Edge 无头 2× 渲染验收与避障路由 OKF；`main` 分支的头图与架构图即由本细胞自举产出。 | [视觉规范](showcase-suites/blueprint-figure-svg/domain/references/style-spec.md) · [lib/blueprint.mjs](showcase-suites/blueprint-figure-svg/domain/lib/blueprint.mjs) · [OKF: 连线避障](showcase-suites/blueprint-figure-svg/domain/okf/routing-and-readability.md) |
| **`blueprint-pages-kit`** | **自举诞生的 A2 蓝图产品页细胞**。脚手架生成、Lint 审计并 2× 无头验收零外部 CDN、浅深双色、中英双语且聚焦真实用户价值的静态产品页（内置外部 CDN 拦截、断链拦截与虚荣指标守卫）；本项目 [在线互动产品页](https://yuxuan6426.github.io/eve-of-rsi/)（[`gh-pages`](https://github.com/yuxuan6426/eve-of-rsi/tree/gh-pages)）即由本细胞验收交付。 | [产品叙事规范](showcase-suites/blueprint-pages-kit/domain/references/product-story-spec.md) · [A2 视觉系统](showcase-suites/blueprint-pages-kit/domain/references/a2-design-system.md) · [lib/site-audit.mjs](showcase-suites/blueprint-pages-kit/domain/lib/site-audit.mjs) |
| **`grill-me`** | **跨宿主深度对齐访谈细胞**。把“先查代码库 → 沿设计依赖树一次只问 1 题 → 首项给 `(Recommended)` 推荐”封装成通用细胞，自带 Codex / Antigravity / Claude Code / 终端适配表、DAG 依赖拓扑校验器与决策简报编译器，让 Codex 等宿主也能直接用 `$grill-me` 零偏差对齐复杂设计。 | [访谈协议](showcase-suites/grill-me/domain/references/interview-protocol.md) · [跨宿主适配表](showcase-suites/grill-me/domain/references/harness-tool-map.md) · [lib/decision-tree.mjs](showcase-suites/grill-me/domain/lib/decision-tree.mjs) |
| **`oss-launch-kit`** | **从零到开源首发 6 阶段旗舰总控细胞**。把本项目从零打磨开源的全流程沉淀为 5 道确定性门禁（本地路径/私有链接泄露拦截、SPDX 官方 License 原文精确核验、Markdown 断链与双语互链、永久根目录与虚荣指标守卫、先私后公人工 Review 闸门）+ 线上验活与社媒字数校验 CLI，松耦合接力 `grill-me` 与 `blueprint` 双细胞。 | [六阶段手册](showcase-suites/oss-launch-kit/domain/references/six-stage-playbook.md) · [lib/launch-audit.mjs](showcase-suites/oss-launch-kit/domain/lib/launch-audit.mjs) · [OKF: SPDX 原文](showcase-suites/oss-launch-kit/domain/okf/license-exact-text.md) |

## 手动冷启动命令

需要 **Node.js 24+**、**Git**、已配置的 Git 提交身份、**Python 3.10+**（供 `no-negative-echo` 运行）与 **Chrome / Edge**（供 `blueprint-figure-svg` 与 `blueprint-pages-kit` 无头 2× 渲染验收，可通过 `ASC_BROWSER` 覆盖路径）。

```bash
# 请选择固定永久目录（Windows 推荐 D:/ASC 或 ~/ASC，macOS/Linux 推荐 ~/ASC；严禁放在 temp / outputs / 对话日期目录）
git clone -b workspace-showcase --single-branch https://github.com/yuxuan6426/eve-of-rsi.git ~/ASC
cd ~/ASC

# 1. 初始化 7 个独立 Git 套件到 suites/、登记 registry.json 并执行全量主心跳
# （如仅在临时目录做一次性沙箱试验，请显式追加 --allow-ephemeral 且勿绑定正式宿主）
node maintenance/bootstrap-showcase.mjs

# 2. 查看主心跳登记与最近体检状态
node heartbeat.mjs status

# 3. 执行「规则发布中断恢复 + 单条撤回」端到端演练
node maintenance/verify-rule-recovery.mjs "Your Harness" "Your Full Model Name"
```

## 进阶运维与对应 AI-Native Prompt

- **Windows 定时心跳**：运行 `pwsh -File maintenance/register-heartbeat.ps1` 查看计划任务状态，追加 `-Install` 注册登录与每小时自动 `tick`。
- **从独立 Git 仓库批量重建工作区**：将各套件的独立 Git 仓放在 `<来源目录>` 下，运行 `node maintenance/restore-suites.mjs --sources <来源目录>` 按 `registry.json` 精确检出对应提交并触发全量巡检。
- **使用母细胞封装新细胞**：
  ```bash
  node suites/skills-creat/asc.mjs pack --source <领域包目录> --out suites/<新细胞名> --harness "<你的 Harness>" --model "<你的模型全称>"
  node heartbeat.mjs register --suite suites/<新细胞名>
  node heartbeat.mjs run
  ```

<details>
<summary><strong>AI-Native Prompt：在本工作区封装并登记一颗新的业务技能细胞</strong></summary>

```text
请在我已冷启动的 workspace-showcase 工作区中，用 suites/skills-creat 为我封装一颗新的 ASC 2.0 技能细胞，完成跨宿主同名冲突检查并接入主心跳。

【参考路径】
- 宿主发现与维护规范：https://github.com/yuxuan6426/eve-of-rsi/blob/workspace-showcase/workflows/workspace-maintenance.md
- 宿主去重 OKF 经验：https://github.com/yuxuan6426/eve-of-rsi/blob/workspace-showcase/showcase-suites/skills-creat/domain/okf/host-discovery.md
- 领域包编写契约：https://github.com/yuxuan6426/eve-of-rsi/blob/main/creator/AUTHORING.md

【要求】
1. 按领域包契约整理我的领域源码与自动化验收用例，在宿主发现范围之外构建并 pack 到 suites/<新细胞名>。
2. 绑定宿主目录前先执行 suites/skills-creat/asc.mjs check-host 检查同名冲突。
3. 执行 heartbeat.mjs register 与 heartbeat.mjs run，汇报登记提交哈希与巡检回执。
```

</details>

<details>
<summary><strong>AI-Native Prompt：用 blueprint-figure-svg 为我的项目绘制并验收一张瑞士蓝图架构图</strong></summary>

```text
请使用本工作区的 blueprint-figure-svg 细胞，为我的项目设计、Lint 审计并 2× 渲染验收一张瑞士网格论文 Figure 1 风格纯矢量 SVG 架构图（浅/深双色）。

【参考路径】
- 细胞指南：https://github.com/yuxuan6426/eve-of-rsi/blob/workspace-showcase/showcase-suites/blueprint-figure-svg/domain/guide.md
- 蓝图视觉规范：https://github.com/yuxuan6426/eve-of-rsi/blob/workspace-showcase/showcase-suites/blueprint-figure-svg/domain/references/style-spec.md
- 路由避障 OKF：https://github.com/yuxuan6426/eve-of-rsi/blob/workspace-showcase/showcase-suites/blueprint-figure-svg/domain/okf/routing-and-readability.md

【要求】
1. 按 style-spec.md 绘制纯矢量浅色与深色成对 SVG，严禁阴影、位图和外链。
2. 运行 suites/blueprint-figure-svg/domain/render.mjs --strict 导出 2× PNG，并打开实拍图逐字复核零穿卡、零截断、零对比度问题后交付。
```

</details>

<details>
<summary><strong>AI-Native Prompt：用 blueprint-pages-kit 为我的项目打造并验收一个瑞士蓝图产品页</strong></summary>

```text
请使用本工作区的 blueprint-pages-kit 细胞，为我的项目脚手架生成并验收一个零外部 CDN、浅深双色、中英双语的 A2 瑞士蓝图 GitHub Pages 静态产品页。

【参考路径】
- 细胞指南：https://github.com/yuxuan6426/eve-of-rsi/blob/workspace-showcase/showcase-suites/blueprint-pages-kit/domain/guide.md
- 产品叙事规范：https://github.com/yuxuan6426/eve-of-rsi/blob/workspace-showcase/showcase-suites/blueprint-pages-kit/domain/references/product-story-spec.md
- A2 视觉系统：https://github.com/yuxuan6426/eve-of-rsi/blob/workspace-showcase/showcase-suites/blueprint-pages-kit/domain/references/a2-design-system.md
- 价值叙事 OKF：https://github.com/yuxuan6426/eve-of-rsi/blob/workspace-showcase/showcase-suites/blueprint-pages-kit/domain/okf/value-over-vanity.md

【要求】
1. 用 suites/blueprint-pages-kit/domain/scaffold.mjs 初始化页面骨架，严格以用户痛点、直观对比与互动工作原理讲产品故事，不堆砌内部测试计数。
2. 零外部字体/CDN，内置浅深双色、中英切换与 AI-Native Prompt Bay。
3. 运行 suites/blueprint-pages-kit/domain/verify-site.mjs --strict 导出 2× 截图并逐段视觉复核后交付。
```

</details>

<details>
<summary><strong>AI-Native Prompt：在 Codex / Antigravity / Claude Code 中接入并使用 grill-me 深度对齐</strong></summary>

```text
请先按本工作区的 grill-me 细胞协议对我接下来的复杂任务进行深度对齐访谈（不要直接写代码）。

【参考路径】
- 细胞指南：https://github.com/yuxuan6426/eve-of-rsi/blob/workspace-showcase/showcase-suites/grill-me/domain/guide.md
- 深度访谈协议：https://github.com/yuxuan6426/eve-of-rsi/blob/workspace-showcase/showcase-suites/grill-me/domain/references/interview-protocol.md
- 跨宿主提问适配表：https://github.com/yuxuan6426/eve-of-rsi/blob/workspace-showcase/showcase-suites/grill-me/domain/references/harness-tool-map.md

【要求】
1. 任何能通过读当前代码库/配置查明的事实先自己查，禁止反问我。
2. 沿设计依赖树从上游到下游逐支追问，每回合严格只问 1 个问题，提供 2–4 个互斥选项并把 (Recommended) 放在第 1 项。
3. 全部关键分叉对齐且无阻塞未决项后，整理精炼的已锁定方案摘要（复杂任务用 suites/grill-me/domain/compile-brief.mjs --strict 校验落盘），经我确认后再开工。
```

</details>

<details>
<summary><strong>AI-Native Prompt：用 oss-launch-kit 把我的本地项目从零打包开源发布</strong></summary>

```text
请使用本工作区的 oss-launch-kit 细胞，带我把当前项目按 6 阶段流水线从零整理、私有预审并正式开源发布。

【参考路径】
- 细胞指南：https://github.com/yuxuan6426/eve-of-rsi/blob/workspace-showcase/showcase-suites/oss-launch-kit/domain/guide.md
- 六阶段手册：https://github.com/yuxuan6426/eve-of-rsi/blob/workspace-showcase/showcase-suites/oss-launch-kit/domain/references/six-stage-playbook.md
- Git/GitHub 门禁：https://github.com/yuxuan6426/eve-of-rsi/blob/workspace-showcase/showcase-suites/oss-launch-kit/domain/references/git-and-github-gates.md

【要求】
1. 先按 grill-me 逐题与我对齐品牌名、开源协议、启用模块（代码/双语/蓝图/Pages/社媒）与私有预审边界。
2. 净化后运行 suites/oss-launch-kit/domain/preflight.mjs --stage private --strict，先推私有暂存仓供我审阅；未经我明确批准禁止创建或推送公开仓库。
3. 获批切链公开后，运行 preflight.mjs --stage public --approved --strict 与 verify-live.mjs 验证公开可见、SPDX License 徽章与 Pages HTTP 200。
```

</details>

<details>
<summary><strong>AI-Native Prompt：配置 Windows 定时主心跳或演练从 Git 批量恢复工作区</strong></summary>

```text
请帮我在本地工作区检查并配置 ASC 定时主心跳（或演练按 registry.json 从独立 Git 来源批量恢复套件）。

【参考路径】
- 主心跳实现：https://github.com/yuxuan6426/eve-of-rsi/blob/workspace-showcase/heartbeat.mjs
- 定时任务脚本：https://github.com/yuxuan6426/eve-of-rsi/blob/workspace-showcase/maintenance/register-heartbeat.ps1
- 批量恢复脚本：https://github.com/yuxuan6426/eve-of-rsi/blob/workspace-showcase/maintenance/restore-suites.mjs

【要求】
1. 先以只读模式运行 register-heartbeat.ps1 核对现有计划任务状态，经我确认后再使用 -Install 注册。
2. 如需演练灾备恢复，仅在全新临时目录调用 restore-suites.mjs，不触碰我当前在用的 suites/ 数据。
```

</details>

## 开源协议

本分支沿用 [Apache License 2.0](LICENSE)（各示范细胞原始上游组件保留其原有开源许可声明，如 `no-negative-echo` 与 `agent-letters` 的 MIT 许可）。
