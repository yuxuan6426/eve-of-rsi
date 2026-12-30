# agent-letters

读取 [业务用法](original/SKILL.md)，由用户项目记录输入和交付。在项目中通过稳定入口调用原有工具。先运行套件根下的 node asc.mjs pulse。

    node <suite>/domain/unit.mjs letter --help

发稿和同步独立站前，先读[发布范围规则](original/references/workflow.md)。仅发 GitHub 的文章必须持久登记，后续同步不自动解禁。

工具保留原有参数、标准输出和退出状态。旧任务使用原项目及材料位置续跑。生产服务、授权、实际资料及外部工具的规定详见业务用法。

宿主发现范围内已有其他来源使用同名入口时，可在 bind 加 --entry-name <唯一名称>。将包含宿主技能目录在内的发现根绝对路径写入 JSON 数组，用 --discovery-roots 指定。套件记录该名称与发现范围，后续 pulse 和 audit 会复核入口。
