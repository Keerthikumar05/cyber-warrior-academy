# Code Quest Academy - clean dependency install for Windows (PowerShell)
# Regenerates package-lock.json so it contains native binaries for ALL platforms
# (Windows for local dev, Linux for Vercel), then verifies the result.
#
# Run from the project root:   powershell -ExecutionPolicy Bypass -File .\scripts\windows-clean-install.ps1

$ErrorActionPreference = "Stop"
Set-Location (Join-Path $PSScriptRoot "..")

Write-Host "Node: $(node -v)   npm: $(npm -v)"

if (Test-Path package-lock.json) {
  Copy-Item package-lock.json package-lock.before-regen.json -Force
  Write-Host "Saved previous lockfile as package-lock.before-regen.json"
}
if (Test-Path node_modules) {
  Write-Host "Removing node_modules ..."
  Remove-Item -Recurse -Force node_modules
}
Remove-Item -Force package-lock.json -ErrorAction SilentlyContinue

Write-Host "Installing (this regenerates package-lock.json) ..."
npm install
if ($LASTEXITCODE -ne 0) { throw "npm install failed" }

Write-Host "`nChecking native bindings on disk ..."
$required = @(
  "node_modules\@rolldown\binding-win32-x64-msvc",
  "node_modules\@oxc-parser\binding-win32-x64-msvc"
)
foreach ($p in $required) {
  if (Test-Path $p) { Write-Host "OK   $p" } else { Write-Host "MISSING $p"; $failed = $true }
}

Write-Host "`nChecking lockfile covers Windows + Linux ..."
node scripts/check-lockfile.mjs
if ($LASTEXITCODE -ne 0) { $failed = $true }

if ($failed) { throw "Dependency verification failed - see messages above." }
Write-Host "`nAll good. Commit the regenerated package-lock.json so Vercel (Linux) and Windows share one lockfile."
