---
{"type":"method","title":"对齐 katex 与 rehype-katex 版本避免公式字符重叠","description":"package.json 中单独将 katex 升级到 0.19.1 而 rehype-katex@7.0.1 内部依赖 katex@0.16.47 时，构建期 HTML 仍输出 .base 与 .strut，但导入的 0.19.1 CSS 已改名为 .katex-base 并移除旧 .strut 规则，导致离散傅里叶变换与阻尼谐振方程等块级公式字符严重重叠。"}
---

# 对齐 katex 与 rehype-katex 版本避免公式字符重叠

package.json 中单独将 katex 升级到 0.19.1 而 rehype-katex@7.0.1 内部依赖 katex@0.16.47 时，构建期 HTML 仍输出 .base 与 .strut，但导入的 0.19.1 CSS 已改名为 .katex-base 并移除旧 .strut 规则，导致离散傅里叶变换与阻尼谐振方程等块级公式字符严重重叠。

## 方法

1）将 package.json 中的 katex 锁定在与 rehype-katex 兼容的 ^0.16.47，npm install 合并为单一 katex 实例并消除嵌套重复依赖；2）为 .prose .katex 补充 word-break: normal 与 text-autospace: no-autospace 避免中文断词干扰；3）在 publication.mjs checkBuild() 中新增 HTML/CSS 类名一致性门禁，校验 .katex-html 输出的 .base/.katex-base/.strut 在打包 CSS 中成对存在。

## 核验

重新安装后 node_modules 仅存单一 katex@0.16.47，双轨构建 check-build 通过；无头 Edge 在 1280px 与 390px 视口实拍示例文章 2.1 节与 2.2 节公式，经视觉复审确认零字符重叠；adapter.mjs 新增 reject-katex-mismatch 离线单测通过。
