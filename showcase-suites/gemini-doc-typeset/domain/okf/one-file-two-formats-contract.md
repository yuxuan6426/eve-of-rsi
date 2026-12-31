---
{"type":"method","title":"Gemini 任务模式一份两式排版契约与多文体预设设计","description":"将排版门禁、纯 UTF-8 ZIP 打包、一份两式提示词与终稿瘦身能力抽离为独立原子细胞，按 handout/paper/spec/general 隔离文体约束，避免将复习专用词汇与编号限制误施加到论文或项目说明中。"}
---

# Gemini 任务模式一份两式排版契约与多文体预设设计

旧版排版封装逻辑耦合在复习专用套件内，提示词硬编码“期末复习材料”“重合题目”“主观大题一页一题”，并强制拦截全部英文编号，导致复用至学术论文（含 DOI/英文术语/参考文献）或项目说明（含接口/命令/路径）时需要手工改写提示词并绕过门禁。

## 方法

1. 将多维离线硬门禁（断链、公式卫生、零宽字符、图片魔数/IHDR 尺寸、可选纯中文编号与模型来源 JSONL）、零依赖 RFC 1951 UTF-8 `.zip` 打包、提示词生成器与 `archive-final` 归档瘦身整体抽离为无外部依赖原子细胞 `gemini-doc-typeset`，通过 `exports: ["asc.doc.gemini-typeset-pack@1"]` 对外提供稳定 CLI 契约。
2. 按文档体裁分为 `handout`（讲义复习）、`paper`（学术论文）、`spec`（项目方案）、`general`（通用纯白文档）四套预设：仅在 `handout` 默认启用纯中文编号、去重合条目与禁用生造词表；`paper` 保留学术引用/DOI 与图表题注同页绑定；`spec` 保留技术标识与跳过严苛公式拦截。
3. 上游专用业务细胞声明 `consumes: ["asc.doc.gemini-typeset-pack@1"]`，通过 `resolveCapability` 白名单寻址调用并追加领域专属参数（如 `--require-json compact-bank.json --provenance ... --require-model gemini-nano-banana-3`），保持全工作区零环路、零传递三角。

## 核验

在独立临时目录验证四套预设的提示词文体隔离、`paper` 与 `handout` 打包与脏包拒打门禁、RFC 1951 ZIP 魔数与 SHA-256 及 `archive-final` 瘦身，同时在主工作区验证下游消费者通过公开契约调用时全图零违例通过。
