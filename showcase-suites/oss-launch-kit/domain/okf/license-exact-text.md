---
{"type":"method","title":"使用 GitHub 官方 SPDX 原文避免 LICENSE 被误判为 Other"}
---

# 使用 GitHub 官方 SPDX 原文避免 LICENSE 被误判为 Other

手写或复制来源不明的 Apache-2.0 / MIT 文本时，即使只有两三个词偏移（例如把 `with or without modifications` 误写成 `with or without permissions`，或附录措辞不一致），GitHub 的 Licensee 检测也会把公开仓库侧边栏标成 `Other` 而非官方 `Apache-2.0 license` 徽章。

解决方法：
1. 发布前直接从 `gh api licenses/<spdx-key> --jq .body` 拉取官方模板并只替换版权声明行。
2. 在 `preflight.mjs` 中校验核心法条指纹，并在公开发布后通过 `verify-live.mjs` 复核 `licenseInfo.key !== 'other'`。
