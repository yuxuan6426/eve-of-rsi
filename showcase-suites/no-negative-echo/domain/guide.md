# No Negative Echo · ASC 迁移样例

日常写作和工程协作先读 [原版主说明](original/SKILL.md)，按场景选读原有中英文模块。说明型用法由宿主直接读取。需要精确核对时使用随包的 [Python 检查器](original/scripts/check_surface.py)，要求 Python 3.10+ 和标准库。

## 从项目调用

将非敏感示例保存为 input.json。每个相对文件名使用正斜杠。

~~~json
{"terms":["draft"],"files":[{"name":"交付/摘要.md","text":"本次核验已完成。"}]}
~~~

按 [套件入口](../GUIDE.md) 运行 plan、run 和 resume。检查报告保留原检查器的字段。任务 delivered 表示报告已交回项目。报告中 PASS 表示通过，FAIL 表示有命中，REVIEW 表示存在需检查的字符。输入错误由 CLI 报告原因码。语义复核按原版说明进行。

直接检查原文件时，原 CLI 仍可读取 UTF-8、UTF-16 和多文件路径，保留原始退出码。示例命令在套件根运行。

    python -I -B domain/original/scripts/check_surface.py --terms-file terms.txt --root deliverables deliverables/report.md

[目录范围经验](okf/paths.md) 给出将目录名纳入检查的候选规则。
