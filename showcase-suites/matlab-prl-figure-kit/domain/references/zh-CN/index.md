# MATLAB PRL 出版级科研成图套件 · 中文规范总索引（ASC v1.1）

本目录是 `matlab-prl-figure-kit` 唯一的中文业务规范真身。各宿主（Antigravity / Codex / Claude Code）中的全局 `SKILL.md` 均为纯轻链接转发桩。

同步启用 `no-negative-echo`，按任务场景阅读对应分册：

| 任务场景 | 必读分册 | 配套工具 / 脚本 |
| --- | --- | --- |
| 色彩、字体、坐标框与零重叠硬契约 | [PRL 视觉规范与防回潮门禁](positioning.md) | `node scripts/audit-matlab-prl.mjs <file.m>` |
| 新建或重构 MATLAB 科研图/动图与前端接入 | [端到端制图与验收流程](workflow.md) | `matlab/prl_fig_kit.m` · `python/pack_animation.py` |
| 2D 曲线、相图、棒糖图、3D 轨迹与矢量几何代码配方 | [MATLAB 模板与避坑速查](templates.md) | `matlab/prl_demo.m` |
| 跨会话沉淀新图型/配色/避坑经验 | [跨会话资产自增长契约](growth.md) | `npm run growth -- add\|list\|merge\|revert` |
| 轻链接自愈、做梦合并与体检 | [套件脉搏与做梦契约](pulse.md) | `npm run pulse` |
