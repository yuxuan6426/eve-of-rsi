---
{"type":"procedure","title":"离线三维预览与交付验收"}
---

# 离线预览

以最终交付的 GLB 为唯一几何输入。检查 GLB 头、内嵌资源和 Three.js 固定包摘要，再把模型、展示配置、样式和脚本嵌入同一个 HTML。项目内容以 Base64 传递，名字和说明用 textContent 显示。禁止自动加载外部依赖。最终路径发布并校验后再请求 Windows 打开。回执 requested 表示已交给系统，skipped 表示本次静默，open_failed 时保留文件并反馈路径。需要验证显示效果时，检查浏览器真实窗口或从本地页面读回并截图。

按网格节点生成零件列表。尺寸使用初始姿态的世界包围盒。Sculta 的 GLB 使用米和 Y-up，查看器按原 Z-up 方向还原为毫米。静态模型绕竖轴观察，动画 GLB 播放自带剪辑。多零件可按中心分散或沿坐标轴排列。分解图是观察辅助，不保证装拆可行性。对外观、运动或装配有专门要求时，以设计和验证过的模型为准。单个扁平网格无法可靠还原零件语义。

## 回归与恢复

1. 用单件和异形装配体分别执行 build。测试加 --no-open。检查同名 HTML、原 GLB 哈希、尺寸、列表、单件 STL 和透明 PNG。页面断网可用。动画另以含剪辑的 GLB 验证。
2. 用新任务验收 plan / run / resume。只在首次交付请求打开，重复恢复仅验证哈希。测试项目与套件不能相互包含。后台巡检无弹窗。
3. 手工调用 node domain/web/smoke.cjs <HTML> [预期网格数]，使用本机固定 Playwright Chromium。视口和截图按任务需要另验。发生外部资源或解码器错误时，导出无压缩且资源内嵌的 GLB。已有同名不同内容的 HTML 需换路径，避免覆盖。
4. domain/web/vendor.js 随源码交付，内含 Three.js MIT 许可。重建依赖时在工作目录安装 vendor.json 固定的 three 和 esbuild，NODE_PATH 指向该目录的 node_modules，再执行 node domain/web/compile.cjs。复核差异后再纳入版本。正常建模无需 npm、联网或服务进程。
