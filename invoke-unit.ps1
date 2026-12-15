param(
    [Parameter(Mandatory)][string]$Skill,
    [Parameter(Mandatory)][string]$Tool,
    [Parameter(Mandatory)][string]$Job,
    [string[]]$ToolArgs = @()
)

$ErrorActionPreference = 'Stop'
if ($Skill -cnotmatch '^[a-z0-9]+(-[a-z0-9]+)*$' -or $Job -cnotmatch '^[A-Za-z0-9][A-Za-z0-9_.-]{0,63}$' -or $Job.EndsWith('.')) {
    throw 'Supply an ASC suite name and a job identifier.'
}
$registry = Get-Content -LiteralPath (Join-Path $PSScriptRoot 'registry.json') -Raw | ConvertFrom-Json
$entry = @($registry.suites | Where-Object { $_.name -ceq $Skill })
if ($entry.Count -ne 1 -or $entry[0].path -cne "suites/$Skill") {
    throw "Suite is not registered: $Skill"
}
$suite = Join-Path $PSScriptRoot "suites/$Skill"
$launcher = Join-Path $suite 'domain/unit.mjs'
if (-not (Test-Path -LiteralPath $launcher -PathType Leaf)) {
    throw "Suite has no unit CLI: $Skill"
}

$work = Join-Path $suite ".local/jobs/$Job"
[IO.Directory]::CreateDirectory($work) | Out-Null
Push-Location -LiteralPath $work
try {
    & node $launcher $Tool @ToolArgs
    $code = $LASTEXITCODE
} finally {
    Pop-Location
}
exit $code
