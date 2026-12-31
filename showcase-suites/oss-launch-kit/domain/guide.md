# OSS Launch Kit（从零到开源首发全链路总控）

将「从本地项目到公开开源仓 + GitHub Pages 互动产品页 + Release + 社交媒体首发包」的 6 阶段实战流水线固化为可复现、可裁剪、带 5 道确定性门禁的 ASC 2.0 细胞。

先读 [六阶段开源首发手册](references/six-stage-playbook.md)、[Git 与 GitHub 发布门禁](references/git-and-github-gates.md) 与 [OKF 经验索引](okf/index.md)。

## 松耦合协作约定

本细胞独立可运行；如本机已安装以下同系细胞，在对应阶段优先按其薄入口接力：
- **阶段 1（命名、定位与边界对齐）** → 优先调用 `grill-me`（未安装时内置单题依赖树对齐清单）。
- **阶段 3A（头图、架构图与社媒纯矢量蓝图）** → 优先调用 `blueprint-figure-svg`（未安装时保留纯静态文档与标准图床检查）。
- **阶段 3B（零 CDN 互动产品页 `gh-pages`）** → 优先调用 `blueprint-pages-kit`（未安装时仍可运行静态断链与隐私审计）。

## 核心确定性 CLI

### 1. 发布前静态门禁审计（5 道硬门禁）

```bash
# 私有暂存仓预检（允许 *-private 预览链接）
node <suite>/domain/preflight.mjs <repo-dir> --stage private --strict

# 正式公开仓终检（自动拦截本地路径、秘钥、残留 *-private 链接、非标准 LICENSE、断链与相对克隆路径）
node <suite>/domain/preflight.mjs <repo-dir> --stage public --approved --strict
```

### 2. 标准 ASC 检查点任务（支持跨会话中断续跑与 SHA-256 发布清单留证）

```bash
node <suite>/asc.mjs plan --project . --task launch-v1 --goal "开源发布前审计与清单编译" --input launch-spec.json --output launch-manifest.json
node <suite>/asc.mjs run --project . --task launch-v1 --until audit
node <suite>/asc.mjs resume --project . --task launch-v1
```

### 3. 发布后线上验活（公开仓 + 官方 License 识别 + Pages HTTP 200 + Release）

```bash
node <suite>/domain/verify-live.mjs --repo <owner/repo> --tag v1.0.0 --pages https://<owner>.github.io/<repo>/
```

### 4. 社交媒体文案硬校验（X 280 计权字符 + 朋友圈/小红书零反引号与字数）

```bash
node <suite>/domain/check-social-copy.mjs --mode x --file x-main.txt
node <suite>/domain/check-social-copy.mjs --mode moments --file post.txt --min 350 --max 500
```

## 可逆规则键（`rules.json`）

- `requireBilingual` (`boolean`)：要求存在 `README.md` 与 `README.en.md` 且顶部互链。
- `requirePrivateReviewGate` (`boolean`)：要求正式 `public` 清单具备 `privateStagingApproved: true`（或显式 `allowDirectPublic: true`）。
- `enforcePermanentRootGuidance` (`boolean`)：检查 AI-Native 启动指令避免引导把长期工作区克隆进相对目录或 `outputs/`。
- `forbidVanityMetrics` (`boolean`)：拦截首页顶部堆砌内部测试计数等虚荣指标。
- `forbidWideMarkdownTables` (`boolean`)：拦截窄屏（375px）必溢出的宽表格（`≥4` 列、3 列长文/多链接/长代码串表、或 2 列超长代码串表），在 `preflight.mjs --strict` 下自动启用。
- `forbidMermaidDiagrams` (`boolean`)：拦截 README 中直接内嵌的原始 Mermaid 流程图块，强制使用上传的明暗双语纯矢量 SVG 或静态图片架构图，在 `preflight.mjs --strict` 下自动启用。
- `maxTrackedFileBytes` (`integer`)：限制单文件体积，防止误提交大体积二进制产物。
