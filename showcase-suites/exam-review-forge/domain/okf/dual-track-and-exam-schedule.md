---
{"type":"concept","title":"数理推导与教法课标双赛道适配及 127 页标杆讲义结构","description":"面向量子力学、电磁学、光学（stem-physics）与中学物理课程标准与教学设计（pedagogy-essay）的双赛道策略与定稿回收流程。"}
---

# 双赛道适配与终稿标杆参考

## 1. 后续连考课程双赛道路由
- **`stem-physics`（量子力学 / 电磁学 / 光学）**：
  - 重点检查符号规范：量子力学保留狄拉克右矢/左矢 $|\psi\rangle, \langle\phi|$ 与算符 $\hat{H}, \hat{L}_z$；电磁学与光学矢量统一使用 `\vec{E}, \vec{B}, \vec{k}`（严禁 `\mathbf`）；
  - 全部物理电路图、光路图、干涉衍射图、势阱能级图 100% 走 `gemini-nano-banana-3` 纯黑白线稿重绘与双图质检。
- **`pedagogy-essay`（中学物理课程标准与教学设计）**：
  - 重点抽取新课标原文（物理观念、科学思维、科学探究、科学态度与责任四维核心素养）、课程内容分级要求、典型课题教学设计模板（教材与学情分析 → 核心素养目标 → 重难点 → 情境任务链教学过程 → 板书与评价）与真题案例分析评分要点；
  - 若资料不含物理示意图，自动跳过 Stage 4 图像重绘，把高推理额度集中在课标条款核准与教学设计模板完备性上。

## 2. 理论力学 127 页标杆成品结构与回收闭环
实测将 `gemini-task-pack/`（4.69 MB，8 份平实文档 + `compact-bank.json` + 48 张纯黑白 Banana PNG）直接拖入 Gemini 任务模式，可一次性稳定产出 **127 页 A4 排版讲义 PDF + 可编辑 DOCX + Markdown 备份 ZIP**。定稿后执行瘦身回收：移入 `<course>/final/`、覆盖 `<course>/md/final-guide.md` 与 `README.md`、保留审计日志至 `bank/audit-archive/` 并清理 `tasks/` 与中间缓存。
