# Blueprint Pages Kit（瑞士蓝图交互式开源产品页套件）

用于为开源项目构建、审计并 2× 实拍验收 **锐利工程蓝图风（A2）** 的零外部依赖静态产品页（适用于独立 `gh-pages` 分支），与 `blueprint-figure-svg` 组成「图 + 站」双子星。

开工前先读 [产品故事与价值写作规约](references/product-story-spec.md)、[A2 锐利工程蓝图视觉规范](references/a2-design-system.md) 以及 [OKF 经验索引](okf/index.md)。站点源码与验收截图保留在用户项目目录。

## 常用入口

### 1. 一键初始化 A2 瑞士蓝图静态站骨架

```bash
node <suite>/domain/scaffold.mjs <目标站点目录>
```

### 2. 标准检查点验收任务（`lint` → `capture`）

输入一个 JSON 清单（如 `{"siteDir": "./site", "strict": true}`），按两步产出带 PNG SHA-256 与像素尺寸的验收报告，支持跨会话 `resume`：

```bash
node <suite>/asc.mjs plan --project . --task pages-qa --goal "验收开源产品页" --input site-spec.json --output .asc/pages-report.json
node <suite>/asc.mjs run --project . --task pages-qa --until lint
node <suite>/asc.mjs resume --project . --task pages-qa
```

### 3. 快捷静态审计 + 2× 本地临时服务器实拍

自动拉起 `127.0.0.1` 随机空闲端口静态服务，用本机 Chrome/Edge（可用 `ASC_BROWSER` 覆盖路径）2× 截屏并立即关闭临时服务：

```bash
node <suite>/domain/verify-site.mjs <站点目录> <输出截图.png> --strict
```

## 交付前必须核对

1. **讲用户好处，不炫耀自测次数**：严禁在首屏堆砌“跑了多少次测试 / 多少行代码”等开发者自嗨面板，首屏必须 3 秒讲清痛点、解法与收益。
2. **零外部 CDN**：禁止引用外部字体、脚本或图床 URL，保证 GitHub Pages 与离线环境零阻塞秒开。
3. **2× 实拍肉眼复核**：必须打开生成的 2× PNG 核查排版对齐、单行徽章折行、对比度与架构图联动，确认零截断、零断图后再发布。
