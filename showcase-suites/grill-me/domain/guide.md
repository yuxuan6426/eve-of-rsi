# Grill Me（跨宿主结构化深度对齐访谈）

将**“先查代码库 → 沿设计依赖树逐支追问 → 一次只问 1 题 → 每题给出推荐默认项 → 全部对齐后输出可核验决策账本”**封装为跨宿主确定性技能细胞，在 **Codex、Google Antigravity、Claude Code、WorkBuddy 与纯终端** 中保持完全一致的高质量对齐体验。

先读 [深度访谈协议](references/interview-protocol.md)、[跨宿主提问适配表](references/harness-tool-map.md) 与 [OKF 经验索引](okf/index.md)。

## 触发与执行主流程

1. **先查再问（Explore Before Asking）**：动口问人前，先检查当前工作区代码、配置、Git 历史、已有文档或数据边界。凡是能通过读文件或跑只读命令查明的问题，**禁止反问用户**；把查明的事实记录为 `codebaseFacts`。
2. **拆出设计依赖树（Walk the Decision Tree）**：识别所有影响落地的关键分叉，按「上游决定下游」的拓扑顺序排序（例如先定架构/数据边界/画幅，再定交互/命名/细节）。
3. **一次只问 1 题（Strictly One Question Per Turn）**：
   - 严禁一口气甩出 5–10 个问题清单轰炸用户。
   - 每题提供 **2–4 个互斥且清晰的选项**，将最佳推荐项放在第 1 位并标明 `(Recommended)`，简明说明取舍理由。
   - 按 [跨宿主提问适配表](references/harness-tool-map.md) 调用当前宿主的原生交互提问工具（Codex `request_user_input` / Antigravity `ask_question` / Claude Code `AskUserQuestion`），或回退为带编号的单题结构化选项。
4. **收口成可核验决策账本（Optional / Complex Tasks）**：
   - 当全部关键分支对齐完毕、无阻塞未决项时，可输出精炼的最终对齐结论直接开工；
   - 对于复杂工程/多阶段计划，将访谈记录整理为 JSON，并通过本细胞 CLI 校验依赖拓扑并编译 Markdown 决策账本：

```bash
# 快速校验并编译决策简报（--strict 强制零未决阻塞项、须先查代码库且每回合仅 1 题）
node <suite>/domain/compile-brief.mjs <interview.json> <alignment-brief.md> --strict

# 标准 ASC 检查点任务（支持跨会话中断续跑与 SHA-256 留证）
node <suite>/asc.mjs plan --project . --task align-spec --goal "校验并编译需求对齐简报" --input interview.json --output alignment-report.json
node <suite>/asc.mjs run --project . --task align-spec --until validate
node <suite>/asc.mjs resume --project . --task align-spec
```

## 规则扩展键（`rules.json`）

本细胞支持通过规则提案按需收紧以下策略键（不破坏旧任务基线，且随时可单条撤回）：
- `requireCodebaseScan` (`boolean`)：要求提交的访谈记录包含至少 1 条先查代码/环境得到的事实（`codebaseFacts`）。
- `requireZeroOpenBlockers` (`boolean`)：要求 `openBlockers` 为空才允许编译通过。
- `enforceSingleQuestionPerTurn` (`boolean`)：校验每条已决问题具有严格单调递增的回合号 `turn`，杜绝同回合堆砌多问。
- `maxOptionsPerQuestion` (`integer`, 2..8)：限制单题选项上限，防止选择过载。
