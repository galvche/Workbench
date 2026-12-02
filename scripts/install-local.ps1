param(
  [string]$TargetDir = "$env:USERPROFILE\.vscode\extensions\local.antigravity-workspace-launcher-0.1.1"
)

$ErrorActionPreference = "Stop"
$ProjectRoot = Split-Path -Parent $PSScriptRoot

if (Test-Path $TargetDir) {
  Remove-Item -Recurse -Force $TargetDir
}

New-Item -ItemType Directory -Path $TargetDir -Force | Out-Null
Copy-Item -Path (Join-Path $ProjectRoot "package.json") -Destination $TargetDir
Copy-Item -Path (Join-Path $ProjectRoot "src") -Destination $TargetDir -Recurse
Copy-Item -Path (Join-Path $ProjectRoot "media") -Destination $TargetDir -Recurse
Copy-Item -Path (Join-Path $ProjectRoot "themes") -Destination $TargetDir -Recurse

Write-Host "Extensión instalada en: $TargetDir" -ForegroundColor Green
Write-Host "Reinicia o recarga VS Code (Ctrl+Shift+P -> Developer: Reload Window) para activarla." -ForegroundColor Cyan
