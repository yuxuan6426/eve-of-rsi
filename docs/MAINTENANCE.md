# 维护与发布

## 变更归属

| 想修改的内容 | 修改位置 | 验证方式 |
| --- | --- | --- |
| 通用行为、打包文件和公共说明 | [cell 源模板](../cell/GUIDE.md) · [正式规范](../SPEC.md) · [生成清单](../cell/lib/pack.mjs) | 从母版重生成封装器和领域套件，检查两层复制 |
| 封装器的输入和领域包编写约定 | [封装器指南](../creator/guide.md) · [领域包编写](../creator/AUTHORING.md) | 用显式清单生成，核对产物和领域验收 |
| 单个领域的工具、经验和规则 | 对应领域源包或已部署独立套件 | 按领域用例复验，记录真实的输出和条件 |
| 心跳与壳层 Hook | [心跳实现](../hub/heartbeat.mjs) · [壳层 Hook](../hub/asc-hook.mjs) · [工作区说明](../hub/README.md) | 检查单套件失败隔离、薄入口静默自愈、报错唤醒反刍与非循环门禁 |
| 调用前自检与历史压缩 | [ensure 实现](../cell/lib/ensure.mjs) · [compact 实现](../cell/lib/compact.mjs) | 核对毫秒级快路径、慢路径自愈、无损归档 SHA-256 与 `refs/asc/live` 原子切换 |
| 契约组合、白名单寻址与反过度链接拓扑门禁 | [拓扑门禁](../cell/lib/topology.mjs) · [能力寻址](../cell/lib/resolve.mjs) · [心跳全图检查](../hub/heartbeat.mjs) | 核对 `< 500B` 契约卡片、硬编码/越界路径拦截、`ASC_SUITE_MAP` 零前置寻址、DAG 环路/传递三角与开发态泄露门禁 |
| 任务进度、输入与结果 | 发起任务的业务项目 | 从项目记录和固定版本重放 |
| 文档、公开兼容范围和案例 | [项目说明](PROJECT.md) · [验收记录](VERIFICATION.md) · [发布证据](COMPATIBILITY.md) | 复跑示例，对照提交、日志和测试，逐项更新证据 |

派生套件有独立的 Git 历史，其中的通用文件来自封装时的模板。更新母版后，要让现有套件采用新版本，可以在单独目录先生成和验收，再按其维护方式评审、合入并重新验证。让旧项目能继续使用任务引用的版本。若迁移途中新旧同名入口相冲突，先确认所属部署并隔离复验。

## 如何复验

1. 先读仓库说明和规范。按实际环境设置 `ASC_HARNESS` 与 `ASC_MODEL`，使用本机 Git 身份并保留 Agent 署名。执行 `npm run verify` 和 `npm test`。依赖和运行要求见 [仓库维护约定](../AGENTS.md)。
2. 用独立的试用目录生成、绑定并运行标准任务。至少核对状态、产物哈希、检查点和第二个进程的续跑。双宿主接入若变化，分别在真正宿主中打开新会话复测。见 [Windows 上手](WINDOWS.md)。
3. 若变更涉及旧任务兼容，保留原套件和项目记录。在新版本先观察 `status` 与 `resume` 的结果，再用原提交和运行环境复验同一任务。可用迁移工具核对冻结的参考产物。见 [迁移复验工具](../check-suite.mjs)。
4. 若涉及经验或规则，验收经验主题、索引、Git 来源和提交回执。规则流程还需核对失败时的生效状态、发布及撤回。见 [经验与规则用例](../test/knowledge.test.mjs)。
5. 记录测试实际使用的提交、宿主、版本、工具、样例和输出。区分自动化用例、临时宿主目录、真实会话和本机案例。发布说明引用读者可获得的材料。


## 复现经验回流

在 [Windows 快速开始](WINDOWS.md) 中完成文本交付后，可以用同一个临时套件练习经验回流。下面的主题记录了本次演示的核验办法。实际项目应先查找已有主题，再决定是否需要新增。

```powershell
$notePath = Join-Path $project 'learn-demo.json'
@{
    id = 'verify-text-delivery'
    title = '核对文本任务的交付指纹'
    problem = '跨进程接续后的结果需要与任务记录对齐。'
    method = '从 normalize 检查点接续，读回 delivered 记录并核对结果文件的 SHA-256。'
    evidence = '本次两行中文样例产出 lines=2 和 characters=2，实际文件 SHA-256 与 result.sha256 相同。'
    harness = $ascHarness
    model = $ascModel
} | ConvertTo-Json | Set-Content -LiteralPath $notePath -Encoding utf8
$learning = (& $asc learn --file $notePath) | ConvertFrom-Json
Get-Content -LiteralPath (Join-Path (Join-Path $suite 'domain') $learning.source)
git -C $suite show --stat $learning.commit
```

预期出现 `okf/verify-text-delivery.md` 和本次生成的提交。Git 提交包含主题、索引和领域清单。运行规则的发布另有 `apply` 或 `queue` 流程，候选可引用已提交的 OKF 主题。见 [规则候选示例](../creator/AUTHORING.md)。

## 发布文案素材与待决事项

- **首发范围。** 可写 Windows 上的 WorkBuddy 和 Codex 技能接入、项目检查点、OKF 和规则验收。把正式入口的文件审计、真实 WorkBuddy 试验会话和几何画板独立案例各自标清。见 [兼容范围](COMPATIBILITY.md)。
- **开源许可证。** 本项目采用 [Apache-2.0](../LICENSE) 开源协议，允许自由使用、修改与商业化，附带明确的专利授权与变更声明条款。
- **发布载体。** 正式开源版本沿用已通过 `npm run verify` 与 `npm test` 验收的提交发布 GitHub Release（当前 **`v2.2.1`**，协议系列 `ASC 2.0`，与 `package.json` 及 Git Tag 严格一致），写清依赖、最短演示、验证范围与兼容边界。
- **后续验收。** 优先补齐新版 WorkBuddy 正式入口的真实会话、不同 Windows 配置和受限终端的实测。自动准备系统工具、Miniconda 与外部专用软件仍需各自的安装来源和端到端证据。

发布说明可复用 [项目简介](PROJECT.md)、[架构图](ARCHITECTURE.md) 和 [验收摘要](COMPATIBILITY.md)。对外案例优先使用仓库可复跑样例。准备公开原始现场材料时，应确认文件归属与公开范围。
