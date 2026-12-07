$ErrorActionPreference = 'Stop'
$PSNativeCommandUseErrorActionPreference = $false

& (Join-Path $PSScriptRoot 'start-postgres-local.ps1')
$repoRoot = (Resolve-Path -LiteralPath (Join-Path $PSScriptRoot '..')).ProviderPath
$passwordPath = Join-Path $repoRoot '.local\b1-test-password.txt'
$previousPassword = $env:DailyEnglishSeed__Password

if (Test-Path -LiteralPath $passwordPath -PathType Leaf) {
    $password = [IO.File]::ReadAllText($passwordPath).TrimEnd("`r", "`n")
    if ($previousPassword -and $previousPassword -ne $password) {
        throw 'The seed password differs from the saved local password. Existing accounts were not changed.'
    }
} else {
    $password = $previousPassword
    if (-not $password) {
        $password = [Convert]::ToHexString([Security.Cryptography.RandomNumberGenerator]::GetBytes(16))
    }
    if ($password.Length -lt 8 -or $password.Length -gt 128) { throw 'The seed password must contain 8–128 characters.' }
    [IO.File]::WriteAllText($passwordPath, "$password`n", [Text.UTF8Encoding]::new($false))
}

Push-Location (Join-Path $repoRoot 'backend')
try {
    $env:DailyEnglishSeed__Password = $password
    dotnet run --project DailyEnglish.Api --launch-profile Local -- --seed-auth
    if ($LASTEXITCODE -ne 0) { throw 'Could not seed local accounts.' }
} finally {
    Pop-Location
    $env:DailyEnglishSeed__Password = $previousPassword
}

Write-Output 'Seed accounts: learner-a@dailyenglish.local, learner-b@dailyenglish.local, admin@dailyenglish.local'
Write-Output "Local-only password saved at $passwordPath"
