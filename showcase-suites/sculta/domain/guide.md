# Sculta 三维建模

接收物体描述、参考尺寸、用途与交付格式。按用户给出的尺寸建立参数表，缺失的尺寸在预览里标注为假设。先决定坐标原点、装配关系和尺寸单位。默认毫米，Z 轴向上。将可复用的尺寸写成变量，用英文名称命名实体，先建主体，再切孔、倒角和赋材质。面向几何建模和预览，动画、骨骼和复杂材质需交给后续制作工具。

## 工作流程

1. 在用户项目建立 UTF-8 的 `.sculta` 文件，参考 [阶梯法兰](flange.sculta)。语法随版本变化，用套件内 `.local/runtime/sculta.exe spec` 核对。脚本注释用 #。支持多实体，批量交付自动启用 --scene，构造辅助体用下划线开头的局部变量。
2. 交互迭代可调用 Codex 的 sculta MCP。eval 的 code 先写 `units("mm")`，再写实体定义，保持 strict=true。用 inspect 检查实体，用 tx 保存或回退试验，用 export 导出到用户项目的新路径。MCP 会话有状态，最终脚本应能从空会话完整重建。没有 MCP 时直接走下方命令。
3. 将最终脚本交给固定入口，从用户项目执行，参数依次为源文件和全新交付目录。按实际套件位置替换下例中的根路径。

~~~bash
suite=D:/ASC/suites/sculta
node "$suite/domain/engine.mjs" build "$suite/domain/flange.sculta" outputs/flange --size 1200
~~~

产出同名源文件、GLB、STL、等轴 PNG、四视图 PNG、三视图 SVG、检查 JSON 与可离线打开的 HTML 预览。自动读回两个模型，核对尺寸、体积、水密性、非流形和退化面。脚本在 --no-fs 下执行。用图像工具查看两张预览，逐项比较需求和报告，对孔径、壁厚、配合间隙等关键特征另行核对。多实体水密不等同于融合实体，打印前检查相交和连通性。修订用新目录。交付时链接模型和源文件，报告尺寸、假设和未验证项。

## 网页预览是建模的默认收尾步骤

每次建模完成，默认生成与最终 GLB 对应的离线 Three.js 单文件网页并在本机默认浏览器打开。无需再次询问。build 已自动执行，成功后不要额外重复打开。根据模型自适应，项目特有的尺寸、结构、分组和运动参数放在项目里。多模型任务优先展示最终总装，单件和中间迭代可用 --no-open 避免批量弹窗。用户明确要求静默、只生成指定格式时遵从用户选择。

- 使用上面的 build 命令即可。在模型名不直观时加 `--title "模型名称"`。设计假设用 `--note "说明"`。可在源码内添加 `# @label PartName 中文名称`，build 会用别名展示该网格。无别名时使用 GLB 节点名。
- 通过 MCP、脚本或其他方式导出最终 GLB 时，务必在最终导出后执行下面的 preview 命令。已有 GLB 只需执行这一条。默认生成同目录同名 HTML，已有不同内容时用 --output 选择新文件。动画或特殊合成版本优先使用最终的、带实际运动数据的 GLB。
- 静态模型提供自转观察。动画模型提供原始剪辑、进度和倍速。多网格显示装配与爆炸视图、显隐和单独查看。普通刚性网格可以从初始姿态导出毫米 STL。保留模型的材质与坐标，检查网格合并后的语义是否符合设计。分解只作示意。不要臆造机械传动关系。
- 交付时链接 HTML、源文件、模型和必要检查结果。检查命令返回的 preview 和 browser。网页生成失败要排查并重试。打开失败时保留已验证的 HTML，重试系统打开并说明仍存在的限制。浏览器需支持 WebGL 2。网页默认只在本机使用，不上传和发布。

~~~bash
node "$suite/domain/engine.mjs" preview outputs/model.glb
node "$suite/domain/engine.mjs" preview outputs/model.glb --output outputs/model-v2.html --title "模型预览" --no-open
~~~

通用 ASC plan 以 .sculta 为输入，--output 指向新 .glb。run 或 resume 在首次交付 GLB 时同步生成和打开同名 HTML，回执包含两个文件的哈希。已交付任务的重复恢复、检查点和巡检不会弹窗。静默使用 build / preview 的 --no-open，或 run / resume 的 --open false，或仅对子进程设置 SCULTA_NO_OPEN=1。查看 [预览验收与恢复](okf/preview.md)。


需要转换已有网格时先按授权范围核对输入格式，用本机 CLI help 和 [格式文档](https://github.com/wrong-nebula/sculta/blob/v0.4.7/docs/reference/language-and-formats.md) 确认。读取 .blend 另需 Blender。

## 安装和恢复

Windows x64、Git、Node 24+、Conda、curl.exe 与 Windows tar.exe。干净克隆到最终路径后在套件内运行 `node asc.mjs pulse`，再运行 `node asc.mjs audit`。安装器从 [官方 v0.4.7](https://github.com/wrong-nebula/sculta/releases/tag/v0.4.7) 取 CLI 和 stdio MCP，校验归档与文件哈希，可用 SCULTA_ARCHIVE 指定已下载的原包。Conda 按 SHA-256 显式锁复制到 .local/conda/sculta，无需激活。环境迁移时在新路径重建，不搬旧前缀。缺失时可单独执行 `node domain/engine.mjs setup`。若锁不符，先保留原环境并查清差异。打包临时目录可用 SCULTA_BUILD_PREFIX 指向已按同一锁创建的验收前缀，正式目录只用自己的环境。

Codex 入口由 ASC bind 管理。MCP 通过 `codex mcp add sculta -- D:/ASC/suites/sculta/.local/runtime/sculta-mcp.exe` 注册，先查重。新会话验证 eval、inspect、tx、export。卸载 MCP 用 `codex mcp remove sculta`，不会移除 Skill 和模型。

