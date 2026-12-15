---
{"type":"method","title":"文件名与相对目录"}
---

# 文件名与相对目录

单看文件名会漏掉交付目录中出现的目标词。对包含目录结构的交付物，使用原检查器的 --root 检查整个相对路径。

用词表 draft、路径 draft/final.md、正文定稿复验。默认按文件名检查应为 PASS。启用规则 {"includeFolders":true} 后应为 FAIL，命中位置为 relative_path。撤回后恢复默认范围。
