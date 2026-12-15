---
{"type":"method","title":"GitHub 深浅蓝图双主题与双语对等"}
---

# GitHub 深浅蓝图双主题与双语对等

GitHub 通过 `camo` 代理展示外链或仓库内 SVG 图片时，单张 SVG 内的 `@media (prefers-color-scheme: dark)` 在用户手动切换 GitHub 站点外观（而非操作系统外观）时可能无法同步响应。

解决方法：
1. 固定产出成对的 `*-light.svg`（纯白图纸 `#FFFFFF`）与 `*-dark.svg`（深石墨蓝黑图纸 `#0B1120`），保持完全相同的几何坐标与节点结构，仅替换色板与信号色明度（浅色 `#C2410C` / `#1E3A5F` ↔ 深色 `#F97316` / `#38BDF8`）。
2. 在 Markdown 中使用 `<picture>` 配合 `<source media="(prefers-color-scheme: dark)" srcset="...-dark.svg">` 与 `<source media="(prefers-color-scheme: light)" srcset="...-light.svg">`，并以 `light` 版作 `<img>` 兜底。
3. 中英文 README 分别引用语义对等、文案自然地道（非硬译）的独立 SVG 文件，并对英文版同样做 2× 实拍防止英文长词撑破容器。
