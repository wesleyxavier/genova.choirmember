param(
    [switch]$SyncSecrets,
    [string]$EnvFile = "apps/web/.env"
)

$ErrorActionPreference = "Stop"

$flyCmd = Get-Command flyctl -ErrorAction SilentlyContinue
if (-not $flyCmd) {
    $flyCmd = Get-Command fly -ErrorAction SilentlyContinue
}
if (-not $flyCmd) {
    Write-Error "Neither 'flyctl' nor 'fly' was found in PATH. Install Fly CLI before running this script."
    exit 1
}

$flyBin = $flyCmd.Source
$appName = "web-radiant-sunbeam-7663"

if ($SyncSecrets) {
    if (-not (Test-Path -LiteralPath $EnvFile)) {
        Write-Error "Env file not found: $EnvFile"
        exit 1
    }

    $secretLines = Get-Content -LiteralPath $EnvFile | Where-Object {
        $trimmed = $_.Trim()
        $trimmed -ne "" -and -not $trimmed.StartsWith("#") -and $trimmed -match "^[A-Za-z_][A-Za-z0-9_]*="
    }

    if ($secretLines.Count -gt 0) {
        Write-Host "Importing $($secretLines.Count) secret(s) to $appName..."
        ($secretLines -join "`n") | & $flyBin secrets import --app $appName
        if ($LASTEXITCODE -ne 0) {
            Write-Error "Failed to import secrets to $appName."
            exit $LASTEXITCODE
        }
    } else {
        Write-Host "No KEY=VALUE entries found in $EnvFile. Skipping secret import."
    }
}

Write-Host "Deploying $appName..."
& $flyBin deploy --config apps/web/fly.toml --dockerfile apps/web/Dockerfile apps/web
if ($LASTEXITCODE -ne 0) {
    Write-Error "Fly deployment failed with exit code $LASTEXITCODE."
    exit $LASTEXITCODE
}
