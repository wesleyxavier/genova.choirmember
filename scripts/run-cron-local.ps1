# Calls the local maintenance cron routes in sequence (Route A heartbeat, Route B cleanup).
# Usage:
#   .\scripts\run-cron-local.ps1 -BaseUrl "http://localhost:3001" -CronSecret "local-dev-cron-secret"
param(
  [string]$BaseUrl = "http://localhost:3001",
  [string]$CronSecret = $env:CRON_SECRET
)

$ErrorActionPreference = "Stop"

if (-not $CronSecret) {
  Write-Error "Provide -CronSecret or set CRON_SECRET environment variable."
  exit 1
}

$base = $BaseUrl.TrimEnd("/")
$headers = @{ Authorization = "Bearer $CronSecret" }

Write-Host "Calling POST $base/api/cron/heartbeat ..."
$hb = Invoke-RestMethod -Method Post -Uri "$base/api/cron/heartbeat" -Headers $headers -ContentType "application/json" -Body "{}"
Write-Host ($hb | ConvertTo-Json -Compress)

Write-Host "Calling POST $base/api/cron/cleanup ..."
$cl = Invoke-RestMethod -Method Post -Uri "$base/api/cron/cleanup" -Headers $headers -ContentType "application/json" -Body "{}"
Write-Host ($cl | ConvertTo-Json -Compress)
