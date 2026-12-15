---
{"type":"method","title":"AI-Native 提示词与冷启动脚本必须强制永久工作区路径"}
---

# AI-Native 提示词与冷启动脚本必须强制永久工作区路径

当外部用户把 README 里的 AI-Native Prompt 贴进 Codex Desktop 等按日期新建会话目录的宿主时，如果 Prompt 只写了相对路径（例如 `git clone ... my-workspace`），Agent 会把本应长期服役的工作区建在 `Documents/Codex/YYYY-MM-DD/.../outputs/` 这样的临时角落里，导致后续宿主绑定全部指向临时目录、迁移成本极高。

解决方法：
1. 在所有涉及长期部署的 AI-Native Prompt 中明确区分「一次性沙箱」与「固定永久目录」（Windows 推荐 `D:\ASC` 或 `%USERPROFILE%\ASC`，macOS/Linux 推荐 `~/ASC`），明令禁止落在 `temp`、`outputs/` 或日期会话目录。
2. 在冷启动脚本代码层加入路径守卫，检测到临时/日期/`outputs` 目录时默认报错拦截并提示推荐路径，仅显式传 `--allow-ephemeral` 才放行一次性沙箱试跑。
