# 端到端制图与验收流程（MATLAB PRL 出版级科研成图套件）

## 第一步：接入套件工具库

在目标工作区的 MATLAB 绘图脚本中加载本套件路径（或按需复制到目标仓 `src/`）：

```matlab
addpath('D:/matlab-prl-figure-kit/matlab');
kit = prl_fig_kit();
```

如需运行本套件自带的最小双语示例验证当前机器 MATLAB 与 Python Pillow WebP 环境：

```matlab
clear functions; rehash;
addpath('D:/matlab-prl-figure-kit/matlab');
prl_demo('', true);
```

## 第二步：两阶段渲染（先静态快审，再全帧打包）

1. **重载缓存**：在持久 MATLAB 会话（如 MATLAB MCP）中每次修改 `.m` 文件后，执行前**必须先运行 `clear functions; rehash;`**，否则 MATLAB 会继续运行内存旧版本。
2. **阶段 A（静态快审）**：关闭动画导出，仅以 300 DPI PNG + SVG 渲染全部图的代表帧（几十秒内完成），逐张用图像查看工具目检：
   - 标题、状态行、轴名、刻度、图例、脚注是否全部纯黑锐利且中英字体严格分流；
   - 是否存在中文/英文双语宽度差异导致的出框或重叠；
   - 是否出现 MATLAB TeX 解析失败回退（例如误写 `\varepsilon` 应改为 `\epsilon`，或嵌套 `sprintf` 吃掉 `\times` 应使用 `kit.SYM.times`）。
3. **阶段 B（静态代码门禁 + 全帧无损打包）**：
   - 运行 `node D:/matlab-prl-figure-kit/scripts/audit-matlab-prl.mjs <你的脚本.m>` 确认 0 违规；
   - 打开动画开关导出全部 **2× 24 位无损 WebP（`.webp`）**、兼容 `.gif`、300 DPI `.png` 与纯矢量 `.svg`。

## 第三步：多帧边界视觉审计（必须抽检非静态帧）

静态代表帧通过不等于动图全帧无重叠。打包完成后，用 Python Pillow 从 `.webp` 抽取**首帧、中段帧与最极端几何帧**（如夹角 $0^\circ$、小倾角 $5^\circ$、最大方位角旋转帧），用图像读取工具目检确认：
- 扫描线、旋转矢量、滑动数值标签在所有极端状态下均不压线、不越过坐标框；
- 图像四角像素为纯白 `(255, 255, 255)`，分辨率为 2× 真彩（如 `2250 × 1167`）。

## 第四步：前端与双语报告联动更新

1. **前端（`index.html`）**：
   - 图库默认 `<img src="...webp">` 播放 2× 无损真彩动图，底部提供 `WebP / GIF / SVG / PNG` 下载链接；
   - 字体栈严格对齐：`body { font-family: "Times New Roman", SimSun, "宋体", serif; }` 与 `html[lang="en"] body { font-family: "Times New Roman", serif; }`；
   - 单列全宽卡片展示宽幅多联科研图，避免双列压缩导致字体变小。
2. **HTML / PDF 报告**：
   - HTML 报告直接引用纯矢量 `.svg`；
   - PDF 生成脚本按 PNG 真实宽高比动态计算排版高度，禁止写死旧宽高比拉伸图像。
3. **浏览器实机复核**：启动本地预览服务后在浏览器中切换中/英文视图，核验全部 `.webp` 返回 HTTP 200、无控制台报错且肉眼清晰度与页面正文一致。
