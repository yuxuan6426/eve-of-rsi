# Blueprint Figure SVG（瑞士网格论文蓝图纯矢量图）

用于设计、静态审计并 2× 实拍验收 **瑞士网格 / 顶会论文 Figure 1 风格** 的纯矢量 SVG 架构图、系统闭环图与仓库头图（支持中英双语及 GitHub 深浅双主题自适应）。

先读 [瑞士蓝图视觉规范](references/style-spec.md) 与 [OKF 经验索引](okf/index.md)。业务图源、生成结果和实拍 PNG 保留在用户项目目录。

## 两种调用方式

### 1. 标准检查点任务（推荐用于正式交付验收）

接收单个 `.svg` 文件作为输入，按 `lint` → `render` 两步产出带 SHA-256 与像素尺寸证明的 JSON 验收报告，支持跨会话中断续跑：

```bash
node <suite>/asc.mjs plan --project . --task arch-fig --goal "验收架构蓝图 SVG" --input assets/architecture.svg --output .asc/arch-report.json
node <suite>/asc.mjs run --project . --task arch-fig --until lint
node <suite>/asc.mjs resume --project . --task arch-fig
```

### 2. 快速渲染实拍（用于迭代打磨与肉眼逐字审图）

将任意 `.svg` 源码直接做蓝图规范审计并经 Chrome / Edge 无头浏览器导出 2× 高清 PNG（可通过环境变量 `ASC_BROWSER` 指定浏览器绝对路径）：

```bash
node <suite>/domain/render.mjs <input.svg> <output.png> --scale 2 --bg "#FFFFFF"
```

## 视觉验收门槛（必须逐项通过）

1. **零静态违规**：`lint` 必须通过——显式 `viewBox` 与宽高、纯矢量无 `<image>` 与外部 URL、无 `<feDropShadow>` 廉价阴影、无 `<script>`。
2. **2× 实拍肉眼复核**：必须用视觉读图工具打开导出的 2× PNG，逐字检查标题、标签、等宽命令、箭头起止点与安全边距，确认**零伪文字、零穿卡连线、零截断、零对比度不足**。
3. **双语与明暗对等**：用于 GitHub README 时，优先提供 `light` 与 `dark` 双版 SVG，并用 `<picture>` 按 `prefers-color-scheme` 自适应切换；中英文版语义严格对等。
