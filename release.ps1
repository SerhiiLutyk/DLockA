# Випуск нової версії:  powershell -ExecutionPolicy Bypass -File release.ps1 1.0.1
param([Parameter(Mandatory = $true)][ValidatePattern('^\d+\.\d+\.\d+$')][string]$Version)
$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot

function Invoke-Git {
    git @args
    if ($LASTEXITCODE -ne 0) { throw "git $args завершився з помилкою" }
}

if ((git branch --show-current) -ne 'main') { throw 'Перемкнись на гілку main' }
$path = Join-Path $PSScriptRoot 'src-tauri\tauri.conf.json'
$utf8 = New-Object System.Text.UTF8Encoding($false)
$config = [IO.File]::ReadAllText($path, $utf8)
$config = ([regex]'"version": "[^"]+"').Replace($config, "`"version`": `"$Version`"", 1)
[IO.File]::WriteAllText($path, $config, $utf8)

Invoke-Git add -A
git diff --cached --quiet
if ($LASTEXITCODE -ne 0) { Invoke-Git commit -m "Версія $Version" }
Invoke-Git tag "v$Version"
Invoke-Git push origin main "v$Version"
Write-Host "Готово. Збірка: https://github.com/SerhiiLutyk/DLockA/actions"
