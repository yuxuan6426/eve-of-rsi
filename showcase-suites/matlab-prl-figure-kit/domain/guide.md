# MATLAB PRL 科研成图

绘图变量、字体和导出约定见 [中英文领域资料](references/zh-CN/index.md)及 [MATLAB 示例](matlab/prl_demo.m)。在项目中指定输出目录，必要时先运行样式门禁。

    node <suite>/domain/scripts/audit-matlab-prl.mjs <项目脚本.m>

首次克隆运行 node asc.mjs pulse，从已校验的分发包重建 Python 3.14 的 WebP 环境。MATLAB 可执行程序复用本机安装。在项目目录生成中英两套参考 PNG 与 SVG。有动图需求时追加 --animate，调用同一绘图函数生成 WebP 与 GIF。

    node <suite>/domain/figure-demo.mjs --output figures
    node <suite>/domain/figure-demo.mjs --output figures --animate

在 MATLAB 中直接调用时，将套件的 domain/matlab 加入路径。PNG 和 SVG 核对数据、尺寸和字体，动画核对帧、时长和像素。

领域资料的旧版安装与心跳示例用于理解原能力。宿主入口、巡检和任务接续按 [ASC 套件入口](../GUIDE.md) 操作。既有领域知识及增长账本仍由本套件的持久区管理。
