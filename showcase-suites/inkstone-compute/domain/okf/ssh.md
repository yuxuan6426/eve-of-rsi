---
{"type":"method","title":"开发机边界"}
---
官方 v1.3.0 提供 discovery-ctl ssh <notebook-id> 和 ssh config <notebook-id>。用与 ink.py 一致的 --config-dir 指向当前用户 LocalAppData/inkstone-compute。需要已运行开发机、平台认可的编号与 SSH 私钥。勿将 nb- 前缀标识擅自换算成整数。首次先查 ssh --help，未验证连接前不改本地 SSH 配置。此版本未列出开发机创建、启动、停止命令。训练任务使用独立接口，不能据此宣称开发机已启动。参考 https://discovery.intern-ai.org.cn/docs/workbench/machine
