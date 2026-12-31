# Gemini Doc Typeset（Gemini 任务模式「一份两式 .docx + .pdf」排版封装原子技能）

将任意 Markdown 讲义、学术论文、研究报告、项目说明或技术文档（及配图）封装为可直接上传 **Google Gemini 任务模式**静默回传定稿「一份两式（`.docx` + `.pdf`）」的纯净 `.zip` 输入包与一键排版提示词，并在回传定稿后一键归位瘦身。

对外导出公开契约：**`asc.doc.gemini-typeset-pack@1`**（零外部依赖，纯 Node.js 24+ 标准库运行；可供任意上游业务细胞或用户项目独立调用）。

核心契约与踩坑经验见 [OKF 知识库索引](okf/index.md)。

---

## 一、四套内置文体预设

| 预设 ID | 适用场景 | 编号与着色策略 | 分页策略 |
| :--- | :--- | :--- | :--- |
| `handout` | 课程讲义、复习资料、习题汇编 | 默认强检纯中文+数字编号（`模块01` / `计算01` / `图01`），启用 `(红)/(蓝)/(黑)` 无底纹三色直染与去生造词门禁 | 主观大题/专题单元「一页一单元」，小题不跨页截断 |
| `paper` | 学术论文、实验报告、课题研究报告 | 保留学术层级（`1` / `1.1` / `图1` / `表1`）与英文术语/DOI/引文；默认纯黑墨色无彩底 | 图表与题注严格同页绑定，长三线表续页重复表头 |
| `spec` | 项目说明、架构设计、技术方案、交付手册 | 保留必要接口名/命令/路径与清晰层级；支持 `(红)/(蓝)/(黑)` 优先级/风险色标，默认跳过严苛 LaTeX 语法检查 | 禁止孤行标题与表格撕裂，对比图等高并排 |
| `general` | 通用纯白正式文档、汇报材料、说明手册 | 统一层级编号 + 可选三色标注，纯白无底纹黑白三线表 | 通用防孤行与防断图约束 |

---

## 二、常用命令（3 步直出上传包 + 一键提示词）

```bash
# 1. 查看 4 套内置文体预设
node <suite>/domain/cli.mjs presets

# 2. 从零初始化排版包目录（或对已有 Markdown 目录生成/刷新 00-GEMINI-TASK-BRIEF.md）
node <suite>/domain/cli.mjs init-pack --dir <work-dir>/gemini-task-pack --title "项目技术方案" --preset spec
node <suite>/domain/cli.mjs render-brief --pack <work-dir>/gemini-task-pack --title "论文初稿" --preset paper --write

# 3. 离线多维硬门禁检验并一键打包纯净 UTF-8 .zip（同时输出可直接复制给 Gemini 的一键提示词）
node <suite>/domain/cli.mjs audit-pack --pack <work-dir>/gemini-task-pack --preset paper
node <suite>/domain/cli.mjs package-pack --pack <work-dir>/gemini-task-pack --out <work-dir>/paper-pack.zip --preset paper --auto-brief --title "论文初稿"

# 4. Gemini 回传定稿 .docx + .pdf 后一键归位至 final/ 并清理上传包与缓存
node <suite>/domain/cli.mjs archive-final --dir <work-dir> --dry-run
node <suite>/domain/cli.mjs archive-final --dir <work-dir>
```

### 上游细胞按契约调用示例

上游细胞只需在 `domain/skill.json` 声明 `consumes: [{ "contract": "asc.doc.gemini-typeset-pack@1", "provider": "gemini-doc-typeset", ... }]`，调用 `resolveCapability(suiteDir, { contract: 'asc.doc.gemini-typeset-pack@1' })` 获取 `entryPath` 后直接传参：

```bash
node <entryPath> package-pack \
  --pack <course-dir>/gemini-task-pack \
  --out <course-dir>/optics-gemini-task-pack.zip \
  --preset handout \
  --png-only \
  --require-json compact-bank.json \
  --provenance <course-dir>/bank/audit-archive/banana-results.jsonl \
  --require-model gemini-nano-banana-3 \
  --even-figures
```

---

## 三、离线硬门禁说明

`audit-pack` 与 `package-pack` 在产出 `.zip` 前强制执行以下校验（任一项失败即拒绝打包）：
1. **相对图片断链门禁**：验证正文引用的 `./figures/`、`./images/`、`./assets/` 存在、非空且魔数有效（PNG 同步解析 IHDR 尺寸；`--png-only` 锁定仅允许 PNG）。
2. **数学公式卫生门禁**：检测控制字符、未配对 `$`、裸露在公式外的 LaTeX 命令、`\mathbf`/`\boldsymbol`/`\bm` 及残留 `\tag{}`（`spec` 预设默认关闭，可 `--check-math` 显式开启）。
3. **零宽字符与禁用词门禁**：拦截不可见零宽字符（`\u200b` 等）与预设/自定义禁用生造词（`--banned-terms`）。
4. **纯中文编号与偶数图门禁**：`handout` 默认启用纯中文+数字编号（可用 `--allow-english-ids` 放行），可选 `--even-figures` 约束双图等高并排。
5. **可选伴随 JSON 与模型来源门禁**：支持 `--require-json <file>` 核验 JSON 合法性，以及 `--provenance <jsonl> --require-model <name>` 核验每张插图的生成来源。

---

## 四、规则扩展键（`rules.json`）

- `defaultPreset` (`"handout" | "paper" | "spec" | "general"`，默认 `"general"`)
- `requirePureChineseIds` (`boolean`，默认 `false`)
- `requireEvenFigures` (`boolean`，默认 `false`)
- `defaultArchiveMode` (`"minimal" | "keep-workspace"`，默认 `"minimal"`)
- `stripHeadersAndMeta` (`boolean`，默认 `true`)
- `extraBannedTerms` (`string[]`，默认 `[]`)
