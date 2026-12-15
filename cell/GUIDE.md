# ASC 2 套件

首次加载本技能时，先读 [ASC 运行说明](ASC-RUN.md)，再读 [领域用法](domain/guide.md) 和 [OKF 索引](domain/okf/index.md)。运行说明适用于标准流程和自建脚本。使用 Windows 时从业务项目执行以下命令，将变量改为本套件入口的绝对路径。

~~~powershell
$asc = 'D:\path\to\suite\asc.ps1'
& $asc pulse
& $asc plan --project . --task demo --goal "任务目标" --input input.txt --output result.json
& $asc run --project . --task demo
& $asc status --project . --task demo
& $asc resume --project . --task demo
~~~

新套件或尚未初始化的副本先运行 `pulse` 并核对领域验收。Windows 启动器使用本机 Node.js 24+ 和 Git，可以用 `ASC_NODE`、`ASC_GIT` 指定绝对路径。其他宿主使用满足同样版本要求的 `node <suite>/asc.mjs`。若宿主的脚本执行策略限制 `asc.ps1`，用已验证的 Node 绝对路径直接执行 `asc.mjs`，例如 `& 'C:\Program Files\nodejs\node.exe' 'D:\path\to\suite\asc.mjs' pulse`。Git 需可通过 PATH 找到，或通过 `ASC_GIT` 指定。领域工具需要满足本套件的环境声明。

通用任务使用项目内的相对输入、输出路径。选择新任务名和新输出路径。中断后核对项目的 `.asc/tasks/<task>/task.json`。若套件升级后提示版本变化，在独立副本检出记录里的原提交，运行 `pulse` 后用该副本接续。成功以 `delivered`、产物内容和 SHA-256 为准。

验收后按运行说明检查是否有新经验。使用 `& $asc learn --file <json>` 写入套件的 OKF。维护时读 [自修复入口](repair/SKILL.md)。
