# 依赖与资料

版本 0.5.0-dev.1。本项目已有动点 P 与螺旋落点的程序化绘制源经改造纳入套件。examples/rotor.sculta 是按教学尺寸建立的示例，rotor.json 包含由 Sculta 0.4.7 生成的网格数据。套件可直接读取二进制 STL。声音模块包含程序化动效及混音逻辑。项目专用音频和题目素材留在各自工程。

宿主提供 Node.js、Git、Playwright、Chromium、FFmpeg、FFprobe 和系统字体。按功能调用 MATLAB、Poppler 和 Conda Python。套件源码未打包这些软件、第三方字体或本机账号配置。版本与用途见 operations.md。当前开发版用于本机验证，外部分发前另行核查所选构建和素材许可。
