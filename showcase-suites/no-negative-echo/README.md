# No Negative Echo · ASC 2.0 迁移样例

原版 2.1.1 提供日常写作指导和可选的精确词检查器。这个独立仓库展示怎样给现有能力增加宿主发现、任务接续、自动验收和规则撤回。母版基线为 self-growing-skills 的 72b6ff1。

## 先看迁移的四处变化

| 原有能力 | 迁移后的入口 |
| --- | --- |
| 写作规则、中英文分册 | [领域说明](domain/guide.md) 链接 [原版主文档](domain/original/SKILL.md)，宿主只装短入口 |
| 精确词检查 | [适配器](domain/adapter.mjs) 调用原 Python 脚本，传递匿名检查报告，在项目中保存检查点 |
| 原文件与来源 | [基准摘要](domain/baseline.json) 覆盖上游清单的 16 个文件和 delivery.json，保留 [MIT 许可](domain/original/LICENSE) |
| 经验与版本 | [目录检查经验](domain/okf/paths.md) 给出可验证的检查范围变更，通过套件的规则事件启用和撤回 |

## 重放

在本仓库根目录执行。需要 Node.js 24+、Git、Python 3.10+ 及 Git 提交身份。示例署名请替换为当次实际值。

~~~bash
node asc.mjs pulse
node replay.mjs --harness Codex --model gpt-6.3-astra
~~~

重放使用一次性 Git 克隆和临时宿主目录。默认与仓内原版对照，追加 --original <原安装目录> 可与实际安装版本核对。追加 --receipt <项目路径> 可保存 JSON 结果。每组通过独立进程执行 plan、run 和 resume，并核对完整 JSON 以及交付指纹。

| 用例 | 原版与迁移版的预期结果 |
| --- | --- |
| 普通正文 | PASS |
| 全角命中、文件名命中 | FAIL |
| 零宽字符 | REVIEW |
| 目录名命中 | 默认 PASS → 启用 includeFolders 后 FAIL → 撤回后 PASS |

## 复制迁移方法

1. 以当前实际加载来源为准，核对镜像及交付清单。保留许可、原有运行入口和原始内容，在领域清单中逐项列出。
2. 只编写 [领域适配器](domain/adapter.mjs)、[领域清单](domain/skill.json)、说明、经验与校验材料。标准运行、发布和修复逻辑来自封装器。
3. 将 domain/ 作为独立 skills-creat 的 pack --source 输入，指定一个新的 --out 目录与真实署名。生成的套件含日常适配和领域自测。本仓库根部的 replay.mjs 是现场迁移对照工具。
4. 在临时宿主目录验证入口发现、删除后修复、原始调用与任务接续，再按主工作区迁移计划安排正式切换。当前样例使用隔离入口。

原指导能力由宿主按 [原文](domain/original/SKILL.md) 读取。自动化对照覆盖文本检查器、封装和恢复行为。实际模型的写作效果需另用具体任务评审。
