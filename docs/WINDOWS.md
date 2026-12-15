# Windows 快速开始

> **简体中文** · [English](WINDOWS.en.md)

这个示例从母版生成独立封装器、文本统计套件和心跳。在临时目录验证两个宿主入口，并把一项任务从检查点推进到交付。运行真实宿主会话前，先用临时目录确认入口和套件行为。

## 前提

- Node.js 24+、Git 和已配置的 Git 提交身份。执行脚本使用 PowerShell 7。文本示例只用 Node 标准库。
- 在克隆后的母版根目录执行。用实际执行环境和完整模型名替换示例中的两项署名。
- 用 `Get-Command node.exe -All` 查看工具来源，再选定合格的 Node 绝对路径。WorkBuddy 的 PATH 可能优先命中旧版 Node。

## 生成套件和心跳

```powershell
$ascHarness = '<实际 Harness>'
$ascModel = '<实际完整模型名>'
$ascNode = 'C:\Program Files\nodejs\node.exe'
& $ascNode --version
git --version

$demo = Join-Path ([IO.Path]::GetTempPath()) ('ASC 快速开始 ' + [guid]::NewGuid())
$creator = Join-Path $demo 'skills-creat'
$hub = Join-Path $demo 'heartbeat'
$suite = Join-Path $demo 'text-report'
$project = Join-Path $demo 'project'
$actor = @('--harness', $ascHarness, '--model', $ascModel)

& $ascNode ./create.mjs creator --out $creator @actor
& $ascNode ./create.mjs hub --out $hub @actor
$creatorAsc = Join-Path $creator 'asc.ps1'
& $creatorAsc pack --source (Join-Path $creator 'example') --out $suite @actor

$asc = Join-Path $suite 'asc.ps1'
& $asc bind --host (Join-Path $demo 'trial-codex')
& $asc bind --host (Join-Path $demo 'trial-workbuddy')
& $asc audit

$heartbeat = Join-Path $hub 'heartbeat.mjs'
& $ascNode $heartbeat register --suite $suite
& $ascNode $heartbeat run

Get-Content -LiteralPath (Join-Path $demo 'trial-codex/text-report/SKILL.md')
Get-Content -LiteralPath (Join-Path $demo 'trial-workbuddy/text-report/SKILL.md')
```

`audit` 应返回 `ok:true`、两条宿主登记与两个领域检查名。两个入口均指向生成目录的 `GUIDE.md`。指南再指向 `ASC-RUN.md`、领域说明和 OKF。演示文件通过 `$demo` 定位。

在允许脚本运行的 PowerShell 中调用 `asc.ps1`。若宿主策略限制脚本，直接用 `& $ascNode (Join-Path $suite 'asc.mjs') <命令及参数>`，首次封装时将 `$suite` 换成 `$creator`。启动器和 CLI 支持以 `ASC_GIT` 指定 Git 的绝对路径。需要显式选择启动器使用的 Node 时设置 `ASC_NODE`。

## 交付并核对结果

```powershell
New-Item -ItemType Directory -Path $project | Out-Null
Set-Content -LiteralPath (Join-Path $project 'input.txt') -Encoding utf8 -Value @('甲', '', '乙')
$task = @('--project', $project, '--task', 'count')
& $asc plan @task --goal '核对文本' --input input.txt --output result.json
& $asc run @task --until normalize
& $asc status @task
```

此时任务状态为 `checkpoint`，下一步为 `count`。继续执行下列命令。也可在另一终端重新设置 `$asc` 与 `$task` 后执行。

```powershell
& $asc resume @task
$recordPath = Join-Path $project '.asc/tasks/count/task.json'
$record = Get-Content -Raw -LiteralPath $recordPath | ConvertFrom-Json
$resultPath = Join-Path $project 'result.json'
$result = Get-Content -Raw -LiteralPath $resultPath | ConvertFrom-Json
$actualHash = (Get-FileHash -LiteralPath $resultPath -Algorithm SHA256).Hash.ToLowerInvariant()
if ($record.status -ne 'delivered' -or $result.lines -ne 2 -or $result.characters -ne 2 -or
    $record.result.sha256 -ne $actualHash) {
    throw '交付状态、文本结果或 SHA-256 不一致'
}
Get-Content -LiteralPath $resultPath
$actualHash
```

期望结果为 `{"lines":2,"characters":2}`。在相同任务上再次调用 `resume` 可重新校验交付的文件。冻结这次结果后，还可以用 [check-suite.mjs](../check-suite.mjs) 在独立克隆中复验。

## 接入实际的 WorkBuddy 和 Codex

把临时宿主父目录替换为各宿主实际扫描的技能父目录。Windows 实测机使用用户目录下的 `.workbuddy/skills` 和 `.codex/skills`。自定义配置、版本及工作区可能使用不同位置。可用已被宿主发现的技能反查实际父目录。

对两边各运行一次 `bind --host <技能父目录>`，再运行 `audit`。在相应宿主中新开会话，调用 `text-report` 处理独立业务项目中的输入，核对宿主读到的指南和 ASC 运行说明。如需验证跨会话接续，在第一个会话停到 `normalize` 检查点，再用另一会话从同一项目执行 `status` 和 `resume`。宿主已存在同名技能时，先核对该技能的归属和现有业务，再选择独立试用目录进行隔离验证后切换。

将任务从一台设备移到另一台时，带上业务项目和独立套件的 Git 历史。安装所需依赖，运行 `pulse`，并在新设备重新绑定技能父目录。接续前核对任务记录中的套件与环境版本。
