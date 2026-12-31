# 项目说明 · 生生（Eve of RSI）

**生生 · Eve of RSI**（`eve-of-rsi`，当前发行版 **`v2.2.1`**）提供 **ASC 2.0（Autonomous Self-Growing Skill Cell，自主自生长技能细胞）** 正式规范、独立套件生成器与自动化验收用例。它面向希望把 Agent 技能从“一次性 Prompt”演进为“可验证、可续跑、可自主生长细胞”的开发者。每个套件以短技能入口接入宿主，由 Git 指定可复验的版本，业务项目独立保留输入、检查点与交付证据。

## 项目解决的几个具体问题

| 读者遇到的问题 | ASC 提供的机制 | 读者可核对的结果 |
| --- | --- | --- |
| 上一次做到哪一步，换会话后怎么接 | 用 `plan` 建立记录，`run` 保存阶段文件，`status` 读取状态，`resume` 从已验证的检查点继续 | 项目中的 `.asc/tasks/<id>/task.json`、阶段文件及 SHA-256 |
| 一个有用的新方法怎样带到下一次任务 | 验收后由助手检查已有经验，将经验证的复用方法用 `learn` 写回套件 OKF | 经验文件、索引、领域清单和 Git 提交 |
| 新规则会不会改变已有交付 | 候选通过组合验收后启用。旧任务继续读其所引用的规则和版本 | `rules.json` 历史、`refs/asc/live`、旧版本任务的重放结果 |
| 工作区有多个技能，如何发现故障 | 心跳分别调用各套件的 `pulse`，汇总验收、修复和候选处理状态 | 单套件回执与心跳汇总 |
| 在 Windows 上碰到 PATH 首位版本过旧怎么办 | 套件入口筛选 Node.js 24+ 与 Git，可显式指定路径 | 启动结果、缺项诊断、被拒候选信息 |

## 哪些内容可以随仓库获取

- 标准、套件内核、生成器和独立心跳模板。两套领域样例分别用于文本统计和 Python 去重。见 [正式规范](../SPEC.md) · [生成入口](../create.mjs) · [文本统计](../examples/text-report/guide.md) · [Python 去重](../examples/python-lines/guide.md)。
- 最短的展示路径是统计两行文本。先在 `normalize` 停下，再从独立进程继续完成 `count`，最后把文件哈希与任务记录对齐。Windows 示例还会读出两个临时宿主入口。见 [Windows 快速开始](WINDOWS.md)。
- 真实生产实践已验证复杂多模态工作流（如剪映视频自动剪辑与时间线校验）与可溯源知识增长工作流（如岗位定制一页简历 `targeted-resume`）。仓库内开箱可复跑的最小演示使用纯文本统计与 Python 去重样例，另有独立的 `workspace-showcase` 分支展示脱敏后的生产级参考工作区。见 [兼容范围与发布证据](COMPATIBILITY.md)。

## 命名和术语

| 中文 | 英文或当前标识 | 含义 |
| --- | --- | --- |
| 母版 | template repository | 维护规范、通用实现和样例的这个仓库 |
| 技能宿主 | harness | 发现技能入口并负责组织调用的 Agent 环境，例如 WorkBuddy 或 Codex |
| 领域包 | domain package | 一个领域的清单、适配器、用法、验收与初始知识 |
| 领域套件 | skill suite | 由封装器生成且拥有独立 Git 历史的运行单元 |
| 经验 | OKF topic | 按开放知识格式组织的方法、适用范围和核验记录 |
| 规则 | rule event | 带来源和依据的候选行为变更，可经领域验收后启用或撤回 |
| 心跳 | heartbeat | 用于聚合各套件 `pulse` 结果的独立巡检入口 |

## 可复用的一句话

中文

> **生生 · Eve of RSI** 基于 ASC 2.0 技能细胞架构，将可验收的 Agent 技能封装为独立 Git 仓库，为跨会话续跑、经验沉淀与可验证的规则自进化提供可核对的工程基石。

English

> **ShengSheng · Eve of RSI** packages verifiable agent skills as independent, self-growing Git skill cells (ASC 2.0), with resumable project tasks, reusable OKF knowledge, and tested atomic rule evolution.
