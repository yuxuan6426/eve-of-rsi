---
{"type":"method","title":"构建期表格包裹与窄屏卡片重排消除文章横向溢出","description":"Markdown 多列表格（尤其是 5-9 列实测数据表与长等宽代码单元格）直接渲染为裸 table 时，窄屏容器（390px-768px）下最小宽度撑破正文栏造成毁灭性整页横向溢出，或在中宽屏被强行挤压断词。"}
---

# 构建期表格包裹与窄屏卡片重排消除文章横向溢出

Markdown 多列表格（尤其是 5-9 列实测数据表与长等宽代码单元格）直接渲染为裸 table 时，窄屏容器（390px-768px）下最小宽度撑破正文栏造成毁灭性整页横向溢出，或在中宽屏被强行挤压断词。

## 方法

1）在 astro.config.mjs 引入零依赖 rehypeResponsiveTables 插件，不改动既有文章成稿，构建期自动为所有 table 包裹 .table-scroll 滚动容器、标记 data-cols/data-wide 并从 thead 提取列名写入 tbody td[data-label]；2）在 global.css 中为 >=640px 宽表启用 width: max-content + min-width: 100% + 纯 CSS 左右滚动阴影提示，为 <640px 有表头表格启用 display: block 堆叠式学术记录卡片（避免 td 直接用 CSS Grid 把行内 code 挤进标签列），无表头表格由 .table-scroll 兜底；3）在 publication.mjs checkBuild() 中拦截任何未包裹 .table-scroll 的裸 table。

## 核验

无头 Edge 在 390px/768px/1280px 实测示例文章与 5/8/9 列实测文章全部保持 docOverflow<=0，6 张重截实拍图经独立视觉复核全部 ALL_PASS；adapter.mjs 新增 reject-unwrapped-table 单测通过。
