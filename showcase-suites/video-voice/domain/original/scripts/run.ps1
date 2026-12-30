$ErrorActionPreference = 'Stop'
& node (Join-Path $PSScriptRoot '../../unit.mjs') voice @args
exit $LASTEXITCODE
