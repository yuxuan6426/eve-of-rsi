# MATLAB PRL 出版级科研成图套件 · 项目接续（ASC v1.1）

本套件由 **Skill Cell Kit** 派生，内联 9 个零外部依赖微内核模块（`src/kernel/`），采用根级 `references/` + 纯轻链接 `SKILL.md` 路由，支持主心跳带动 `npm run pulse` 全自动做梦合入与快照回滚。

- **寻址优先级**：`--workspace` → `MATLAB_PRL_FIGURE_KIT_WORKSPACE` → `~/.matlab-prl-figure-kit-workspace` → 当前工作区根目录。
- **核心闭环**：`npm run link-harnesses` → `npm run growth` / `npm run pulse` → `npm run audit` → `npm run export` → `npm run acceptance`。
