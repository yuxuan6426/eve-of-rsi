# 编写一个可独立验收的领域包

以封装器的 example/ 为起点。只封装受信任的本地代码，构建时会运行安装器和领域验收。路径由调用者显式传入。启动要求为 Node.js 24 或更新版、Git 以及可用的提交身份。

## 目录和入口

| 文件 | 用法 |
| --- | --- |
| skill.json | name 使用 1 至 64 个小写字母、数字和单连字符。description 说明能力及适用条件。files 列出每个额外文件的相对路径。可选声明 `exports`（对外承诺的版本化契约）与 `consumes`（显式跨套件消费白名单与降级说明）。 |
| guide.md | 写明所需输入、调用动作、输出和判断合格的方法。复杂步骤另起短篇，通过本页链接。 |
| okf/index.md | 套件经验索引。采用 JSON 形式的 YAML 前言，okf_version 取字符串 0.3。新增主题以 type 标明类型，加入索引和 files。 |
| adapter.mjs | 导出领域处理器、测试与可选安装器。相对引用随包工具，通过 import.meta.dirname 定位资源。 |

将每个需要保留的处理阶段定义为 steps 数组的一项。每项有唯一的 name 和 run(input, context)。input 是 Buffer，首步接收项目输入，后续步骤接收上一阶段的输出。返回字符串或 Uint8Array。多文件产品可用领域清单和相应的项目交付器扩展。临时文件写入 context.temp。进程可能在完成检查点前终止，需要保证重复执行该阶段安全。

verify(output, context) 验证实际成果，失败时抛出异常或显式返回 false。test({rules, runtime, root}) 运行独立用例，成功返回可读的检查名数组，失败抛出异常。验证候选时读取传入的 rules，它按事件 ID 映射到规则。对每种规则限制字段、类型和值域，并覆盖多条并用、冲突、空集及撤回。领域方法允许异步。专用 CLI 可像 skills-creat 一样使用自己的操作入口，通用任务使用 plan、run、resume。

## 依赖

纯标准库工具可直接封装。npm 第三方包由 package.json 与 package-lock.json v3 成对声明，这两项由封装器自动纳入。固定分发 URL 及 SHA-512。安装使用 npm ci，禁用安装脚本和 bin 链接。适配器用 runtime.require('包名') 取直接依赖。

其他环境将 environment.json 列入 files，导出 install({ dir, cache, recipe })。recipe 来自选定 Git 提交；dir 是新建的独立环境，cache 是临时下载区。将具体依赖来源、版本和校验值放在 recipe 中。安装器应检查下载结果，工具须支持目录重定位。用 runtime.dir 解析程序路径，在 test 中实际调用并记录版本。系统解释器由目标宿主按约定提供。

## 跨套件契约与解耦边界

领域组群套件通过标准工件协议（文件、Schema、SHA-256）平级接力；高阶实践套件仅固化本场景独有的前后处理变换与硬门禁增量，不复制外部基座网关/渲染代码，也不在 `domain/` 中硬编码本机工作区绝对路径或跨仓相对越界路径（如 `../../other/...`）。

需要导出公开能力或消费同工作区其他正式套件时，在 `skill.json` 中显式声明 `exports` 与 `consumes`（格式如 `asc.<domain>.<port>@1`），运行期通过 `node asc.mjs contract` 读取 `< 500B` 契约卡片，通过 `node asc.mjs resolve --contract <id>`（或 `lib/resolve.mjs` 的 `resolveCapability`）按白名单与生产注册表定位公开入口；当出现多个套件共用同一底层能力 `B` 时，将 `B` 保持为平级独立契约，避免 `C → A → B` 同时 `C → B` 的传递三角。

## 宿主分发

先构建并验证独立套件，再从目标项目上下文分发。Codex 用户级入口选用 ~/.agents/skills。对其他宿主，将同一上下文实际发现的目录写成绝对路径的 JSON 数组。每次绑定使用对应的清单。

~~~powershell
node <creator>/asc.mjs check-host --name <skill> --host <skill-root> --discovery-roots <roots.json>
node <suite>/asc.mjs bind --host <skill-root> --discovery-roots <roots.json>
~~~

Codex 的个人 Skill 目录及当前项目和父目录的 .agents/skills 自动纳入检查。--discovery-roots 可补充实际发现的目录，也可传给 pack 检查输出位置。bind 保存显式清单，供后续维护沿用。已有套件和外部安装器可先运行 check-host。安装完成后刷新宿主原生列表，确认名称唯一且路径符合预期。参见 [宿主发现与同名入口](okf/host-discovery.md)。

## 从经验到规则

将复现条件、适用范围、解决步骤和验收样例写入 okf/ 下的短篇，在套件独立 Git 仓库提交。用 rules 查看当前 commit。候选示例的 base 必须替换为该完整哈希，署名使用本次实际值。

~~~json
{
  "id": "skip-hash",
  "base": "<live-commit>",
  "kind": "add",
  "source": "okf/prefix.md",
  "rule": { "skipPrefix": "#" },
  "harness": "<actual harness>",
  "model": "<actual full model>"
}
~~~

从项目之外的临时文件提交候选。执行 node asc.mjs apply --file <candidate.json> 立即验证，或 queue --file <candidate.json> 交给 pulse。撤回使用新 id、当前 base、原有来源、实际署名、kind 为 remove 及 target 为原事件 id。查看 rules 中的 book.events、git log -- rules.json 和 git show refs/asc/live:rules.json。
