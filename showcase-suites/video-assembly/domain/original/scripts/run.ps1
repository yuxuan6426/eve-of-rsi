$ErrorActionPreference = 'Stop'
$entry = Join-Path $PSScriptRoot '../../unit.mjs'
if ($args.Count -gt 0 -and $args[0] -eq 'mix') {
    $mixArgs = @($args | Select-Object -Skip 1)
    & node $entry mix create @mixArgs
} else {
    & node $entry assemble @args
}
exit $LASTEXITCODE
