param([switch]$Install)

$ErrorActionPreference = 'Stop'
$name = 'ASC-Workspace-Heartbeat'
$workspace = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
$script = Join-Path $PSScriptRoot 'run-heartbeat.ps1'
$arguments = '-NoProfile -NonInteractive -WindowStyle Hidden -File "' + $script + '"'
$existing = Get-ScheduledTask -TaskName $name -TaskPath '\' -ErrorAction SilentlyContinue
if (-not $Install) {
    if ($existing) {
        $info = Get-ScheduledTaskInfo -InputObject $existing
        [pscustomobject]@{name=$name; state=[string]$existing.State; lastResult=$info.LastTaskResult; nextRun=$info.NextRunTime}
    } else {
        [pscustomobject]@{name=$name; state='absent'}
    }
    return
}

$pwsh = Join-Path $env:SystemRoot 'System32\WindowsPowerShell\v1.0\powershell.exe'
$action = New-ScheduledTaskAction -Execute $pwsh -Argument $arguments -WorkingDirectory $workspace
if ($existing) {
    if (@($existing.Actions).Count -ne 1 -or $existing.Actions[0].Arguments -ne $arguments -or
        $existing.Actions[0].WorkingDirectory -ne $workspace) {
        throw "The task name is in use by a different action: $name"
    }
    if ($existing.Actions[0].Execute -ne $pwsh) {
        Set-ScheduledTask -TaskName $name -TaskPath '\' -Action $action | Out-Null
    }
    & $PSCommandPath
    return
}

$user = [Security.Principal.WindowsIdentity]::GetCurrent().Name
$logon = New-ScheduledTaskTrigger -AtLogOn -User $user
$periodic = New-ScheduledTaskTrigger -Once -At (Get-Date).AddMinutes(5) -RepetitionInterval (New-TimeSpan -Hours 1)
$settings = New-ScheduledTaskSettingsSet -StartWhenAvailable -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -MultipleInstances IgnoreNew -ExecutionTimeLimit (New-TimeSpan -Minutes 30)
$principal = New-ScheduledTaskPrincipal -UserId $user -LogonType Interactive -RunLevel Limited
Register-ScheduledTask -TaskName $name -TaskPath '\' -Action $action -Trigger @($logon, $periodic) -Settings $settings -Principal $principal | Out-Null
& $PSCommandPath
