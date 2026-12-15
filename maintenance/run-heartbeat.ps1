$ErrorActionPreference = 'Stop'
$workspace = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
$state = Join-Path $workspace '.local'
[IO.Directory]::CreateDirectory($state) | Out-Null
$output = & node (Join-Path $workspace 'heartbeat.mjs') tick
$status = $LASTEXITCODE
$receipt = @{
    time = [DateTimeOffset]::UtcNow.ToString('o')
    exitCode = $status
    result = $output | ConvertFrom-Json
}
$target = Join-Path $state 'heartbeat-scheduled.json'
$stage = Join-Path $state ("heartbeat-" + [Guid]::NewGuid().ToString('N') + '.tmp')
$previous = $stage + '.previous'
try {
    [IO.File]::WriteAllText($stage, ($receipt | ConvertTo-Json -Depth 20 -Compress))
    if (Test-Path -LiteralPath $target) {
        [IO.File]::Replace($stage, $target, $previous)
    } else {
        [IO.File]::Move($stage, $target)
    }
} finally {
    if (Test-Path -LiteralPath $stage) { Remove-Item -LiteralPath $stage }
    if (Test-Path -LiteralPath $previous) { Remove-Item -LiteralPath $previous }
}
exit $status
