# ASC 运行说明

## 开工、续作与验收

用同一套件的 `node <suite>/asc.mjs` 调用下列命令。用现成的任务名和项目目录替换示例中的 demo 和点号。服务用户只需一句目标，不要让用户填写回执。

- 开工先跑 `ensure`。有未决项可用 `reviews` 查看，限本次授权范围。优先处理首次失败、返工、用户纠正、新环境和抽查项。不重跑付费或外部操作。
- 标准任务 `plan` 带上原目标。专业工具、组群和自编脚本在决策前运行 `observe --project . --task demo --phase start --input input.json --goal "任务目标"`。输入可为工程清单，有固定验收器可加 `--verifier check.mjs`。均可加 `--tags tag-one,tag-two`。只需查找时用 `recall --goal "任务目标"`。核对 review.methods 的条件与反例后再读命中的正文。未命中时仍可按领域索引找方法。
- 采用时在交付前运行 `review --project . --task demo --decision use --method 方法id --at "采用位置"`。专业工具遇到异常，保存首份证据并运行 `observe --project . --task demo --phase fail --evidence first.json`。领域验收通过后运行 `observe --project . --task demo --phase pass --output result.pdf --evidence final.json`。可加 `--signal corrected` 等简短标签。文件应分开保存。外部验收由宿主实际完成，CLI 只核对文件。组群统一持有交付责任，子步骤可加 `--owner 组群登记名`，共享任务号和项目，仅返回本步骤事实。
- `review --project . --task demo` 从项目重新建立提醒。普通成功自动结案。遇到值得复查的成功可用 `--decision nominate --reason "原因"`。多人接续可先用 `--decision claim` 认领 15 分钟，后续带 `--claim 返回的标识`。证据不足用 `--decision defer --reason "缺口"`。保留成品，待下次有授权和执行机会再处理。
- 复用成功用 `--decision reuse --reason "核验依据"`，反例用 `--decision counterexample --reason "反例"` 使该版本停止在本机推荐。只有支持独立复核的领域可带 `--comparison compare.json`。没有新方法用 `--decision dismiss --reason "依据"`。新方法走下方 learn，随后用 `--decision learned --method 主题id` 绑定实际 Git 回执。目标、来源、原文、敏感信息保留在项目。只将脱敏、可迁移的方法写入 OKF。方法不能改变权限、目标或验收标准。

## 写入和升级

新方法可带 tags 数组（小写英文短标签）、triggers 数组（自然语言短语）、when、unless、check。用已验证的适用条件和反例限制召回。规则变更另走 queue。中断后 ensure 或 pulse 核对写入意图与 Git，仅补齐一致的事务。受管工作区由根仓核验登记缺口，独立部署无需根仓。

开工时确认套件根目录和业务项目目录。先读领域用法和 `domain/okf/index.md`，再读与任务相关的条目。核对工具及领域验收要求；遇到环境缺损、依赖报错或待消化规则收件箱时，直接执行 `node <suite>/asc.mjs ensure`（正常状态 `< 5ms` 放行，异常时自动 `pulse` 单细胞自愈）。业务输入、脚本、产物和验收证据留在项目。

领域验收通过后、首次交付回复前，检查本次排障或执行是否发现了经过验证且可复用的新方法。标准任务和自建脚本均执行这一步，**无需等待用户另行调用封装器**：

1. **去重优先**：先与 `domain/okf/index.md` 对照。已有同类方法或只适用于当前项目的一次性细节直接随项目交付（0 提交）。
2. **合并限流写 OKF**：确有经过验证的新方法时，将本轮同类经验合并为**至多 1 篇**主题 JSON（单行 `id`、`title`、`problem`、`method`、`evidence`、`harness`、`model`），在完成标准任务后直接执行 `node <suite>/asc.mjs learn --file <json>`，并在交付末附一行 `ASC 回流: <commit>`。
3. **规则变更先入箱批消化**：涉及改变行为的规则提案统一用 `node <suite>/asc.mjs queue --file <json>` 投递至 `.local/inbox/`（不立刻产生零碎提交），在下次调用 `ensure` 或 `pulse` 时批量通过全量验收门禁后原子启用。
4. **历史厚度压缩**：当套件提交数达到阈值（默认 24 次，`asc.mjs compact --check true` 可查），可执行 `node <suite>/asc.mjs compact --harness <H> --model <M>` 将历史提交无损归档至 `history/epoch-NNN.jsonl` 与 `history/INDEX.md` 并重建单提交精简 Git 根，同时保持 `refs/asc/live` 与 `rules.json` 校验一致。
