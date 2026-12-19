# Sobe o app (API Axum + SPA) em http://localhost:3001 com MongoDB proprio, so em Docker.
#
# Uso:
#   .\scripts\docker-up.ps1 -EnvFile "C:\caminho\apps\web\.env.local"
#   .\scripts\docker-up.ps1            # sem arquivo: usa defaults e gera SESSION_SECRET
#   .\scripts\docker-up.ps1 -Down      # para a stack (mantem o volume do Mongo)
#   .\scripts\docker-up.ps1 -Down -Purge   # para e APAGA o volume do Mongo
#
# O arquivo -EnvFile e lido pelo proprio "docker compose", nao por este script.
# Este script nunca imprime o conteudo do arquivo.
param(
  [string]$EnvFile = "",
  [switch]$Down,
  [switch]$Purge,
  [switch]$NoBuild,
  [switch]$E2E   # publica o Mongo da stack em 127.0.0.1:27018 (banco choirmember_e2e) para os specs
)

$ErrorActionPreference = "Stop"
Set-Location (Split-Path $PSScriptRoot -Parent)

$compose = @("compose", "-f", "docker/compose.app.yml")
if ($E2E) { $compose += @("-f", "docker/compose.e2e.yml") }

if ($Down) {
  if ($Purge) { docker @compose down -v } else { docker @compose down }
  exit $LASTEXITCODE
}

if ($EnvFile -ne "") {
  if (-not (Test-Path -LiteralPath $EnvFile)) {
    Write-Error "EnvFile nao encontrado: $EnvFile"
    exit 1
  }
  $compose += @("--env-file", (Resolve-Path -LiteralPath $EnvFile).Path)
} elseif (-not $env:SESSION_SECRET) {
  $bytes = New-Object byte[] 48
  [System.Security.Cryptography.RandomNumberGenerator]::Fill($bytes)
  $env:SESSION_SECRET = ([Convert]::ToBase64String($bytes) -replace '[^A-Za-z0-9]', '')
  Write-Host "Sem -EnvFile: SESSION_SECRET aleatorio gerado so para esta execucao."
}

$up = @("up", "-d")
if (-not $NoBuild) { $up += "--build" }

docker @compose @up
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

Write-Host ""
Write-Host "App:   http://localhost:3001"
Write-Host "Logs:  docker compose -f docker/compose.app.yml logs -f app"
Write-Host "Parar: .\scripts\docker-up.ps1 -Down"
