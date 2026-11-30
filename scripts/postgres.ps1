param(
  [Parameter(Position = 0)]
  [ValidateSet('start', 'stop', 'restart', 'status')]
  [string]$Action = 'status'
)

$repoRoot = Split-Path -Parent $PSScriptRoot
$local = Join-Path $repoRoot '.local'
$pgBin = Join-Path $local 'pgsql\bin'
$data = Join-Path $local 'pgdata'
$log = Join-Path $local 'postgres.log'
$pgCtl = Join-Path $pgBin 'pg_ctl.exe'

if (-not (Test-Path -LiteralPath $pgCtl)) {
  Write-Error "PostgreSQL is not installed at $local. See backend/README.md for setup."
  exit 1
}

function Test-PostgresRunning {
  & $pgCtl -D $data status *> $null
  return $LASTEXITCODE -eq 0
}

switch ($Action) {
  'start' {
    if (Test-PostgresRunning) {
      Write-Output 'PostgreSQL is already running.'
      exit 0
    }
    & $pgCtl -D $data -l $log start
    exit $LASTEXITCODE
  }
  'stop' {
    if (-not (Test-PostgresRunning)) {
      Write-Output 'PostgreSQL is not running.'
      exit 0
    }
    & $pgCtl -D $data stop -m fast
    exit $LASTEXITCODE
  }
  'restart' {
    if (Test-PostgresRunning) {
      & $pgCtl -D $data restart -m fast -l $log
    } else {
      & $pgCtl -D $data -l $log start
    }
    exit $LASTEXITCODE
  }
  'status' {
    & $pgCtl -D $data status
    exit $LASTEXITCODE
  }
}
