# 六阶段开源首发手册（Zero-to-Launch Playbook）

执行任意开源发布任务时，先与用户确认本次启用的模块开关（默认开启 `core + bilingual + pages + private-staging`，按需勾选 `showcase` 与 `social`），再严格按以下 6 阶段推进：

## Stage 1 · 品牌定位与需求深度对齐
- 优先触发 `grill-me`（若未安装则沿依赖树一次只问 1 题、首项标 `(Recommended)`）。
- 必须拍板的上游决策：项目品牌名、仓库名、开源协议（默认官方 `Apache-2.0` 或 `MIT`）、是否保留旧仓库作为冷备份、分支结构（如 `main` / `workspace-showcase` / `gh-pages`）、私有审阅策略、以及是否产出社媒包。

## Stage 2 · 仓库净化、隐私脱敏与高价值双语文档
- 剔除内部草稿、迁移交接文档、临时脚本、私密数据与 `.env`。
- **拉取官方原文 LICENSE**：通过 `gh api licenses/<spdx> --jq .body` 写入精确官方正文（严禁手敲改词，防止 GitHub 误判为 `Other`）。
- **用户价值优先的文档**：以真实痛点、核心收益和带精确 GitHub 路径的 AI-Native Prompt 开头，拒绝内部测试计数吹嘘；凡引导长期工作区克隆的 Prompt 必须给出固定永久路径（`D:\ASC` / `~/ASC`），禁止落在临时/会话 `outputs/` 目录。
- **谨慎合理使用原生 Markdown 表格与静态矢量流程图**：375px 手机端 GitHub 正文容器仅约 309px——严禁使用 3 列长文“痛点/解法/收益”表、多链接项目表或含长代码串的 2 列表格，一律改用两行结构化列表（标题+标签+链接 / 缩进说明）；原生表格仅限极短 2–3 列键值/CLI 参数表（`preflight --strict` 硬拦截超宽表）。流程图一律制备并上传明暗双语纯矢量 SVG（或审校通过的静态配图），不在公开 README 中直接裸贴 Mermaid 流程图。
- **双语入口齐备**：入口级大文档（`README.md` / `README.en.md`、主规范、架构图、快速开始、参考工作区首页）配置顶部中英互链。

## Stage 3 · 视觉蓝图与零 CDN 产品页（按模块启用）
- 如已安装 `blueprint-figure-svg`：按其公开薄入口与 `asc.svg.blueprint-a2@1` 契约绘制明暗双主题、中英对等的纯矢量头图与架构图，完成 2× 实拍肉眼复核零穿卡、零截断。
- 如已安装 `blueprint-pages-kit`：按其公开薄入口与 `asc.web.blueprint-pages@1` 契约构建独立 `gh-pages` orphan 分支，零外部字体/CDN、双语双色并支持 `?lang=en` 直达英文页，完成 2× 站点审计复核。

## Stage 4 · 私有暂存仓预演与人工 Review 门禁（默认强制）
- 运行 `node domain/preflight.mjs <repo> --stage private --strict` 通过全部静态门禁。
- 在独立干净临时克隆中跑通自动化测试与冷启动验收。
- 推送至私有暂存仓（如 `<repo>-private`）并发给用户审阅；**未经用户明确批准，严禁自动新建或推送公开仓库**。

## Stage 5 · 正式公开首发、Pages 与 Release 验活
- 获批后，将全部暂存链接切换为正式公开仓与 GitHub Pages 链接。
- 运行 `node domain/preflight.mjs <repo> --stage public --approved --strict`（确认零 `-private` 残留、零本地路径泄露、官方 License 原文精确匹配）。
- 将各发布分支压缩为干净的单次首发根提交（`git checkout --orphan`），保留真实 Git 作者与 `Agent-Harness` / `Agent-Model` 署名。
- 创建公开仓，配置 Description、Homepage 与 Topics，推送全部分支，确认 GitHub Pages HTTPS 启用，打 Tag 发布正式 Release。
- 运行 `node domain/verify-live.mjs --repo <owner/repo> --tag <tag> --pages <url>` 验证公开可见、官方 License 徽章非 `other`、Release 存在且 Pages 返回 `HTTP 200`。

## Stage 6 · 社交媒体首发包（按模块启用）
- 中文朋友圈/小红书：3:4 竖版 `2160×2880`（主视觉锁在中间 1:1 安全区），纯矢量蓝图 + 实拍展板，收尾卡提供双纯矢量二维码版（朋友圈）与无码版（小红书）；文案严格去除 Markdown 反引号并用 `check-social-copy.mjs` 校核字数。
- 英文 X (Twitter)：4 张 16:9 `3200×1800` 英文蓝图适配 2×2 网格；主推零外链且严格 ≤ 280 字符，首评附公开仓与 `?lang=en` 产品页链接且 ≤ 280 计权字符。
