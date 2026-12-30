$env:PYTHONUTF8 = "1"
& python -B (Join-Path $PSScriptRoot "media.py") @args
exit $LASTEXITCODE
