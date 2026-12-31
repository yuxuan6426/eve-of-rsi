# Exam Review Forge（多源课程资料 → Gemini 一份两式排版压缩包一站式引擎）

将一门大学课程的全部杂乱原始材料（历年试卷、原始母题库、平时作业、多份 PPT/PDF 课件、教学大纲、手机拍的教材划重点照片、课堂划重点录音、手写复习索引页），通过**极速直通模式**全自动整理、纠偏、润色并封装为可直接上传 **Google Gemini 任务模式**静默回传「一份两式（`.docx` + `.pdf`）」定稿的纯净 `.zip` 输入包（默认不构建冗余网页前端），并在回传终稿后一键完成极简归档与缓存瘦身。

内置双赛道模板：
- **`stem-physics`（数理推导 + 配图赛道）**：适用于**量子力学、电磁学、光学、理论力学**等含公式推导与物理示意图的课程。
- **`pedagogy-essay`（课标与教法论述设计赛道）**：适用于**中学物理课程标准与教学设计**等以课标条目、教学设计模板、案例分析、简答论述为主的课程（跳过无意义物理重绘，重点构建课标对照与教案/论述得分模板）。

核心踩坑经验与参数规范见 [OKF 知识库索引](okf/index.md)。

---

## 一、极速直通执行协议（默认 1 次确认后全自动直出交付）

当用户在任意新课程工作区触发本技能时，严格按以下 7 步执行（严禁逐项反复追问浪费备考时间）：

### Step 0：自动侦察与一屏启动确认
并行执行两条只读探测命令：
```bash
# 1. 自动扫描新课程工作区全部杂乱文件、去重统计与赛道推断
node <suite>/domain/cli.mjs scan --dir <course-dir>

# 2. 通过公开契约寻址探测 OpenDev 真实余额与到期档位（零消耗）
node <suite>/domain/cli.mjs probe-opendev
```
向用户输出**一屏极简启动摘要**（检出的文件分类计数、推荐赛道 `stem-physics` 或 `pedagogy-essay`、OpenDev 余额、是否检测到录音/拍照重点），获用户 1 次确认后立即初始化并一路跑完 Stage 1–6：
```bash
node <suite>/domain/cli.mjs init-course --dir <course-dir> --slug <short-slug> --title "<课程中文名>" --track <stem-physics|pedagogy-essay>
```

### Stage 1：纯英文短路径归档、SHA-256 增量去重与 EXIF 转正
运行复制到课程目录的 `scripts/archive_and_dedup.py`：
- 将全部杂乱中文原始文件无损归档为 `raw/{exams,bank,hw,slides,syllabus,focus-pack}/` 短英文路径，写入 `raw/manifest.json` 与 `raw/manifest.md`；
- 老式 `.doc` 原始题库优先用本机 LibreOffice（`soffice --headless --convert-to docx/pdf`）无损还原，避免旧转档 PDF 丢失题干与 MathType 公式，同时可按段落字号（如 7.5pt 6 号小字）精准剔除老师标明不考的题目；
- **多轮补图零重复**：后续如补充拍照目录，自动按 SHA-256 与已有清单比对，仅追加真正新增图片，安全清理重复拷贝；
- 所有手机横置照片经 `ImageOps.exif_transpose()` 自动纠偏正立（1600px JPEG）供视觉识别；大体积课件采用 PyMuPDF **零算力**构建关键词页码索引。

### Stage 2：多模态高精度证据提取（音频分段精听 + 视觉 OCR + 原卷纠偏）
- **试卷 / 题库 / 作业 / 重点照片 OCR**：优先通过公开契约 `asc.compute.fleet-batch@1`（[`compute-fleet`](https://github.com/yuxuan6426/compute-fleet)，支持多平台多 Key 慢并发分片与实测校准输出上限）或 `opendev-workflow`（`gpt-6.3-astra`，`maxTokens: 32768`，JSONL 断点续跑，永久代码级硬拦截 Claude）执行批量提取；对排版脏乱、答案错位的原始题库必须逐套独立重算纠偏并输出纠偏留证报告；
- **课堂划重点录音（关键铁律）**：**绝不直接信任 Whisper 转写长课堂录音**！务必用支持原生音频的多模态子代理将录音按 **5–6 分钟分段精听**，精确提取真实试卷结构、点名习题/公式、明确不考章节与考卷勘误提醒。

### Stage 3：多维交叉对照、反向探针分级与计算单元聚类
将 **核心原题库 / 历年试卷 × 模拟卷探针 × 平时作业 × 重点照片/录音** 做多维对齐：
- 命中既有题时升级优先级并追加出处；剔除一切思考题、拓展题与取消题型；
- 若单题数量过多但排版要求「主观大题严格一页一题、总页数可控」，将同物理模型的计算原题按模型聚类为 **单页计算单元**（单元前置通用解法步骤，内部收齐同型原题与易错提示），兼顾「零漏题」与「一页一题不爆页」。

### Stage 4：绿底清剿与 100% `gemini-nano-banana-3` 纯黑白插图（防拉伸 + 统一 4:3）
运行 `scripts/banana_bw_pipeline.py`（总览图推荐加 `--uniform-4x3`）：
1. 核查题库全部绿底/彩底截屏确认 `missed_questions == 0` 后，彻底解绑并清除所有纯文字截屏；
2. **1:1 正方形白边补齐防拉伸**：送入 OpenDev `gemini-nano-banana-3` `/v1/images/edits` 前自动把横图补白到 1:1 正方形画布，彻底杜绝返回图被纵向拉伸；
3. 经 `np.array(..., copy=True)` 安全纯黑白锁定（`#000000` on `#FFFFFF`，支持统一 `1200×900` 4:3 偶数张对齐双图并排）与 `gpt-6.3-astra` 原图 vs 重绘图双图质检（最多 4 轮定向反馈重试，彻底废除脏图锐化回退）。

### Stage 5：`gpt-6.3-astra` 高推理全库逐题与知识点学术复审
按章节/题型打包全部有效题目、通用解法模板与核心公式，送 `gpt-6.3-astra`（`reasoningEffort: "high"`、`maxTokens: 32768`）独立复算核查符号法则、正负号、半波损失、系数、边界条件、印刷笔误（如掉上标）与量纲单位，自动落盘修正至 `bank/master.json` 并留存 `md/reports/academic-audit-report.md`。

### Stage 6：「一份两式」排版包构建 + `gemini-4-neon` 润色 + 五重离线硬门禁 + 纯净 `.zip` 封装
1. 运行 `scripts/pack_builder.py` 生成原生适配「一份两式（`.docx` + `.pdf`）」提示词契约的 `gemini-task-pack/`：
   - **原生纯中文+数字编号**：`公式01`、`计算01`、`概念01`、`简答01`、`填空01`、`选择01`、`判断01`、`方法01`、`图01`（全文与表格零英文/代码式编号）；
   - **纯白无底纹 + 三色标签**：去除灰底块引用，统一黑白三线表与 `(红)/(蓝)/(黑)` 括号色标，便于 Gemini 静默去括号直染深红/深蓝/纯黑字体；
   - **`00-GEMINI-TASK-BRIEF.md`**：内置可直接复制的一键「一份两式」排版提示词。
2. 调用 OpenDev **`gemini-4-neon`**（备选 `gemini-4-carbon`，`maxTokens: 32768`）按章节分块平实润色，回写前通过代码级不变量校验锁死全部中文编号、公式卫生与 `./figures/*.png` 链接。
3. 运行离线五重硬门禁验收并一键封装可直接上传 Gemini 的纯净 `.zip`（默认经 `asc.doc.gemini-typeset-pack@1` 契约委派至独立原子细胞 `gemini-doc-typeset` 执行，独立部署时自动回退本地引擎；任一门禁不通过均拒绝打 `.zip`）：
```bash
node <suite>/domain/cli.mjs package-pack --pack <course-dir>/gemini-task-pack --bw-results <course-dir>/bank/audit-archive/banana-results.jsonl --track <stem-physics|pedagogy-essay>
```
4. **终稿回传后一键极简归档瘦身**：将 Gemini 回传的 `.docx` 与 `.pdf` 放至课程目录（或 `final/`），执行 `archive-final` 自动归位终稿、清理 `work/` 中间缓存与 `raw/` 冗余转档 PDF（保留所有可编辑 `.ppt/.doc/.docx` 源件与 `gemini-task-pack/`、`md/reports/`）：
```bash
# 先预演确认释放空间，再正式执行极简纯交付归档（加 --keep-workspace 可保留 scripts/bank/focus）
node <suite>/domain/cli.mjs archive-final --dir <course-dir> --dry-run
node <suite>/domain/cli.mjs archive-final --dir <course-dir>
```

---

## 二、套件 CLI 命令速查

```bash
# 扫描杂乱课程目录并推荐赛道
node <suite>/domain/cli.mjs scan --dir <course-dir>

# 查看双赛道内置配置
node <suite>/domain/cli.mjs tracks

# 初始化标准课程工作区并复制通用 Python 脚本
node <suite>/domain/cli.mjs init-course --dir <course-dir> --slug opt --title "光学" --track stem-physics

# 离线五重硬门禁（断链 / 公式卫生 / 平实词表与零宽字符 / Banana 纯黑白 / 零英文代码式编号；旧项目可加 --allow-english-ids）
node <suite>/domain/cli.mjs audit-pack --pack <course-dir>/gemini-task-pack --bw-results <course-dir>/bank/audit-archive/banana-results.jsonl --track stem-physics

# 先过全部硬门禁再一键打包纯净上传压缩包（<course>-gemini-task-pack.zip）
node <suite>/domain/cli.mjs package-pack --pack <course-dir>/gemini-task-pack --out <course-dir>/optics-gemini-task-pack.zip --bw-results <course-dir>/bank/audit-archive/banana-results.jsonl --track stem-physics --even-figures

# 终稿归位与缓存瘦身（默认极简纯交付；支持 --dry-run 与 --keep-workspace）
node <suite>/domain/cli.mjs archive-final --dir <course-dir>

# 标准 ASC 2 离线检查点计划与核验
node <suite>/asc.mjs plan --project . --task opt-plan --goal "编译课程复习计划" --input course-plan.json --output blueprint.json
node <suite>/asc.mjs run --project . --task opt-plan
```

## 三、规则扩展键（`rules.json`）

支持通过 `asc.mjs apply` 按需调整并随时撤回以下策略键：
- `defaultTrack` (`"stem-physics" | "pedagogy-essay"`，默认 `"stem-physics"`)：未指定赛道时的默认赛道。
- `requireHundredPercentBanana` (`boolean`，默认 `true`)：`stem-physics` 赛道是否强制 100% 物理图出自 `gemini-nano-banana-3`。
- `requirePureChineseIds` (`boolean`，默认 `true`)：是否默认拦截正文与表格中的英文/代码式编号（对齐「一份两式」无英文残留要求）。
- `requireEvenOverviewFigures` (`boolean`，默认 `false`)：是否强制插图数量为偶数以对齐双图并排总览。
- `defaultArchiveMode` (`"minimal" | "keep-workspace"`，默认 `"minimal"`)：`archive-final` 默认归档保留粒度。
- `extraBannedTerms` (`string[]`，默认 `[]`)：在内置禁用生造词/字母分级词表之外追加的禁用词。
- `maxChunkChars` (`integer`，`4000..24000`，默认 `11000`)：`gemini-4-neon` 润色单块最大字符数。
