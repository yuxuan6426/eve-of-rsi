---
{"type":"pitfall","title":"Windows 执行与 JSON 事件流解析"}
---

# Windows 执行与 JSON 事件流解析

## 1. 子进程继承 stdin 导致无响应挂起

在 Windows 非交互子进程中执行 `opencode run` 时，如果继承父进程的 `stdin`，OpenCode 可能等待 EOF 或 TTY 输入而长期挂起。统一使用 `stdio: ['ignore', 'pipe', 'pipe']` 与 `windowsHide: true` 可稳定退出。

## 2. 避免经由 `cmd.exe` 传递多行中文提示词

npm 全局安装的 `opencode.CMD` 若通过 `shell: true` 调用，Windows `cmd.exe` 会破坏多行换行符、`"`、`%`、`&`、`|`、`>` 等字符。运行器优先解析 `opencode.CMD` 背后的真实可执行程序（或通过 `node.exe` 直接执行其 JS 入口）并以 `shell: false` 传参；同时支持将长提示词写入临时文件并经 `--file` 附带或直接作为 `argv` 安全传递。

## 3. `--format json` 异常识别口径

逐行解析 OpenCode 输出的 JSON 事件流，提取 `sessionID` / `sessionId`、文本输出片段、Token 计数与错误事件。以下任一情形均标记为异常（`status: "failed"`），以便 `resume` 精准重试而不跳过损坏项：
- 子进程非零退出码或超时被终止；
- 事件流中出现 `type === "error"` 或错误载荷；
- 输出内容为空且未产生有效文本交付。
