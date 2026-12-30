# 运行与数据维护

## Skill 入口与分发

按宿主和项目的实际发现范围检查同名入口。构建目录放在发现范围之外，Codex 用户级入口统一使用 `~/.agents/skills`。已有套件手动安装、切换或恢复旧入口时，先运行封装器的 `check-host`，再从目标项目强制刷新宿主原生列表。涉及 Codex 桌面版和 CLI 时分别复核。迁移步骤与跨宿主清单规则见 [宿主发现与同名入口](../showcase-suites/skills-creat/domain/okf/host-discovery.md)。

## 壳层自修复、主动反刍与历史压缩

- **壳层 Hook（替代系统计划任务）**：将 `hooks/asc-hook.mjs` 分别挂载到 Antigravity（`~/.gemini/config/hooks.json`）、Codex（`~/.codex/hooks.json`）与 Claude Code（`~/.claude/settings.json`）。`SessionStart` 零子进程静默修复缺失/漂移的归属薄入口并检测开发态宿主泄漏、待验收收件箱与历史压缩提示（全健康时输出 `{}`，零上下文消耗）；`PostToolUse` 静默追踪当轮触达的生产套件及报错；`Stop` 仅在报错恢复轮至多唤醒一次去重反刍。
- **调用前门禁（`asc.mjs ensure`）**：单套件调用前毫秒级校验 `.local/ready.stamp.json`、运行环境与收件箱，异常或有待验收规则时自动 `pulse` 单细胞自愈。
- **无损历史压缩（`asc.mjs compact`）**：套件提交达到阈值（默认 24 次）时，将全部历史提交无损归档至受版本跟踪的 `history/epoch-NNN.jsonl` 与 `history/INDEX.md`（附 SHA-256），重建单根提交并原子切换 `refs/asc/live`。

## 运行环境与数据

Python 虚拟环境可在 `.local/conda/<名称>` 或套件独立 venv 中管理。套件按实际兼容范围复用标准环境；需要独立依赖的套件在自己的仓库中声明版本与安装锁，验收时按正式入口读回业务产物。

| 目录 | 内容和生命周期 |
| :--- | :--- |
| `suites/<套件>/domain` | 当前源码、版本锁、测试样例及可复用 OKF 经验 |
| `suites/<套件>/data` | 业务原件、有效配置、需续跑项目及已批准产物（独立于公开源码） |
| `.local` | 本机绑定、可重建环境、状态戳、短期验证和最新巡检回执（Git 忽略） |

恢复演练在独立临时目录完成。保留能够证明验收结果的一份回执，验收结束即清理克隆、过程输出和下载缓存。现行生产套件及基线由根仓 `registry.json` 列出，开发态隔离套件由 `registry-dev.json` 列出。
