# 安装与复验

0.2 支持时间采样、连续变速和自编镜头。旧工程默认单次采样。保留未交付项目对应的 Git 提交，跨版本续跑时在独立克隆中检出任务记录的提交，重新执行 pulse。早于 0.2 的工程如需使用新功能，使用新的任务名与输出。验收命令会覆盖相邻采样的合成像素、静态区域、单调性、端点和交互播放。

本机使用 Node 24、Git、Playwright 1.63.0-alpha-2026-08-31、Chromium 153（revision 1243）、FFmpeg / FFprobe 8.1.2、宋体与 Times New Roman。JS 使用 Node 标准库及宿主约定的 Playwright。Windows 固定根 C:/ProgramData/PlaywrightRuntime 与 C:/ProgramData/ms-playwright。只读复用固定 Chromium，保持 PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1。缺失或版本不匹配时报告实际路径和版本并停止相应渲染。运行时路径覆盖 PHYSANIM_PLAYWRIGHT_RUNTIME 与 PLAYWRIGHT_BROWSERS_PATH 应指向宿主已批准的位置。

最小动画链路使用 Node、固定浏览器和视频工具。FFmpeg 与 FFprobe 取 PATH，可显式设 PHYSANIM_FFMPEG、PHYSANIM_FFPROBE。可选能力分别使用本机 MATLAB R2021b，Conda Python 3.14 标准库读取 Office，Poppler 提取 PDF。路径可用 PHYSANIM_PYTHON、PHYSANIM_PDFTOTEXT、PHYSANIM_PDFTOPPM 定位。字体用于系统渲染，字体和工具二进制保留在宿主。示例及依赖记录见 NOTICE.md。

独立 Git 克隆完成后在其根目录执行以下命令。保留 Git 目录。设置 PHYSANIM_MATLAB_TEST=1 可增加 MATLAB 实测。

~~~bash
node asc.mjs pulse
node asc.mjs audit
node domain/cli.mjs doctor
node --test domain/*.test.mjs
~~~

从套件之外的项目调用。plan 记录输入与套件版本，run 可用 --until normalize、solve 或 render。校验通过才交付，resume 会检查输入和已有阶段的摘要。重启后先 status，已交付任务用 resume 核验结果指纹。工程、源码或运行环境发生变化时另建任务，或恢复记录版本。当前版规则由套件提交和工程参数确定。变更规则语义须先增加适配器校验与测试。

MCP 是可选的本地 stdio 入口。用 node <套件>/domain/mcp.mjs <绝对项目目录> 启动，支持 initialize、tools/list 和 tools/call。工具为 physanim_doctor、physanim_example、physanim_solve、physanim_render、physanim_soundplan、physanim_mix、physanim_verify_sound，接收内联工程和项目内相对路径。工具不会注册到其他宿主。长视频以 CLI 与 ASC 为主。只对可信用户开放本地 stdio。

0.5 新增声音制作和 ASC 媒体快照。见 [声音制作](sound.md)。新宿主先验证本机 Node、Git、FFmpeg 和 FFprobe，再在独立项目测试真实有声 MP4。Chromium 用于从场景绘制画面。原有任务如要从旧检查点续跑，请使用该任务记录的原版本。

验收时用新目录和独立克隆。先实际导出短片，复核像素、时长、帧数和关键画面，再运行正式材料。verify 对单个视频、静帧或 HTML 做媒体复检；传入 bundle 目录会检查文件指纹、媒体维度、帧数和求解答案。只打开自己生成或已确认可信的 HTML。有关阶段与产物清单，以所在用户项目为准。
