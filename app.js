const REPO = 'https://github.com/yuxuan6426/eve-of-rsi';

const I18N = {
  zh: {
    brandCn: '生生',
    navDiff: '30 天命运',
    navAnatomy: '工作逻辑',
    navBlueprint: '系统蓝图',
    navPractice: '复杂任务实践',
    navAi: 'AI-Native 接入',
    eyebrowMeta: '一次封装 · 全宿主零偏移 · 极简薄入口 · 契约组合零耦合',
    heroTitleMain: '生生',
    heroThesis: '简单任务根本不需要 Skill；真正需要 Skill 的，都是最怕理解偏移的复杂长链路。',
    heroLead: '你在 Codex 里跑通并封好的复杂技能，换到 Antigravity 或 Claude Code 一调用就容易理解跑偏；技能装多了不仅 <code>SKILL.md</code> 塞爆上下文，多技能串联更会退化成互相绑死的蜘蛛网。生生（协议系列 ASC 2.0 · 当前发行版 <code>v2.2.1</code>）把复杂能力封装成独立运转、极简薄入口、契约插拔组合、会安全成长且自带自愈门禁的 Git 技能细胞——把秩序与平静还给人。',
    heroCtaCopy: '一键复制 AI-Native 接入 Prompt',
    heroCtaExplore: '体验 5 大工作逻辑 ↓',
    linkShowcase: '17 细胞生产参考工作区 ↗',
    linkSpec: 'ASC 2.0 正式规范 ↗',
    linkTopo: '契约与零三角门禁 ↗',
    linkHook: '三宿主壳层 Hook ↗',
    thinOldTag: '传统裸写 Skill',
    thinOldText: '几千字塞进系统提示词 · 换宿主靠猜意图 · 装十个就开始降智',
    thinNewTag: '生生 ASC 2.0 薄入口',
    thinNewText: '注册入口永远极简 · 命中才按需读指南与经验 · 全宿主走同一确定性协议',
    diffTitle: '第一天都能跑，真正拉开差距的是第三十天',
    diffSub: '切换时间节点，看看传统 Skill 和生生细胞在真实高频使用后的截然不同走向。',
    diffOldLabel: '传统裸写 SKILL',
    diffNewLabel: '生生 · ASC 2.0 技能细胞',
    anatTitle: '五大核心工作逻辑 · 互动解剖台',
    anatSub: '点开下面 5 个真实场景，直观搞懂“为什么这样设计”以及“用了之后到底省了多少心”。',
    tab1: '跨宿主同义与按需加载',
    tab2: '套件与项目双边界隔离',
    tab5: '契约组合与零三角门禁',
    tab3: '可逆成长与单条撤回',
    tab4: '故障注入与心跳自愈',
    p1Head: '你在 Codex 跑通的复杂链路，切到 Antigravity 为什么绝不跑偏？',
    p1Body: '普通 Skill 把一切塞进冗长自然语言，换个宿主、换个模型就会产生理解偏差。ASC 2.0 把宿主职责压缩到“发现 3 行入口 → 按统一协议读取指南并调用确定性 CLI”。试着切换不同宿主与状态：',
    modeIdle: '平时空闲（常驻上下文）',
    modeActive: '命中任务（按需逐层展开）',
    p2Head: '为什么必须在“套件内工作区”跑环境，而把业务留在用户项目？',
    p2Body: '把技能依赖、缓存与脚本全塞进项目仓库，很快就会依赖冲突、Git 满屏垃圾甚至误传私密文件。生生画清两块互不侵犯的领地：',
    bProjTitle: '业务项目只保留与你有关的文件',
    bProjNote: '不掺杂任何 Conda 环境、node_modules 或技能脚本；随时换终端或换另一款 AI 接着跑。',
    bCellTitle: '细胞内部独自消化所有重依赖与临时杂物',
    bCellNote: '装 30 个不同 Python 版本的技能也零冲突；换新电脑只需克隆细胞 Git 仓，私有隐私绝不进技能包。',
    w1t: '项目零污染', w1d: '删改业务目录绝不伤技能',
    w2t: '依赖不打架', w2d: '每颗细胞独享锁定运行时',
    w3t: '契约零穿透', w3d: '白名单解析 + DAG 门禁防穿仓',
    w4t: '迁机秒复现', w4d: '脱离母版也能从 Git 冷启动',
    p3Head: '能力怎么越用越强，同时绝不把昨天好好的流程改坏？',
    p3Body: '生生把“记笔记（经验）”和“改行为（规则）”明确拆成两级安全门禁——点击下方三个阶段体会可逆成长的掌控感：',
    g0Tab: '① 验收后记一笔 OKF',
    g1Tab: '② 升级规则先闯测试门禁',
    g2Tab: '③ 不满意随时单条撤回',
    p4Head: '亲手试着“搞破坏”，看心跳与自修复怎么帮你兜底',
    p4Body: '长期跑几十个技能最怕当环境保姆。点下面任意一个“故障按钮”，看看单个细胞的 <code>pulse</code>、主心跳 <code>heartbeat</code> 与检查点如何静默救场，且故障严格隔离不连累其他技能：',
    fHost: '模拟：宿主升级把 SKILL.md 入口弄丢',
    fEnv: '模拟：误删细胞虚拟环境或换了旧 Node',
    fCrash: '模拟：复杂任务跑一半断电强退',
    fTopo: '模拟：新技能写死兄弟路径或引入传递三角',
    p5Head: '多个技能一起干活，怎么避免“牵一发崩全身”的蜘蛛网耦合？',
    p5Body: '当技能 A 引用了 B，新技能 C 又照抄 A 的链路同时绑死 A 和 B，或者写死兄弟目录相对路径，整个技能库就会迅速腐化。v2.2 引入版本化 <code>exports / consumes</code> 契约、<code>&lt; 500B</code> 契约卡片与主心跳全图 DAG 门禁——切换下方三种组合态直观对比：',
    t0Tab: '① 纯 LoRA 增量 + <500B 契约卡',
    t1Tab: '② 拦截“过度链接”传递三角与穿仓',
    t2Tab: '③ ASC_SUITE_MAP 零前置独立打包',
    bpTitle: '一张图纸看全整套协作闭环',
    bpSub: '这张纯矢量瑞士蓝图随你右上角的中英文与明暗开关实时切换——它本身就是我们刚封装的独立细胞 <code>blueprint-figure-svg</code> 自举画出、注册进 Codex 与 Antigravity 共享 3 行薄入口后的首个成果。',
    bpCapLeft: 'FIG. 01 · 纯矢量瑞士蓝图，零外部图床、明暗与双语自适应',
    bpCapRight: '查看 blueprint-figure-svg 细胞源码 ↗',
    pracTitle: '为什么复杂真实任务天生需要生生？',
    pracSub: '越是步骤多、依赖重、容错低的真实产线，越能感受到协议化隔离与可逆成长带来的踏实感。',
    p0CardTitle: '品牌办公 Bot 工坊',
    p0CardDesc: '本身即独立 ASC 2.0 细胞仓：声明式 <code>bot-spec.json</code> 一键生成 OpenMausBot 22 模块 Overlay、1+12 模型矩阵、双端受限 MCP、多套件 <code>ASC_SUITE_MAP</code> 零前置契约注入与安装包零泄露扫描。',
    p0CardExtra: '开发遵循 ASC 2.0 · 客户裸机安装即用',
    p1CardTitle: '多模态音视频与科学动画组群',
    p1CardDesc: '<code>media-evidence</code> + <code>video-voice</code> + <code>music-production</code> + <code>video-assembly</code> + <code>physanim</code> 各自隔离 Conda/Python 锁环境，通过版本化 <code>exports / consumes</code> 契约与 48kHz WAV / 词级时间码工件协议接力，由 <code>heartbeat graph</code> DAG 门禁拦截跨仓路径穿透。',
    p1CardExtra: '9 技能剪映组合套件：jianying-editing-suite ↗',
    p2CardTitle: '职业经历与事实增长库',
    p2CardDesc: '私有履历与联系方式严格锁在本地数据边界，日常新成果跨会话通过 <code>growth</code> 持续入账并随时可撤回；按真实招聘 JD 硬判据输出纯黑白 A4 单页 PDF 与离线 HTML，由 <code>audit:copy</code> 与 <code>inspect:pdf</code> 守住底线。',
    p2CardExtra: '私有数据零外泄 · 支持无损历史压缩',
    cellsTitle: '参考工作区分支 <code>workspace-showcase</code> · 17 颗 v2.2.1 契约解耦示范细胞',
    cellsLink: '浏览分支源码 ↗',
    cfAll: '全部 (17)',
    cfMeta: '元能力与蓝图 (7)',
    cfSci: '科研与三维可视化 (3)',
    cfGpu: '跨云算力调度 (2)',
    cfMedia: '多模态音视频与排版 (5)',
    aiTitle: '人看懂为什么好用，干活直接交给 Agent',
    aiSub: '选好场景，复制带精确 GitHub 路径链接的 AI-Native Prompt，贴给 Codex / Antigravity / Claude Code / WorkBuddy 即可上手。',
    ptab1: '01 · 3 分钟沙箱体验薄入口与断点续跑',
    ptab2: '02 · 一键冷启动 17 细胞生产参考工作区',
    ptab3: '03 · 把你现有的复杂流程封成第一颗细胞',
    ptab4: '04 · 全图契约解耦与消除过度链接审计',
    btnCopy: '复制 Prompt',
    btnCopied: '已复制 ✓'
  },
  en: {
    brandCn: 'ShengSheng',
    navDiff: 'Day 1 → 30',
    navAnatomy: 'How It Works',
    navBlueprint: 'Blueprint',
    navPractice: 'Complex Cases',
    navAi: 'AI-Native',
    eyebrowMeta: 'Pack Once · Zero Drift · Thin Entry · Contract DAG',
    heroTitleMain: 'ShengSheng',
    heroThesis: 'Simple tasks never needed skills. Complex workflows do—and complex workflows cannot survive semantic drift.',
    heroLead: 'A complex workflow packaged inside Codex often drifts the moment you invoke it from Antigravity or Claude Code; bloated <code>SKILL.md</code> files burn context, and multi-skill pipelines tangle into brittle spiderwebs. ShengSheng (Protocol ASC 2.0 · Release <code>v2.2.1</code>) turns complex capabilities into standalone, contract-typed, self-growing, self-healing Git skill cells.',
    heroCtaCopy: 'Copy AI-Native Onboarding Prompt',
    heroCtaExplore: 'Explore 5 Core Mechanics ↓',
    linkShowcase: '17-Cell Production Reference Workspace ↗',
    linkSpec: 'ASC 2.0 Formal Spec ↗',
    linkTopo: 'Contract & Anti-Triangle DAG ↗',
    linkHook: 'Cross-Host Shell Hook ↗',
    thinOldTag: 'Raw Prose Skill',
    thinOldText: 'Thousands of words permanently in context · Every harness guesses differently',
    thinNewTag: 'ASC 2.0 Thin Entry',
    thinNewText: 'Always 3 lines registered · Loads depth strictly on demand · Same deterministic protocol everywhere',
    diffTitle: 'Any Skill Works on Day 1. Day 30 Separates Toys from Systems.',
    diffSub: 'Switch across time to compare how raw prompt skills decay versus how ASC cells compound.',
    diffOldLabel: 'RAW PROMPT SKILL',
    diffNewLabel: 'SHENGSHENG · ASC 2.0 CELL',
    anatTitle: 'Five Operating Mechanics · Interactive Anatomy',
    anatSub: 'Inspect each design decision hands-on to see exactly what headaches it eliminates.',
    tab1: 'Zero-Drift & On-Demand Load',
    tab2: 'Isolated Cell vs. Clean Project',
    tab5: 'Contract Chips & Zero-Triangle DAG',
    tab3: 'Reversible Growth & Retract',
    tab4: 'Break It & Watch Self-Heal',
    p1Head: 'Why Does a Complex Codex Cell Run Identically in Antigravity?',
    p1Body: 'Instead of making each harness interpret long prose, ASC 2.0 keeps only a 3-line stub in host directories and runs the workflow through one deterministic protocol & CLI. Toggle harnesses and states:',
    modeIdle: 'Idle (Always-On Context)',
    modeActive: 'Triggered (On-Demand Load)',
    p2Head: 'Why Run Environments Inside the Cell Instead of Inside Your Project?',
    p2Body: 'Mixing skill dependencies and scratch files into user repos causes runtime collisions, messy git trees, and secret leaks. ASC 2.0 draws a clean boundary:',
    bProjTitle: 'Your Project Stays Spotless',
    bProjNote: 'No Conda envs, no node_modules clutter, no skill scripts—pick up progress from any terminal or model.',
    bCellTitle: 'Each Cell Absorbs Its Own Dependencies & Scratch Work',
    bCellNote: 'Run 30 conflicting Python/Node stacks side-by-side; cold-boot on a new machine from Git without touching private project files.',
    w1t: 'Spotless Repos', w1d: 'Editing projects never breaks cells',
    w2t: 'Zero Dependency Clashes', w2d: 'Isolated locked runtime per cell',
    w3t: 'Contract DAG Guard', w3d: 'Allowlisted resolve blocks path piercing',
    w4t: 'Instant Migration', w4d: 'Cold-boot anywhere from Git alone',
    p3Head: 'How Do Capabilities Grow Without Breaking Yesterday’s Pipeline?',
    p3Body: 'ShengSheng separates reusable notes (OKF) from active behavioral rules behind an acceptance gate. Click through the three moments:',
    g0Tab: '① Capture Verified OKF Note',
    g1Tab: '② Gate Behavioral Rules',
    g2Tab: '③ Retract Any Single Rule',
    p4Head: 'Try Breaking Something—Watch Heartbeat & Checkpoints Recover',
    p4Body: 'Stop babysitting broken skills. Click any fault below to see how pulse, heartbeat, and checkpoints heal cleanly while isolating failures to one cell:',
    fHost: 'Simulate: Host upgrade wiped SKILL.md',
    fEnv: 'Simulate: Deleted venv or outdated Node',
    fCrash: 'Simulate: Hard crash mid-pipeline',
    fTopo: 'Simulate: Hardcoded sibling path or transitive triangle',
    p5Head: 'How Do Multiple Cells Compose Without Becoming a Brittle Spiderweb?',
    p5Body: 'When Skill A calls B and Skill C copies A’s chain to hard-link both A and B (or pierces relative sibling folders), upgrading one tool breaks three pipelines. v2.2 introduces versioned <code>exports / consumes</code> contracts, <code>&lt; 500B</code> contract cards, and workspace DAG gates—toggle the three composition states below:',
    t0Tab: '① Pure LoRA Delta + <500B Card',
    t1Tab: '② Block Transitive Triangles & Piercing',
    t2Tab: '③ ASC_SUITE_MAP Zero-Prereq Bundle',
    bpTitle: 'The Complete Self-Growing Loop on One Sheet',
    bpSub: 'This pure-vector Swiss blueprint tracks your language and theme toggles live—dogfooded by our own <code>blueprint-figure-svg</code> cell shared via one 3-line entry across Codex and Antigravity.',
    bpCapLeft: 'FIG. 01 · Pure-vector Swiss blueprint, zero external images, dark/light adaptive',
    bpCapRight: 'Inspect blueprint-figure-svg source ↗',
    pracTitle: 'Why Complex Real Pipelines Naturally Need ASC 2.0',
    pracSub: 'The heavier the dependencies and the longer the chain, the more you feel the calm of deterministic boundaries.',
    p0CardTitle: 'Branded Office Bot Forge',
    p0CardDesc: 'Itself a standalone ASC 2.0 cell repo turning one <code>bot-spec.json</code> into 22 OpenMausBot overlay modules, a 1+12 LLM matrix, confined Web/Desktop MCP, <code>ASC_SUITE_MAP</code> zero-prereq multi-cell contract bundling, and installer zero-leak audits.',
    p0CardExtra: 'Built on ASC 2.0 · Zero-prereq client installer',
    p1CardTitle: 'Multimodal & Physics Constellation',
    p1CardDesc: '<code>media-evidence</code> + <code>video-voice</code> + <code>music-production</code> + <code>video-assembly</code> + <code>physanim</code> isolate locked Conda/Python runtimes and hand off via versioned <code>exports / consumes</code> contracts—guarded against path piercing and triangles by <code>heartbeat graph</code>.',
    p1CardExtra: '9-skill suite: Monica-423/jianying-editing-suite ↗',
    p2CardTitle: 'Living Career Fact Ledger',
    p2CardDesc: 'Private career history stays strictly isolated while new shipped milestones accumulate via <code>growth</code> (with instant revert); exports tailored A4 PDFs/HTML gated by <code>audit:copy</code> and <code>inspect:pdf</code>.',
    p2CardExtra: 'Private facts stay local · Lossless history compaction',
    cellsTitle: 'Reference Branch <code>workspace-showcase</code> · 17 Curated Cells (v2.2.1 DAG)',
    cellsLink: 'Browse Branch ↗',
    cfAll: 'All (17)',
    cfMeta: 'Meta & Blueprint (7)',
    cfSci: 'Sci & 3D Viz (3)',
    cfGpu: 'Cloud GPU (2)',
    cfMedia: 'Media & Publishing (5)',
    aiTitle: 'Clear Value for Humans. One-Click Execution for Agents.',
    aiSub: 'Choose a goal and paste the repo-linked AI-native prompt straight into Codex, Antigravity, Claude Code, or WorkBuddy.',
    ptab1: '01 · Try Thin Entry & Resume in 3 Min',
    ptab2: '02 · Boot 17-Cell Reference Workspace',
    ptab3: '03 · Pack Your Own Complex Workflow',
    ptab4: '04 · Audit & Decouple Cell Topology',
    btnCopy: 'Copy Prompt',
    btnCopied: 'Copied ✓'
  }
};

const TIMELINE = {
  zh: [
    {
      oldTitle: 'Day 1：在当前工具里勉强跑通',
      oldItems: [
        '写了几百行自然语言提示词和零散脚本，在 Codex 里调通了一次。',
        '所有依赖装在全局环境，临时文件直接落在业务目录里。',
        '看起来挺省事——只要永远不换工具、不升级、不出错。'
      ],
      newTitle: 'Day 1：边界清晰、薄入口就绪',
      newItems: [
        '母细胞按显式清单封装出独立 Git 细胞，顺手挡掉未声明的 .env。',
        '注册进宿主目录的只有 3 行极简 SKILL.md，不占常驻上下文。',
        '项目只管输入和检查点，依赖和临时区关在细胞自己的 .local/ 里。'
      ]
    },
    {
      oldTitle: 'Day 7：换宿主就跑偏，上下文开始发胀',
      oldItems: [
        '把 Codex 封的 Skill 拿去 Antigravity / Claude Code 用，步骤理解出现细微偏移，复杂产线悄悄出错。',
        '装了 15 个技能后，每条 SKILL.md 越补越长，还没开口干活就被吃掉几万 Token。',
        'A 技能要 Python 3.10、B 技能要 Python 3.13，全局环境互相打架。'
      ],
      newTitle: 'Day 7：跨宿主同义执行，装几十个仍轻盈',
      newItems: [
        'Codex、Antigravity、Claude Code 共享同一份 3 行薄入口，触发后走同一套确定性协议与 CLI，绝不靠猜。',
        '空闲时常驻上下文几乎为零，命中才按需读取指南与相关 OKF 经验。',
        '每颗细胞自带私有锁定环境，30 个技能并行零冲突，业务目录一尘不染。'
      ]
    },
    {
      oldTitle: 'Day 30：失忆循环 + 蜘蛛网耦合不敢动',
      oldItems: [
        '昨晚熬夜踩平的坑沉在聊天记录里，今天新窗口照样踩一遍。',
        'A 技能引用 B，C 技能照抄 A 把 A 和 B 一块绑死，改一处基础脚本直接连环炸崩三条产线。',
        '想优化一条规则顺手改了提示词，结果把昨天稳定跑通的老任务搞崩，宿主升级覆盖入口也直到交付前才爆雷。'
      ],
      newTitle: 'Day 30：契约清清爽爽，越用越稳',
      newItems: [
        '报错恢复轮由壳层 Hook 至多唤醒一次去重反刍写入 OKF，平滑轮零打扰；compact 无损归档历史保持单根精简。',
        '多细胞组合只走 <500B 契约卡与白名单 resolve，heartbeat graph 自动阻断环路、传递三角与硬路径穿仓。',
        '规则升级先闯全量门禁且支持单条撤回；三宿主壳层 Hook（零系统计划任务）毫秒级自愈薄入口，坏一颗绝不连累全局。'
      ]
    }
  ],
  en: [
    {
      oldTitle: 'Day 1: Works Once in One Tool',
      oldItems: [
        'Long natural-language instructions and ad-hoc scripts get a workflow working inside Codex.',
        'Dependencies land in global Python/Node; scratch files spill into the user project.',
        'Feels fast—as long as you never switch tools, never upgrade, and never crash.'
      ],
      newTitle: 'Day 1: Clean Boundaries & 3-Line Entry',
      newItems: [
        'skills-creat packs a standalone Git cell from an explicit manifest, automatically blocking .env secrets.',
        'Host registration is just a 3-line SKILL.md stub—almost zero always-on context cost.',
        'Projects keep only inputs and checkpoints; locked runtimes stay inside the cell’s .local/.'
      ]
    },
    {
      oldTitle: 'Day 7: Harness Drift & Context Bloat',
      oldItems: [
        'Invoking a Codex-authored skill from Antigravity or Claude Code causes subtle step drift in complex pipelines.',
        'After installing 15 skills, bloated SKILL.md files burn tens of thousands of tokens before you even ask.',
        'Conflicting Python/Node versions fight across global environments.'
      ],
      newTitle: 'Day 7: Zero-Drift Portability at Scale',
      newItems: [
        'Codex, Antigravity, Claude Code, and WorkBuddy share the same 3-line entry and execute the same deterministic CLI.',
        'Full guides and matching OKF notes load strictly on demand—dozens of cells stay feather-light.',
        'Each cell runs its own locked runtime and temp workspace; user repos stay spotless.'
      ]
    },
    {
      oldTitle: 'Day 30: Amnesia Loop & Brittle Spiderweb',
      oldItems: [
        'Hard-won fixes stay trapped in closed chats and repeat every week.',
        'Skill A calls B, Skill C copies A and hard-links both A and B—upgrading one helper shatters three downstream workflows.',
        'Prompt tweaks break yesterday’s working runs with no clean rollback, while host updates wipe entries right before deadlines.'
      ],
      newTitle: 'Day 30: Clean Contract Chips & Calm Compounding',
      newItems: [
        'Shell Stop hooks nudge deduplicated OKF reflection at most once on error-recovery turns (0 noise on smooth runs); compact archives epochs losslessly.',
        'Multi-cell pipelines compose via <500B contract cards and allowlisted resolve while heartbeat graph blocks cycles, transitive triangles, and path piercing.',
        'Behavioral rules clear full acceptance gates and stay individually retractable; zero-cron shell hooks heal stubs in milliseconds.'
      ]
    }
  ]
};

const GROWTH_STEPS = {
  zh: [
    {
      tag: 'LEVEL 1 · EXPERIENCE (OKF 0.3)',
      title: '先记经验，不偷偷改代码',
      what: '任务验收通过、交付前复盘：如果这次踩到了可跨项目复用的新坑（比如“多发现根同名冲突”或“反馈线绕行防穿卡”），Agent 把复现条件、解法与证据通过 learn 写入细胞自有的 domain/okf/*.md。',
      why: '好处：明天不管你在 Codex 还是 Antigravity 开启新会话，宿主都会按需读到这条经验，不再交重复学费；同时它只作知识参考，绝不会擅自改动可执行代码。'
    },
    {
      tag: 'LEVEL 2 · GATED RULE PROMOTION',
      title: '想真正改变行为？先闯全量测试门禁',
      what: '当某条经验成熟到需要固化为程序行为（比如让扫描器默认覆盖文件夹相对路径），Agent 提交一条带 OKF 溯源的规则候选。细胞锁住写入，将新规则叠加到现有规则上重跑全量领域用例——全部绿灯后才原子提交并切换生效版本。',
      why: '好处：门禁不过则原生效版本纹丝不动；正在跑的旧任务继续锁定开工时的历史规则，新任务才自动启用新规则，绝不“改一个新需求顺手炸了老流程”。'
    },
    {
      tag: 'LEVEL 3 · SINGLE-RULE RETRACTION',
      title: '发现早年某条规则过时了？精准单条撤回',
      what: '不同于暴力 git reset 把后面所有好改动一起抹掉，ASC 支持提交一条 remove 撤回事件，仅撤销指定的早期规则，重新验收剩余全部规则组合通过后原子生效。',
      why: '好处：保留之后所有依然有效的成长成果，让“AI 自我进化”变成一件完全可控、可审、可逆的安心事。'
    }
  ],
  en: [
    {
      tag: 'LEVEL 1 · EXPERIENCE (OKF 0.3)',
      title: 'Capture Verified Knowledge Without Silent Code Mutation',
      what: 'Right after domain checks pass and before final reply, the agent records genuinely reusable fixes (conditions, method, proof) into cell-owned domain/okf/*.md via learn.',
      why: 'Benefit: Whether tomorrow’s session runs in Codex or Antigravity, the lesson loads on demand—while never secretly altering runtime code.'
    },
    {
      tag: 'LEVEL 2 · GATED RULE PROMOTION',
      title: 'Changing Behavior Requires Clearing the Full Test Gate',
      what: 'When an OKF insight graduates into an active rule, a signed proposal runs the full combined domain suite under a write lock. Only passing sets commit rules.json and atomically advance refs/asc/live.',
      why: 'Benefit: Failing proposals leave live behavior untouched; in-flight tasks stay pinned to their starting rules while new tasks pick up the upgrade.'
    },
    {
      tag: 'LEVEL 3 · SINGLE-RULE RETRACTION',
      title: 'Outdated Early Rule? Retract Just That One',
      what: 'Instead of destructive git resets that wipe newer improvements, submit a remove event targeting one earlier rule ID, revalidate the remaining active set, and promote cleanly.',
      why: 'Benefit: Keep every newer gain intact while rolling back one bad assumption—making agent self-growth calm and reversible.'
    }
  ]
};

const FAULTS = {
  zh: {
    host: {
      incident: '故障现场：宿主客户端升级或误操作删掉了 ~/.agents/skills/my-cell/SKILL.md，或被写入了残缺内容。',
      action: '自愈动作：Antigravity / Codex / Claude Code 的 SessionStart 壳层 Hook（asc-hook.mjs，零子进程）在会话启动百毫秒内识别缺失/漂移并校验 asc-owner 归属标记后直接原地重建薄入口；或由单细胞 asc.mjs ensure 自动触发 pulse 修复。',
      outcome: '结果：零人工干预恢复发现；若发现该位置已被外部其他技能占用，则礼貌停手报错、绝不覆盖他人文件，且其余细胞巡检继续正常通过。'
    },
    env: {
      incident: '故障现场：细胞私有 Python/npm 依赖环境被误删、损坏，或 Windows PATH 首位切到了不兼容的旧版 Node.js。',
      action: '自愈动作：Windows 启动器自动跳过不兼容旧版 Node 定位合格运行时；pulse 核对运行环境指纹异常后，按 Git 锁定的版本声明在隔离临时目录重建新环境，跑通领域验收后才原子替换。',
      outcome: '结果：上游断网或安装失败时，原可用环境不会被中途毁掉；任何历史提交的环境都可通过 rebuild --ref 精确复原。'
    },
    crash: {
      incident: '故障现场：多阶段复杂长任务跑到第 2 步时遭遇断电、网络断开、或者 Token 耗尽强行退出。',
      action: '自愈动作：新终端或另一款 Agent 读取项目内 .asc/tasks/<id>/task.json，逐一校验输入与已完成阶段文件的 SHA-256 指纹，自动清理细胞残留临时区，从检查点直接 resume 剩余步骤。',
      outcome: '结果：零重复算力浪费、不从头返工；若中间文件被人为篡改则立刻拒绝并提示，守住交付真实性。'
    },
    topo: {
      incident: '故障现场：新写的技能 C 偷懒写死了 ../../music-production 相对路径，或者照抄 A 的说明同时链接了 A 和 B（形成 C→A→B 且 C→B 传递三角）。',
      action: '自愈动作：打包阶段 pack 与主心跳 heartbeat.mjs graph（含 SessionStart 钩子）当场定位越界路径、未声明隐式边或传递三角，并给出精确解耦指引与基座爆炸半径。',
      outcome: '结果：蜘蛛网耦合在入库前即被拦截；改用 consumes 白名单 + asc.mjs resolve 后，多细胞自由插拔升级且永不击穿邻居。'
    }
  },
  en: {
    host: {
      incident: 'Incident: A host upgrade deleted ~/.agents/skills/my-cell/SKILL.md or corrupted the stub.',
      action: 'Self-Heal: The zero-subprocess SessionStart shell hook (asc-hook.mjs across Antigravity/Codex/Claude) verifies the asc-owner marker and silently restores the thin entry within ~100ms, or pre-call asc.mjs ensure auto-triggers pulse.',
      outcome: 'Outcome: Host discovery recovers hands-off; if an external skill owns that path, ASC refuses to overwrite it while all other cells keep passing.'
    },
    env: {
      incident: 'Incident: A cell’s private Python/npm runtime was deleted or Windows PATH put an outdated Node first.',
      action: 'Self-Heal: The launcher bypasses incompatible Node versions; pulse rebuilds the locked environment in a staging directory from Git config and swaps only after domain tests pass.',
      outcome: 'Outcome: Upstream outages never wreck the working runtime, and any past commit’s environment can be recreated via rebuild --ref.'
    },
    crash: {
      incident: 'Incident: Power loss, network drop, or context limit killed a complex multi-stage run halfway through.',
      action: 'Self-Heal: Any fresh terminal or harness reads .asc/tasks/<id>/task.json, verifies completed stage SHA-256 hashes, sweeps stale cell temp jobs, and resumes only remaining steps.',
      outcome: 'Outcome: Zero wasted rework; tampered stage artifacts are rejected immediately to protect delivery integrity.'
    },
    topo: {
      incident: 'Incident: A new cell C hardcodes ../../music-production or copies cell A’s pipeline to link both A and B (creating a C→A→B & C→B transitive triangle).',
      action: 'Self-Heal: pack, SessionStart, and heartbeat.mjs graph flag the relative escape, undeclared edge, or transitive triangle immediately with exact blast-radius diagnostics.',
      outcome: 'Outcome: Spiderweb over-linking is stopped before shipping; switching to allowlisted consumes + asc.mjs resolve keeps every cell decoupled and swappable.'
    }
  }
};

const TOPO_MODES = {
  zh: {
    clean: {
      cards: [
        { k: 'PROVIDER · <500B CARD', t: '基座细胞显式导出契约', b: '例如 opendev-workflow 导出 asc.compute.opendev-image-edit@1；asc.mjs contract 仅输出 <500B 契约卡，宿主无需通读几千行基座源码。', hi: false },
        { k: 'CONSUMER · PURE LORA', t: '高阶细胞只留本领域纯增量', b: '例如 exam-review-forge 只写纯黑白防拉伸配图前后处理与五重排版门禁，绝不复制 API 密钥路由或网关重发栈。', hi: true },
        { k: 'ALLOWLIST RESOLVE', t: '白名单寻址与爆炸半径可算', b: '仅在 skill.json 的 consumes 声明过的契约才允许通过 asc.mjs resolve 寻址；heartbeat.mjs graph 一秒算出每个基座的下游爆炸半径。', hi: false }
      ],
      benefit: '<strong>当前收益（正交组合态）：</strong>升级底层算力网关或音频合成器时，上游教学动画与复习排版细胞零代码改动、零上下文膨胀。'
    },
    triangle: {
      cards: [
        { k: 'ANTI-PATTERN DETECTED', t: '过度链接现场：C → A → B 且 C → B', b: 'A 引用了 B，C 参考 A 的链路时直接把 A 和 B 一并写进依赖，甚至在脚本里写死 ../../B 跨仓路径。', hi: false },
        { k: 'DAG & FIREWALL GATE', t: 'heartbeat.mjs graph 当场阻断', b: '主心跳全图审计自动拦截 5 类违规：循环依赖、传递三角冗余边、未声明隐式引用、跨仓硬路径穿透、以及对 registry-dev 开发态套件的越界引用。', hi: true },
        { k: 'CLEAN DECOUPLING FIX', t: '二选一归正，消灭蜘蛛网', b: '若 C 只需 B 的底层能力，就只声明 consumes B 的版本化契约；若 C 走 A 的高层编排，就只调 A 而不穿透触碰 B。', hi: false }
      ],
      benefit: '<strong>当前收益（门禁拦截态）：</strong>哪怕工作区长到 30+ 颗细胞，拓扑图依然是一张无环、无三角、无暗线的干净有向无环图（DAG）。'
    },
    bundle: {
      cards: [
        { k: 'DEV WORKSPACE', t: '开发期：工作区台账自动寻址', b: '本机开发时，asc.mjs resolve 自动从最近的生产 registry.json 解析契约提供方（硬隔离跳过 registry-dev.json）。', hi: false },
        { k: 'STANDALONE BUNDLE', t: '分发期：自动注入 ASC_SUITE_MAP', b: 'asc-bot-forge 以 vendor 模式把多颗协作细胞打入桌面客户端或 Web Bot 时，自动注入 ASC_SUITE_MAP 环境变量映射。', hi: true },
        { k: 'BARE CLIENT PC', t: '客户裸机：零 Git / 零工作区即装即跑', b: '同一套细胞源码无需改一行路径，在没有安装 Git、没有 D:\\ASC 的普通 Windows 客户机上离线秒级解析契约并协同执行。', hi: false }
      ],
      benefit: '<strong>当前收益（零前置分发态）：</strong>真正打通“开发者按 ASC 2.0 严谨契约协作 → 最终用户双击安装包开箱即用”的最后一公里。'
    }
  },
  en: {
    clean: {
      cards: [
        { k: 'PROVIDER · <500B CARD', t: 'Foundation Exports Typed Ports', b: 'e.g. opendev-workflow exports asc.compute.opendev-image-edit@1; asc.mjs contract emits a <500B card so agents never read provider internals.', hi: false },
        { k: 'CONSUMER · PURE LORA', t: 'High-Order Cell Keeps Pure Delta', b: 'e.g. exam-review-forge retains only pure B&W figure padding/pixel-audit and typesetting gates—zero duplicated gateway/key/proxy code.', hi: true },
        { k: 'ALLOWLIST RESOLVE', t: 'Allowlisted Resolve & Blast Radius', b: 'asc.mjs resolve refuses undeclared capabilities outside consumes; heartbeat.mjs graph computes exact downstream blast radius per provider.', hi: false }
      ],
      benefit: '<strong>Orthogonal Composition Benefit:</strong> Upgrade an underlying compute gateway or audio synthesizer once—every upstream cell benefits with zero code edits and zero context bloat.'
    },
    triangle: {
      cards: [
        { k: 'ANTI-PATTERN DETECTED', t: 'Over-Linking: C → A → B and C → B', b: 'Skill A calls B; Skill C copies A’s instructions and links both A and B—or pierces sibling directories via ../../B.', hi: false },
        { k: 'DAG & FIREWALL GATE', t: 'Blocked by heartbeat.mjs graph', b: 'Workspace topology audit blocks 5 violations automatically: cycles, transitive triangles, undeclared links, hardcoded sibling paths, and dev-registry leaks.', hi: true },
        { k: 'CLEAN DECOUPLING FIX', t: 'Refactor into Clean Chip Edges', b: 'Either consume B’s atomic contract directly or delegate solely to A—never couple to both A and A’s internal dependency B.', hi: false }
      ],
      benefit: '<strong>Topology Gate Benefit:</strong> Even at 30+ collaborating cells, your workspace remains a clean, cycle-free, triangle-free DAG.'
    },
    bundle: {
      cards: [
        { k: 'DEV WORKSPACE', t: 'Dev Mode: Production Registry Lookup', b: 'During local authoring, asc.mjs resolve locates providers via the nearest production registry.json (never reading registry-dev.json).', hi: false },
        { k: 'STANDALONE BUNDLE', t: 'Bundle Mode: Automatic ASC_SUITE_MAP', b: 'When asc-bot-forge vendors multiple collaborating cells into a desktop or Web bot, it injects ASC_SUITE_MAP automatically.', hi: true },
        { k: 'BARE CLIENT PC', t: 'Client PC: Zero Git or Workspace Needed', b: 'With zero source edits, every cross-cell contract resolves offline inside a standalone Windows installer on a bare user machine.', hi: false }
      ],
      benefit: '<strong>Zero-Prereq Shipping Benefit:</strong> Author with strict multi-cell ASC 2.0 contracts locally, then ship a single click-to-run client app with zero user prerequisites.'
    }
  }
};

const PROMPTS = {
  zh: {
    quickstart: {
      hint: 'TARGET // main (v2.2.1) · SPEC.md + AGENTS.md + WINDOWS.md',
      body: `请为我部署并体验「生生 · Eve of RSI」（协议系列：ASC 2.0，当前发行版：v2.2.1）自生长技能细胞环境。

【参考来源（与 v2.2.1 Tag 及 package.json 严格一致）】
- 仓库主页：${REPO}
- 当前发行版：${REPO}/releases/tag/v2.2.1
- 正式规范：${REPO}/blob/main/SPEC.md
- 代理约定：${REPO}/blob/main/AGENTS.md
- Windows 指引：${REPO}/blob/main/docs/WINDOWS.md

【执行步骤】
1. 核对本机具备 Node.js 24+、Git 与有效 Git 提交身份；克隆仓库并核对 package.json 为 2.2.1（或最新主干），执行 npm run verify。
2. 将 ASC_HARNESS 与 ASC_MODEL 设为本次实际 Harness 全称与完整模型名。
3. 明确区分「一次性体验」与「正式长期部署」：
   - 一次性体验：在临时沙箱派生 skills-creat 与 hub，封装 text-report，仅绑定临时宿主目录（不要写入正式 ~/.agents/skills），给我看生成的极简薄入口 SKILL.md（正文 1 行，含元信息共 7 行）并完成首轮心跳体检。
   - 长期正式部署：严禁放在临时目录、对话日期目录（如 Documents/Codex/YYYY-MM-DD/）或 outputs/ 下！先确认固定永久路径（Windows 推荐 D:\\ASC 或 %USERPROFILE%\\ASC，macOS/Linux 推荐 ~/ASC）再部署。
4. 运行示例任务到 normalize 检查点后暂停，另起进程 status → resume 完成交付，确认业务目录保持干净。`
    },
    showcase: {
      hint: 'TARGET // workspace-showcase · 17 v2.2.1 Cells + Contract DAG + Shell Hook',
      body: `请为我克隆并冷启动「生生 · Eve of RSI」（ASC 2.0 协议 · v2.2.1 发行版）的 17 细胞生产参考工作区（workspace-showcase）。

【参考路径】
- 分支说明：${REPO}/blob/workspace-showcase/README.md
- 壳层生命周期 Hook：${REPO}/blob/workspace-showcase/hooks/asc-hook.mjs
- 拓扑与契约门禁：${REPO}/blob/workspace-showcase/topology.mjs
- 一键冷启动：${REPO}/blob/workspace-showcase/maintenance/bootstrap-showcase.mjs

【执行步骤】
1. 严禁克隆在临时目录、对话日期目录（如 Documents/Codex/YYYY-MM-DD/）或 outputs/ 下！先确认固定永久根目录（Windows 推荐 D:\\ASC 或 %USERPROFILE%\\ASC，macOS/Linux 推荐 ~/ASC），再执行：
   git clone -b workspace-showcase --single-branch ${REPO}.git <固定永久路径>
2. 进入该永久目录运行 node maintenance/bootstrap-showcase.mjs（默认初始化全部 17 颗细胞并体检 13 颗跨平台零 Conda 细胞；具备 Conda/MATLAB 工具链可追加 --all），随后运行 node heartbeat.mjs graph 核验全图无环/无传递三角/契约一致。
3. 按我的宿主（Antigravity / Codex / Claude Code）挂载 hooks/asc-hook.mjs，并运行 node maintenance/verify-rule-recovery.mjs "<实际 Harness>" "<实际模型全称>" 体验锁冲突自愈与单条规则撤回。`
    },
    author: {
      hint: 'TARGET // v2.2.1 · creator/AUTHORING.md + examples/',
      body: `请按「生生 · Eve of RSI」（ASC 2.0 协议 · v2.2.1 发行版）规范，把我当前项目的复杂工作流封装成一颗跨 Harness 零偏移、极简薄入口、带版本化契约声明的自生长细胞。

【参考路径】
- 领域包编写契约：${REPO}/blob/main/creator/AUTHORING.md
- 零依赖样例：${REPO}/tree/main/examples/text-report
- Python 锁环境样例：${REPO}/tree/main/examples/python-lines

【要求】
1. 规划 domain/ 显式清单，将运行环境与临时工作区隔离在细胞 .local/，业务输入与成品留在用户项目。
2. 编写 verify 与 test 门禁并阻断未声明的 .env 凭据，使用 skills-creat 封装到固定永久工作区并验证跨进程 resume。`
    },
    topology: {
      hint: 'TARGET // v2.2.1 Contract DAG · cell/lib/topology.mjs + cell/lib/resolve.mjs',
      body: `请按「生生 · Eve of RSI」（ASC 2.0 协议 · v2.2.1 发行版）契约与反过度链接规范，审计并解耦我工作区内的多技能依赖拓扑。

【参考路径】
- 契约与拓扑正式规范：${REPO}/blob/main/SPEC.md
- 拓扑门禁与爆炸半径引擎：${REPO}/blob/main/cell/lib/topology.mjs
- 白名单能力寻址器：${REPO}/blob/main/cell/lib/resolve.mjs
- 领域契约声明约定：${REPO}/blob/main/creator/AUTHORING.md

【要求】
1. 全面扫描各套件是否存在硬编码兄弟路径、越界相对路径、重复复制底层网关代码或未声明的隐式引用。
2. 将共用基座抽离为显式 exports（确保 asc.mjs contract 卡片 < 500 字节），高阶细胞仅保留纯领域增量并通过 consumes 白名单 + asc.mjs resolve（支持 ASC_SUITE_MAP 零前置分发）调用。
3. 执行 node heartbeat.mjs graph 与 node heartbeat.mjs run，确保零环路、零传递三角（C→A→B 且 C→B）、零开发态泄露，并输出 Mermaid 契约拓扑图与爆炸半径。`
    }
  },
  en: {
    quickstart: {
      hint: 'TARGET // main (v2.2.1) · SPEC.en.md + AGENTS.md + WINDOWS.en.md',
      body: `Please set up and walk me through "ShengSheng · Eve of RSI" (Protocol: ASC 2.0, Release: v2.2.1).

[Reference Paths (aligned with v2.2.1 tag & package.json)]
- Repository: ${REPO}/blob/main/README.en.md
- Release Tag: ${REPO}/releases/tag/v2.2.1
- Formal Spec: ${REPO}/blob/main/SPEC.en.md
- Agent Conventions: ${REPO}/blob/main/AGENTS.md
- Windows Quickstart: ${REPO}/blob/main/docs/WINDOWS.en.md

[Steps]
1. Verify Node.js 24+, Git, and Git identity; clone, confirm package.json is 2.2.1 (or latest main), and pass npm run verify.
2. Set ASC_HARNESS and ASC_MODEL to your actual full harness and model names.
3. Keep disposable sandboxes strictly separate from permanent workspaces:
   - Sandbox trial: derive skills-creat and hub in a temp folder, pack text-report, bind ONLY a trial host folder (never real ~/.agents/skills), show me the ultra-thin SKILL.md (1 instruction line, 7 lines total), and run heartbeat.
   - Permanent deployment: NEVER place a long-lived workspace in temp, a chat date folder (e.g. Documents/Codex/YYYY-MM-DD/), or outputs/! Confirm a permanent root first (Windows: D:\\ASC or %USERPROFILE%\\ASC; macOS/Linux: ~/ASC).
4. Pause a sample task at normalize, resume from a separate process, and confirm the user project stays clean.`
    },
    showcase: {
      hint: 'TARGET // workspace-showcase · 17 v2.2.1 Cells + Contract DAG + Shell Hook',
      body: `Clone and cold-boot the 17-cell reference production workspace (workspace-showcase, ASC 2.0 · v2.2.1) of "ShengSheng · Eve of RSI".

[Reference Paths]
- Branch Guide: ${REPO}/blob/workspace-showcase/README.en.md
- Shell-Layer Hook: ${REPO}/blob/workspace-showcase/hooks/asc-hook.mjs
- Topology & DAG Gate: ${REPO}/blob/workspace-showcase/topology.mjs
- Cold Bootstrap: ${REPO}/blob/workspace-showcase/maintenance/bootstrap-showcase.mjs

[Steps]
1. NEVER clone a permanent workspace into temp, a chat date folder (e.g. Documents/Codex/YYYY-MM-DD/), or outputs/! Confirm a fixed permanent root first (Windows: D:\\ASC or %USERPROFILE%\\ASC; macOS/Linux: ~/ASC), then run:
   git clone -b workspace-showcase --single-branch ${REPO}.git <permanent-root>
2. Execute node maintenance/bootstrap-showcase.mjs inside that permanent root, then run node heartbeat.mjs graph to verify zero cycles, zero transitive triangles, and clean contract ports across all 17 cells.
3. Wire hooks/asc-hook.mjs into my harness (Antigravity / Codex / Claude Code) and run node maintenance/verify-rule-recovery.mjs "<Your Harness>" "<Your Model>" to verify lock-crash recovery and single-rule retraction.`
    },
    author: {
      hint: 'TARGET // v2.2.1 · creator/AUTHORING.md + examples/',
      body: `Package a complex workflow from my project into a portable, thin-entry ASC 2.0 (v2.2.1) self-growing skill cell with versioned contract ports.

[Reference Paths]
- Authoring Contract: ${REPO}/blob/main/creator/AUTHORING.md
- Zero-Dep Example: ${REPO}/tree/main/examples/text-report
- Python Env Example: ${REPO}/tree/main/examples/python-lines

[Requirements]
1. Define explicit domain/ manifests keeping locked runtimes/temp jobs inside .local/ and user work files in projects.
2. Add verify/test gates excluding .env secrets, pack via skills-creat into a permanent ASC workspace, and confirm cross-process resume.`
    },
    topology: {
      hint: 'TARGET // v2.2.1 Contract DAG · cell/lib/topology.mjs + cell/lib/resolve.mjs',
      body: `Audit and decouple cross-skill dependencies in my ASC 2.0 (v2.2.1) workspace so multi-cell pipelines compose without over-linking.

[Reference Paths]
- Formal Contract & Topology Spec: ${REPO}/blob/main/SPEC.en.md
- Topology & Blast-Radius Engine: ${REPO}/blob/main/cell/lib/topology.mjs
- Allowlisted Capability Resolver: ${REPO}/blob/main/cell/lib/resolve.mjs
- Authoring Contract: ${REPO}/blob/main/creator/AUTHORING.md

[Requirements]
1. Scan all suites for hardcoded sibling paths, relative cross-suite escapes, duplicated transport stacks, or undeclared links.
2. Export reusable foundations via versioned exports (< 500B asc.mjs contract cards) and keep high-order cells to pure domain deltas resolving providers via allowlisted consumes + asc.mjs resolve (ASC_SUITE_MAP ready).
3. Run node heartbeat.mjs graph and node heartbeat.mjs run to verify zero cycles, zero transitive triangles (C→A→B & C→B), and zero dev leaks, then print the Mermaid DAG and blast radius.`
    }
  }
};

const SHOWCASE_CELLS = [
  { id: '01 · CREATOR', cat: 'meta', name: 'skills-creat', href: `${REPO}/tree/workspace-showcase/showcase-suites/skills-creat`, zh: '造细胞的母细胞，内置 check-host 跨宿主多发现根去重与 17 文件 v2.2.1（ensure/compact/contract/resolve）完整母版。', en: 'Creator cell with check-host multi-root deduplication and the full 17-file v2.2.1 (ensure/compact/contract/resolve) template.' },
  { id: '02 · EVOLUTION', cat: 'meta', name: 'no-negative-echo', href: 'https://github.com/yuxuan6426/no-negative-echo', zh: 'OKF 经验 → 规则门禁启用 → 锁冲突自愈 → 单条撤回的演进标杆。', en: 'Benchmark cell for OKF → gated rule promotion → crash recovery → single-rule retract.' },
  { id: '03 · SHARING', cat: 'meta', name: 'agent-letters', href: 'https://github.com/yuxuan6426/agent-letters', zh: '联动 <a href="https://letters.yuxuan.wiki" target="_blank" rel="noreferrer">letters.yuxuan.wiki</a>，把工程排障外溢为公开期刊与案例包。', en: 'Paired with <a href="https://letters.yuxuan.wiki" target="_blank" rel="noreferrer">letters.yuxuan.wiki</a> to publish engineering postmortems & case bundles.' },
  { id: '04 · BLUEPRINT SVG', cat: 'meta', cls: 'tile-signal', name: 'blueprint-figure-svg', href: `${REPO}/tree/workspace-showcase/showcase-suites/blueprint-figure-svg`, zh: '纯矢量瑞士蓝图制图细胞（Lint + 2× 渲染验收），画出了本页全部图纸。', en: 'Pure-vector Swiss blueprint SVG cell (lint + 2× render gates)—author of this page’s figures.' },
  { id: '05 · BLUEPRINT PAGES', cat: 'meta', cls: 'tile-signal', name: 'blueprint-pages-kit', href: `${REPO}/tree/workspace-showcase/showcase-suites/blueprint-pages-kit`, zh: '零 CDN、双语、A2 视觉门禁产品页细胞，构筑并验收了你眼前的页面。', en: 'Zero-CDN bilingual A2 product-site cell—builder and verifier of this very site.' },
  { id: '06 · INTERVIEW', cat: 'meta', cls: 'tile-signal', name: 'grill-me', href: `${REPO}/tree/workspace-showcase/showcase-suites/grill-me`, zh: '跨宿主深度对齐访谈细胞：先查代码库、逐支单题追问并编译 DAG 决策简报。', en: 'Cross-harness structured interview cell: explore first, 1 question/turn, DAG brief compiler.' },
  { id: '07 · LAUNCH CONDUCTOR', cat: 'meta', cls: 'tile-flagship', name: 'oss-launch-kit', href: `${REPO}/tree/workspace-showcase/showcase-suites/oss-launch-kit`, zh: '从零到开源首发 6 阶段旗舰总控细胞：5 道脱敏/SPDX 许可/断链/永久根目录硬门禁 + 线上验活与社媒校验，松耦合接力 <code>grill-me</code> 与 <code>blueprint</code> 双细胞。', en: 'Flagship 6-stage open-source launch conductor: 5 hard preflight gates (privacy, SPDX license, links, permanent root, private review) + live smoke & social-copy CLIs.' },
  { id: '08 · PHYSICS ANIM', cat: 'sci', cls: 'tile-signal', name: 'physanim', href: `${REPO}/tree/workspace-showcase/showcase-suites/physanim`, zh: '数学与物理教学动画、动态解题与科学可视化细胞，支持 MATLAB 复核与 MP4/HTML/SVG 交付。', en: 'Math & physics educational animation and scientific visualization with MATLAB cross-checks.' },
  { id: '09 · PRL FIGURES', cat: 'sci', name: 'matlab-prl-figure-kit', href: `${REPO}/tree/workspace-showcase/showcase-suites/matlab-prl-figure-kit`, zh: 'MATLAB PRL 风格科研静态图与动图细胞，内置中英字体与矢量出版门禁。', en: 'Publication-grade PRL-style MATLAB figures & animations with font and vector gates.' },
  { id: '10 · 3D CAD', cat: 'sci', name: 'sculta', href: `${REPO}/tree/workspace-showcase/showcase-suites/sculta`, zh: '参数化三维建模装配细胞，建模后自动生成离线 Three.js 交互拆解网页预览。', en: 'Parametric 3D CAD modeling & assembly cell generating offline Three.js exploded previews.' },
  { id: '11 · CLOUD GPU', cat: 'gpu', name: 'inkstone-compute', href: 'https://github.com/yuxuan6426/inkstone-compute', zh: '书生·端砚 Intern Discovery 云盘同步、训练作业提交与开发机调度细胞。', en: 'Intern Discovery cloud disk, training job submission, and dev-instance workflow.' },
  { id: '12 · CLOUD GPU', cat: 'gpu', name: 'moark-compute', href: 'https://github.com/yuxuan6426/moark-compute', zh: '模力方舟无浏览器 GPU 容器调度、SSH 执行与 SFTP 同步细胞。', en: 'Browserless Moark GPU container scheduling, SSH execution, and SFTP sync.' },
  { id: '13 · MEDIA BREAKDOWN', cat: 'media', name: 'media-evidence', href: `${REPO}/tree/workspace-showcase/showcase-suites/media-evidence`, zh: '参考媒体与本地视频拆解细胞，交付带精确时间码与来源核验的镜头清单。', en: 'Reference media & video breakdown delivering timecoded shot sheets and sourced specs.' },
  { id: '14 · VOICE & SUBS', cat: 'media', name: 'video-voice', href: `${REPO}/tree/workspace-showcase/showcase-suites/video-voice`, zh: '旁白清单与语音时间戳合成细胞，输出 WAV、精准字幕并支持已验收缓存重放。', en: 'Narration & speech-timestamp synthesis outputting WAV, synced subtitles & cache replay.' },
  { id: '15 · VIDEO ASSEMBLY', cat: 'media', name: 'video-assembly', href: `${REPO}/tree/workspace-showcase/showcase-suites/video-assembly`, zh: '画面、旁白、配乐与字幕成片装配细胞，交付成片、时间线与解耦草稿计划。', en: 'Multitrack footage, voiceover, BGM & subtitle assembly with decoupled draft plans.' },
  { id: '16 · DOC TYPESET', cat: 'media', cls: 'tile-signal', name: 'gemini-doc-typeset', href: `${REPO}/tree/workspace-showcase/showcase-suites/gemini-doc-typeset`, zh: '独立多文体 Gemini 一份两式（.docx + .pdf）排版封装原子细胞（讲义/论文/项目方案/通用），导出 asc.doc.gemini-typeset-pack@1。', en: 'Standalone multi-preset Gemini dual-format (.docx + .pdf) typesetting cell (handout/paper/spec/general), exporting asc.doc.gemini-typeset-pack@1.' },
  { id: '17 · EXAM PUBLISHING', cat: 'media', cls: 'tile-signal', name: 'exam-review-forge', href: `${REPO}/tree/workspace-showcase/showcase-suites/exam-review-forge`, zh: '多源课程资料复习流水线细胞，经 asc.doc.gemini-typeset-pack@1 与 gemini-doc-typeset 契约解耦。', en: 'Multi-source study materials pipeline decoupled via asc.doc.gemini-typeset-pack@1 from gemini-doc-typeset.' }
];

const urlParams = new URLSearchParams(window.location.search);
let lang = urlParams.get('lang') === 'en' ? 'en' : 'zh';
let theme = urlParams.get('theme') === 'dark' ? 'dark' : 'light';
let dayIdx = 0;
const validPanels = ['portable', 'isolation', 'contracts', 'growth', 'healing'];
let activePanel = validPanels.includes(urlParams.get('panel')) ? urlParams.get('panel') : 'portable';
let activeHarness = 'Antigravity';
let loadMode = 'idle';
let growIdx = 0;
let topoMode = 'clean';
let faultKey = 'host';
let promptKey = 'quickstart';
let cellCat = 'all';

function renderCells() {
  document.querySelectorAll('.cfilter-btn').forEach(b => b.classList.toggle('active', b.dataset.cat === cellCat));
  const list = cellCat === 'all' ? SHOWCASE_CELLS : SHOWCASE_CELLS.filter(c => c.cat === cellCat);
  document.getElementById('cellsGrid').innerHTML = list.map(c => `
    <div class="cell-tile ${c.cls || ''}">
      <div class="cell-id">CELL ${c.id}</div>
      <h4><a href="${c.href}" target="_blank" rel="noreferrer">${c.name} ↗</a></h4>
      <p>${c[lang]}</p>
    </div>
  `).join('');
}

function updateBlueprint() {
  document.getElementById('archBlueprintImg').src = `assets/architecture-${lang}-${theme}.svg`;
}

function renderTimeline() {
  const item = TIMELINE[lang][dayIdx];
  document.querySelectorAll('.day-btn').forEach((b, i) => b.classList.toggle('active', i === dayIdx));
  document.getElementById('diffOldTitle').textContent = item.oldTitle;
  document.getElementById('diffNewTitle').textContent = item.newTitle;
  document.getElementById('diffOldList').innerHTML = item.oldItems.map(t => `<li>${t}</li>`).join('');
  document.getElementById('diffNewList').innerHTML = item.newItems.map(t => `<li>${t}</li>`).join('');
}

function renderPortable() {
  document.querySelectorAll('.sim-pill').forEach(b => b.classList.toggle('active', b.dataset.harness === activeHarness));
  document.querySelectorAll('.mode-pill').forEach(b => b.classList.toggle('active', b.dataset.load === loadMode));
  const isZh = lang === 'zh';
  const cards = loadMode === 'idle'
    ? [
        { k: 'LOADED NOW', t: isZh ? `${activeHarness} 常驻扫描` : `${activeHarness} Always-On Scan`, b: isZh ? '仅加载 3 行 SKILL.md（名称 + 一句话触发条件 + 细胞路径指针），约 180 字节。' : 'Loads only the 3-line SKILL.md stub (name + trigger + pointer), ~180 bytes.', hi: true },
        { k: 'SLEEPING (0 TOKENS)', t: 'GUIDE.md & ASC-RUN.md', b: isZh ? '详细用法、运行契约与验收规则留在细胞仓库，未命中任务时完全不进上下文。' : 'Detailed workflows and contracts stay on disk—zero tokens burned when unused.', hi: false },
        { k: 'SLEEPING (0 TOKENS)', t: isZh ? 'OKF 经验与工具链' : 'OKF & Locked Tooling', b: isZh ? '全部经验主题、依赖环境与 CLI 静默休眠，装 40 颗细胞依然轻如鸿毛。' : 'All OKF notes, runtimes, and scripts stay dormant—dozens of cells stay feather-light.', hi: false }
      ]
    : [
        { k: 'STEP 1 · DISCOVER', t: isZh ? `${activeHarness} 命中 3 行入口` : `${activeHarness} Matches 3-Line Entry`, b: isZh ? '按唯一路径找到独立细胞目录，绝不与旧版或同名目录混淆。' : 'Resolves the exact standalone cell path with multi-root collision checks.', hi: false },
        { k: 'STEP 2 · ON-DEMAND READ', t: 'GUIDE → ASC-RUN → 相关 OKF', b: isZh ? '只读取当前任务需要的领域说明与相关 OKF 经验主题，精准不噪杂。' : 'Reads only the relevant domain guide and matching OKF topics for this run.', hi: false },
        { k: 'STEP 3 · SAME PROTOCOL', t: isZh ? '统一 CLI 确定性执行' : 'Same Deterministic CLI Execution', b: isZh ? `无论此刻是 ${activeHarness} 还是昨晚的 Codex，执行的是完全同一套 plan / run / verify 协议——彻底告别跨宿主理解偏移。` : `Whether run by ${activeHarness} today or Codex last night, it runs the exact same plan / run / verify contract—zero drift.`, hi: true }
      ];
  document.getElementById('portableView').innerHTML = cards.map(c =>
    `<div class="ladder-card ${c.hi ? 'ladder-hi' : ''}"><div class="ladder-k">${c.k}</div><h4>${c.t}</h4><p>${c.b}</p></div>`
  ).join('');
  document.getElementById('portableBenefit').innerHTML = isZh
    ? (loadMode === 'idle'
        ? `<strong>当前收益（空闲态）：</strong>在 <code>${activeHarness}</code> 里哪怕同时装 40 个复杂技能，也只常驻 ~7 KB 极简索引，不吃上下文、不降智。`
        : `<strong>当前收益（调用态）：</strong><code>${activeHarness}</code> 不靠临场猜测提示词意图，而是按 ASC 2.0 统一协议执行确定性步骤与验收，复杂链路零偏移。`)
    : (loadMode === 'idle'
        ? `<strong>Idle Benefit:</strong> Even with 40 complex cells installed in <code>${activeHarness}</code>, always-on context stays tiny (~7 KB total).`
        : `<strong>Active Benefit:</strong> <code>${activeHarness}</code> follows the exact same deterministic steps and acceptance gates as Codex—zero semantic drift.`);
}

function renderTopo() {
  document.querySelectorAll('.topo-pill').forEach(b => b.classList.toggle('active', b.dataset.topo === topoMode));
  const t = TOPO_MODES[lang][topoMode];
  document.getElementById('topoView').innerHTML = t.cards.map(c =>
    `<div class="ladder-card ${c.hi ? 'ladder-hi' : ''}"><div class="ladder-k">${c.k}</div><h4>${c.t}</h4><p>${c.b}</p></div>`
  ).join('');
  document.getElementById('topoBenefit').innerHTML = t.benefit;
}

function renderGrowth() {
  document.querySelectorAll('.grow-pill').forEach((b, i) => b.classList.toggle('active', i === growIdx));
  const g = GROWTH_STEPS[lang][growIdx];
  const isZh = lang === 'zh';
  document.getElementById('growthView').innerHTML = `
    <div class="growth-tag">${g.tag}</div>
    <h4>${g.title}</h4>
    <p class="growth-what">${g.what}</p>
    <div class="growth-why"><strong>${isZh ? '你得到的好处：' : 'What you gain:'}</strong> ${g.why.replace(/^好处：|^Benefit:\s*/, '')}</div>
  `;
}

function renderFault() {
  document.querySelectorAll('.fault-btn').forEach(b => b.classList.toggle('active', b.dataset.fault === faultKey));
  const f = FAULTS[lang][faultKey];
  const isZh = lang === 'zh';
  document.getElementById('faultView').innerHTML = `
    <div class="fault-grid">
      <div class="fault-card fault-red"><span class="f-k">${isZh ? '01 · 突发意外' : '01 · FAULT'}</span><p>${f.incident}</p></div>
      <div class="fault-card fault-mid"><span class="f-k">${isZh ? '02 · 自动兜底' : '02 · SELF-HEAL'}</span><p>${f.action}</p></div>
      <div class="fault-card fault-ok"><span class="f-k">${isZh ? '03 · 最终状态' : '03 · RESULT'}</span><p>${f.outcome}</p></div>
    </div>
  `;
}

function renderPrompt() {
  document.querySelectorAll('.ptab').forEach(b => b.classList.toggle('active', b.dataset.prompt === promptKey));
  const p = PROMPTS[lang][promptKey];
  document.getElementById('promptPathHint').textContent = p.hint;
  document.getElementById('promptText').textContent = p.body;
}

function applyLang() {
  document.documentElement.lang = lang === 'zh' ? 'zh-CN' : 'en';
  const d = I18N[lang];
  document.querySelectorAll('[data-i18n]').forEach(el => {
    if (d[el.dataset.i18n]) el.innerHTML = d[el.dataset.i18n];
  });
  const specLink = document.querySelector('[data-i18n="linkSpec"]');
  if (specLink) specLink.href = `${REPO}/blob/main/${lang === 'en' ? 'SPEC.en.md' : 'SPEC.md'}`;
  document.querySelectorAll('[data-i18n="linkShowcase"], [data-i18n="cellsLink"]').forEach(el => {
    el.href = lang === 'en' ? `${REPO}/blob/workspace-showcase/README.en.md` : `${REPO}/tree/workspace-showcase`;
  });
  document.getElementById('langToggle').textContent = lang === 'zh' ? 'EN' : '中文';
  updateBlueprint();
  renderTimeline();
  renderPortable();
  renderTopo();
  renderGrowth();
  renderFault();
  renderCells();
  renderPrompt();
}

function applyTheme(next) {
  theme = next;
  document.documentElement.setAttribute('data-theme', theme);
  document.getElementById('themeToggle').textContent = theme === 'light' ? 'DARK' : 'LIGHT';
  updateBlueprint();
}

async function copyText(text, btn) {
  try { await navigator.clipboard.writeText(text); } catch {
    const ta = document.createElement('textarea');
    ta.value = text; document.body.appendChild(ta); ta.select(); document.execCommand('copy'); ta.remove();
  }
  const orig = btn.textContent;
  btn.textContent = I18N[lang].btnCopied;
  setTimeout(() => { btn.textContent = orig; }, 1600);
}

document.getElementById('langToggle').addEventListener('click', () => { lang = lang === 'zh' ? 'en' : 'zh'; applyLang(); });
document.getElementById('themeToggle').addEventListener('click', () => applyTheme(theme === 'light' ? 'dark' : 'light'));
document.querySelectorAll('.day-btn').forEach(b => b.addEventListener('click', () => { dayIdx = Number(b.dataset.day); renderTimeline(); }));
document.querySelectorAll('.anat-tab').forEach(b => b.addEventListener('click', () => {
  activePanel = b.dataset.panel;
  document.querySelectorAll('.anat-tab').forEach(x => x.classList.toggle('active', x.dataset.panel === activePanel));
  document.querySelectorAll('.anat-panel').forEach(p => p.classList.toggle('active', p.id === 'panel-' + activePanel));
}));
document.querySelectorAll('.sim-pill').forEach(b => b.addEventListener('click', () => { activeHarness = b.dataset.harness; renderPortable(); }));
document.querySelectorAll('.mode-pill').forEach(b => b.addEventListener('click', () => { loadMode = b.dataset.load; renderPortable(); }));
document.querySelectorAll('.grow-pill').forEach(b => b.addEventListener('click', () => { growIdx = Number(b.dataset.grow); renderGrowth(); }));
document.querySelectorAll('.topo-pill').forEach(b => b.addEventListener('click', () => { topoMode = b.dataset.topo; renderTopo(); }));
document.querySelectorAll('.fault-btn').forEach(b => b.addEventListener('click', () => { faultKey = b.dataset.fault; renderFault(); }));
document.querySelectorAll('.ptab').forEach(b => b.addEventListener('click', () => { promptKey = b.dataset.prompt; renderPrompt(); }));
document.querySelectorAll('.cfilter-btn').forEach(b => b.addEventListener('click', () => { cellCat = b.dataset.cat; renderCells(); }));
document.getElementById('copyPromptBtn').addEventListener('click', e => copyText(PROMPTS[lang][promptKey].body, e.currentTarget));
document.getElementById('heroCopyBtn').addEventListener('click', e => copyText(PROMPTS[lang].quickstart.body, e.currentTarget));

applyTheme(theme);
applyLang();
if (activePanel !== 'portable') {
  document.querySelectorAll('.anat-tab').forEach(x => x.classList.toggle('active', x.dataset.panel === activePanel));
  document.querySelectorAll('.anat-panel').forEach(p => p.classList.toggle('active', p.id === 'panel-' + activePanel));
}
