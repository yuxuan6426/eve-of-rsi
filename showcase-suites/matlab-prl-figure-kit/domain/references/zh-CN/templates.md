# MATLAB PRL 模板与避坑速查（`prl_fig_kit`）

## 一、 核心初始化模板

```matlab
kit = prl_fig_kit();
C = kit.C; SYM = kit.SYM;
tr = @(zh, en) kit.fmtText(zh, en, lang);

fig = kit.initFigure(1080, 560);
cleanup = onCleanup(@() close(fig));

kit.addHeader(fig, tr('主标题示例 (1 T)', 'Main Title Example (1 T)'));
state = kit.addStateLine(fig, '');
kit.addFooter(fig, tr('纯黑底部说明脚注。', 'Pure-black bottom footnote.'));

ax = axes(fig, 'Position', [0.095 0.175 0.865 0.580]);
kit.styleAxes(ax);
```

## 二、 五类高频图型布局要点

1. **双联曲线图（归一化 + 对数绝对值）**：
   - 左图 `ylim` 上留 20% 空白放白底黑框引出线；
   - 右图对数纵轴底部预留 2–3 个数量级空白带放 2×2 封闭图例框，并限制活动扫描竖线止于图例框上方。
2. **对数竞争相图（Regime Map）**：
   - 去掉大面积半透明底块，保持纯白底 + 海军蓝粗虚线主边界 + 极淡主网格；
   - 竖向特征参考线（如热速度、电子速度）标签使用 `Clipping = 'off'` 放在**顶轴框外上方**，彻底避免竖线切字；
   - 区域名称框锁定在等力线扫不到的固定角落（左上/右下）。
3. **分组对数水平棒糖图（Lollipop）**：
   - 右侧 `XLim` 至少留出 2.5 个数量级空白放直接数值读数与白底黑框分组标签；
   - 动图保留静态峰值空心圆，动态实心点沿水平线滑动。
4. **3D 自由轨迹多联图**：
   - 三联画幅严格等高对齐，外场方向箭头 $\mathbf{B}$ 放在轨迹包络体外侧独立空域；
   - 共享图例采用白底黑框水平条居中置于三联图下方与脚注之间。
5. **动态避让左轴的共享对数对比图**：
   - 当活动数据点贴近左轴（如 `val < 2.2e-17`）时，动态将数值标签 `HorizontalAlignment` 切换为 `'left'` 并右移至 `val * 1.45`，防止裁切左轴线。

## 三、 MATLAB R2021b 实测必避坑清单

| 坑点 | 表现 | 根治做法 |
| --- | --- | --- |
| `\varepsilon` 语法 | TeX 解析失败，整段文字回退为原始 `{\fontname{...}}` | 一律用 `\epsilon` |
| `sprintf` 二次转义 `\times` | 渲染出 `1.60 imes 10^{-17}` | 一律用 `char(215)`（`kit.SYM.times`） |
| 嵌套调用 `fmtText` | `宋体` 二字被再次包裹导致乱码方框 | 先拼接原始中文字符串，只在最后调用一次 `fmtText`（`prl_fig_kit` 亦内置防重入守卫） |
| Unicode 负号/上标在 SimSun 缺字 | 出现空白缺口（如 `10   倍`、`红   e`） | 用 Times New Roman 渲染 `char(8722)`（`−`）与 TeX 上标 `10^{8}` |
| `ax.Layer = 'top'` 叠加色块 | 网格线切过正文与散点 | PRL 规范不铺大块背景色，保持默认 `ax.Layer = 'bottom'` |
| 持久 MATLAB 会话缓存函数 | 改完 `.m` 后导出图像毫无变化 | 每次运行前执行 `clear functions; rehash;` |
| 256 色 GIF 量化毁字 | 网页端宋体细横画发虚、发灰 | `-r200 -painters` 导真彩帧 + `pack_animation.py` 打包无损 WebP |
