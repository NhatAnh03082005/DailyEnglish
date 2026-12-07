param(
    [string]$PgBin = (Join-Path $env:ProgramFiles 'PostgreSQL\18\bin'),
    [ValidateRange(1024, 65535)][int]$Port = 55432
)

$ErrorActionPreference = 'Stop'
$PSNativeCommandUseErrorActionPreference = $false

$initDb = Join-Path $PgBin 'initdb.exe'
$pgCtl = Join-Path $PgBin 'pg_ctl.exe'
$psql = Join-Path $PgBin 'psql.exe'
foreach ($tool in @($initDb, $pgCtl, $psql)) {
    if (-not (Test-Path -LiteralPath $tool -PathType Leaf)) {
        throw "PostgreSQL binary missing: $tool. Set -PgBin to your PostgreSQL 18 bin folder."
    }
}

$repoRoot = (Resolve-Path -LiteralPath (Join-Path $PSScriptRoot '..')).ProviderPath
$localRoot = Join-Path $repoRoot '.local'
$dataPath = Join-Path $localRoot 'postgres'
$passwordPath = Join-Path $localRoot 'postgres.password'
$logPath = Join-Path $localRoot 'postgres.log'
$database = 'dailyenglish_dev'
$username = 'dailyenglish_local'

$null = New-Item -Path $localRoot -ItemType Directory -Force
if (-not (Test-Path -LiteralPath (Join-Path $dataPath 'PG_VERSION') -PathType Leaf)) {
    if (Test-Path -LiteralPath $dataPath -PathType Container) {
        if (Get-ChildItem -LiteralPath $dataPath -Force | Select-Object -First 1) {
            throw "PostgreSQL data folder is not empty and has no PG_VERSION: $dataPath"
        }
    }
    if (-not (Test-Path -LiteralPath $passwordPath -PathType Leaf)) {
        $password = [Convert]::ToHexString([Security.Cryptography.RandomNumberGenerator]::GetBytes(24))
        [IO.File]::WriteAllText($passwordPath, "$password`n", [Text.UTF8Encoding]::new($false))
    }
    & $initDb -D $dataPath --username=$username --auth=scram-sha-256 --pwfile=$passwordPath --encoding=UTF8 --locale=C
    if ($LASTEXITCODE -ne 0) { throw 'PostgreSQL initdb failed.' }
}

if (-not (Test-Path -LiteralPath $passwordPath -PathType Leaf)) {
    throw "The credential for the existing project cluster is missing: $passwordPath"
}
$password = [IO.File]::ReadAllText($passwordPath).Trim()
if (-not $password) { throw 'The local PostgreSQL credential is empty.' }

$null = & $pgCtl -D $dataPath status
if ($LASTEXITCODE -ne 0) {
    & $pgCtl -D $dataPath -l $logPath -o "-h 127.0.0.1 -p $Port" -w start
    if ($LASTEXITCODE -ne 0) { throw "PostgreSQL did not start. Check $logPath" }
}

$previousPgPassword = $env:PGPASSWORD
try {
    $env:PGPASSWORD = $password
    $connectionArgs = @('-X', '-w', '-h', '127.0.0.1', '-p', $Port, '-U', $username, '-d', 'postgres', '-v', 'ON_ERROR_STOP=1')
    $exists = & $psql @connectionArgs -At -c "SELECT 1 FROM pg_database WHERE datname = 'dailyenglish_dev'"
    if ($LASTEXITCODE -ne 0) { throw "Cannot connect to the project cluster on port $Port." }
    if ($exists -ne '1') {
        & $psql @connectionArgs -c 'CREATE DATABASE dailyenglish_dev'
        if ($LASTEXITCODE -ne 0) { throw 'Could not create the DailyEnglish database.' }
    }
} finally {
    $env:PGPASSWORD = $previousPgPassword
}

$env:ConnectionStrings__DailyEnglish = "Host=127.0.0.1;Port=$Port;Database=$database;Username=$username;Password=$password;Timeout=3;Command Timeout=10"
Write-Output "DailyEnglish PostgreSQL is ready at 127.0.0.1:$Port/$database. The connection string is available in this terminal."
