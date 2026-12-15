# 生生 · Eve of RSI (ASC 2.0)

本仓库维护「生生 · Eve of RSI」的 ASC 2.0 正式规范、技能细胞母版、独立封装器与可运行的自动化验收。先读 README.md 和 SPEC.md。cell/ 是受控的套件母版，creator/ 是独立封装器的领域包，hub/ 是独立心跳源。部署时从干净提交派生。

修改后运行 npm run verify 和 npm test。Agent 执行测试前将 ASC_HARNESS 和 ASC_MODEL 设置为实际全称。测试在系统临时目录创建真实 Git 仓库，依赖测试需要访问 npm 官方分发源，Python 样例需要 python 3.10+。提交保留本机 Git 作者和提交者，消息末尾分行写实际 Agent-Harness 和 Agent-Model。
