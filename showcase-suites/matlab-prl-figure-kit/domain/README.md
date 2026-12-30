# MATLAB PRL 出版级科研成图套件 · MATLAB PRL Scientific Figure Kit

**将 MATLAB 科研静态图与动图统一构建为 PRL 极简蓝红黑系白底出版级成图：纯黑四边封闭内刻度框、中文宋体配西文数字 Times New Roman（英文纯 Times New Roman）、白底黑框引出线零重叠布局，以及 2× 24 位无损 WebP 动图与 300 DPI PNG / 纯矢量 SVG 导出。**  
ASC v1.1 独立轻耦合套件 · 纯转发轻链接 `SKILL.md` · 脉搏自愈与全自动做梦（`pulse`） · 可执行防回潮门禁（`audit`） · SHA-256 任务回执（`receipt.json`）。

## AI-native 一键安装提示词

```text
请为我安装并配置「MATLAB PRL 出版级科研成图套件」技能套件（matlab-prl-figure-kit · ASC v1.1）。

【来源与独立工作区】克隆 https://github.com/yuxuan6426/matlab-prl-figure-kit （Apache-2.0），或解压源码工作区 ZIP 建立独立工作区目录。

【运行条款与默认授权】
1. 纯轻链接装载：向 Antigravity（~/.agents/skills/）、Codex（~/.codex/skills/）与 Claude Code（~/.claude/skills/）仅写入 <=14 行纯转发 SKILL.md（零副本残留），直接指向工作区根级 AGENTS.md 与 references/zh-CN/index.md。
2. 脉搏自愈与全自动做梦：授权主工作区心跳或套件 npm run pulse 自动修复轻链接、清理缓存、执行 audit 门禁，并将 private/growth-inbox.json 去重、结构化后带 previousSnapshot 快照自动合并入 private/store.json；我可随时运行 npm run growth -- revert --id <ID> 无损回滚。
3. 隔离运行环境：基于 Node.js 22.13+ 原生标准库（0 第三方依赖），缓存指向 .cache/。

【安装步骤】
1. 阅读 AGENTS.md、README.md 及 references/zh-CN/index.md。
2. 确保全局已安装 no-negative-echo（https://github.com/yuxuan6426/no-negative-echo），执行 npm run link-harnesses 绑定指针并装载多宿主纯轻链接。
3. 运行 scripts/setup-env.ps1 或 scripts/setup-env.sh，确认 npm run audit && npm run acceptance && npm run build 全部通过。
4. 运行 npm run pulse 完成首轮脉搏自检（如已部署主心跳目录，可将其注册入 hub-registry.json）。
```

## 核心命令

- `npm run link-harnesses`：向 Antigravity（`~/.agents/skills/`）、Codex（`~/.codex/skills/`）、Claude Code（`~/.claude/skills/`）装载单文件纯转发 `SKILL.md`。
- `npm run audit:matlab -- <script.m>`：静态门禁校验 MATLAB 脚本是否违反 PRL 字体、渲染器、箭头或动图规范。
- MATLAB 直接调用：`addpath('D:/matlab-prl-figure-kit/matlab'); kit = prl_fig_kit();`（可运行 `prl_demo('', true)` 验证本机双语静态图与 2× 无损 WebP 动图闭环）。
- `npm run pulse`：执行轻链接自愈、缓存清理、`audit` 体检与收件箱全自动做梦合入（附快照回滚保护）。
- `npm run growth -- <init|link-workspace|add|list|merge|revert|reject>`：跨会话资产账本管理。
- `npm run audit && npm run acceptance && npm run build && npm run package:release`：全量校验与双 ZIP 归档。

## 维护与许可

- 作者：**yuxuan6426** ｜ 架构母版：[Skill Cell Kit](https://github.com/yuxuan6426/skill-cell-kit)（ASC v1.1）
- 许可：**Apache License 2.0**（见 [LICENSE](LICENSE) 与 [NOTICE](NOTICE)）
