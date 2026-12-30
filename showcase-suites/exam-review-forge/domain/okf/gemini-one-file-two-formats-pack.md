---
{"type":"method","title":"Gemini 任务模式一份两式排版压缩包封装与终稿极简归档闭环","description":"旧版 gemini-task-pack 沿用英文代码题号、灰底块引用与散装文件，拖入 Gemini 任务模式生成一份两式（.docx + .pdf）时易残留英文编号或跨页爆页；同时 Banana /images/edits 直接传入 4:3 图会被纵向拉伸，且交付后残留大体积 work/ 缓存与课件转档 PDF。"}
---

# Gemini 任务模式一份两式排版压缩包封装与终稿极简归档闭环

旧版 gemini-task-pack 沿用英文代码题号、灰底块引用与散装文件，拖入 Gemini 任务模式生成一份两式（.docx + .pdf）时易残留英文编号或跨页爆页；同时 Banana /images/edits 直接传入 4:3 图会被纵向拉伸，且交付后残留大体积 work/ 缓存与课件转档 PDF。

## 方法

1) 在 pack_builder.py 中原生输出纯中文+数字编号（计算01、概念01、选择01、填空01、图01）、无底纹黑白三线表与 (红)/(蓝)/(黑) 色标，并在 00-GEMINI-TASK-BRIEF.md 内置一份两式一键提示词；2) 将同物理模型计算原题按模型聚类为单页计算单元，兼顾零漏题与一页一题不爆页；3) 在 banana_bw_pipeline.py 送图前执行 1:1 正方形白边补齐（pad_to_square_png）并在纯黑白锁定后支持 --uniform-4x3 输出偶数张等高总览图；4) 通过 cli.mjs package-pack 强制先过五重离线硬门禁（新增零英文代码式编号与可选偶数图校验）再生成纯净 UTF-8 .zip；5) 终稿回传后用 cli.mjs archive-final 一键归位 .docx/.pdf 至 final/、清理 work/ 缓存与 raw/ 冗余转档 PDF（保留可编辑源件）并支持 --keep-workspace 与 --dry-run。

## 核验

在 D:/optics-review 光学课程实战验证：26 道有效非6号小字计算原题聚为 12 个单页单元、6 张 1200x900 4:3 纯黑白图与 97 选择/100 填空经 package-pack 一次封装 412.6 KB 压缩包并直出 35 页定稿 PDF 与 DOCX；终稿经极简归档后体积由 264.56 MB 缩至 24.36 MB（释放 90.8%），audit-pack 复验 0 违例通过；exam-review-forge 套件 7 项自动化验收测试与 asc.mjs pulse/audit 全绿通过。
