# 封装独立套件

详细接口、环境安装和规则样例见 [领域包编写手册](AUTHORING.md)。

从用户项目记录目标和新套件位置。以本仓库的 example/ 作为输入样例。源目录包含 skill.json、adapter.mjs、guide.md、okf/index.md。显式列出额外文件。使用绝对路径调用

    node <creator>/asc.mjs pack --source <source> --out <new-suite> --harness <actual> --model <actual>

核对输出的 head、套件名和领域验收。通过后按 [宿主分发](AUTHORING.md#宿主分发) 检查发现范围，执行新套件的 bind，并刷新目标宿主的原生 Skill 列表。
