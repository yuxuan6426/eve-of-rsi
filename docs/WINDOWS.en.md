# Windows Quickstart

> [简体中文](WINDOWS.md) · **English**

This walkthrough derives a standalone creator cell (`skills-creat`), packs the `text-report` example cell, and sets up a master heartbeat hub in an isolated temporary sandbox—verifying dual-host thin stubs and cross-process checkpoint resume before touching any real host skills directory.

## Prerequisites

- **Node.js 24+**, **Git**, a configured Git identity (`user.name` / `user.email`), and **PowerShell 7 (`pwsh`)**. The text example uses only the Node.js standard library.
- Run from the root of the cloned `eve-of-rsi` template repository, substituting your actual full harness and model names.
- Run `Get-Command node.exe -All` to inspect available Node binaries and pick a Node 24+ absolute path (some WorkBuddy shells may put an older Node earlier in `PATH`).

## 1. Derive Creator, Text Cell & Heartbeat Hub (Isolated Sandbox)

```powershell
$ascHarness = '<Your Full Harness Name>'
$ascModel = '<Your Full Model Name>'
$ascNode = 'C:\Program Files\nodejs\node.exe'
& $ascNode --version
git --version

$demo = Join-Path ([IO.Path]::GetTempPath()) ('ASC-Quickstart-' + [guid]::NewGuid())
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

`audit` should return `ok: true`, two registered host stubs, and two passed domain checks. Both ultra-thin `SKILL.md` stubs (1 instruction line, 7 lines / ~200 bytes total with frontmatter & owner tag) point directly to the cell's `GUIDE.md`.

If your host execution policy restricts `.ps1` scripts, invoke `& $ascNode (Join-Path $suite 'asc.mjs') <command ...>` directly. Set `ASC_GIT` or `ASC_NODE` to pin explicit executable paths when needed.

## 2. Pause at Checkpoint & Resume Across Processes

```powershell
New-Item -ItemType Directory -Path $project | Out-Null
Set-Content -LiteralPath (Join-Path $project 'input.txt') -Encoding utf8 -Value @('甲', '', '乙')
$task = @('--project', $project, '--task', 'count')
& $asc plan @task --goal 'Verify UTF-8 text counts' --input input.txt --output result.json
& $asc run @task --until normalize
& $asc status @task
```

The task status is now `checkpoint` with `next: "count"`. Resume from the same or a separate terminal (after restoring `$asc` and `$task`):

```powershell
& $asc resume @task
$recordPath = Join-Path $project '.asc/tasks/count/task.json'
$record = Get-Content -Raw -LiteralPath $recordPath | ConvertFrom-Json
$resultPath = Join-Path $project 'result.json'
$result = Get-Content -Raw -LiteralPath $resultPath | ConvertFrom-Json
$actualHash = (Get-FileHash -LiteralPath $resultPath -Algorithm SHA256).Hash.ToLowerInvariant()
if ($record.status -ne 'delivered' -or $result.lines -ne 2 -or $result.characters -ne 2 -or
    $record.result.sha256 -ne $actualHash) {
    throw 'Delivery status, payload, or SHA-256 mismatch'
}
Get-Content -LiteralPath $resultPath
$actualHash
```

Expected output is `{"lines":2,"characters":2}`. Calling `resume` again idempotently re-verifies the delivered receipt. You can also freeze this output and replay against an independent clone with [check-suite.mjs](../check-suite.mjs).

## 3. Production Binding (Codex, Antigravity & WorkBuddy)

> **Permanent Root Rule**: Before binding any real host skills directory, deploy your long-lived ASC workspace into a **fixed permanent root** (Windows recommended: `D:\ASC` or `%USERPROFILE%\ASC`)—never inside a temp folder, `outputs/`, or date-stamped chat session folder.

- **Codex & Google Antigravity** share `%USERPROFILE%\.agents\skills` natively—bind each cell **once** there after checking for collisions across discovery roots (`~/.agents/skills` and `~/.codex/skills`).
- **WorkBuddy** discovers `%USERPROFILE%\.workbuddy\skills` on standard Windows setups.
- After running `bind --host <host-skills-root>` and `audit`, open a fresh session in your harness and test an isolated project task (`plan` → `run --until normalize` → separate-session `status` & `resume`).
- To migrate to a new machine, copy your project folder and clone each cell's standalone Git repo, run `pulse`, and re-bind your host skills root.
