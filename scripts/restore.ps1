# Restore a backup made by backup.ps1 into the running stack. It REPLACES the current database content and CV files.
# Usage (repo root, PowerShell):  .\scripts\restore.ps1 -From backups\20261124-210000
param([Parameter(Mandatory = $true)][string]$From)
$ErrorActionPreference = 'Stop'
$sql = Join-Path $From 'db.sql'
$minio = Join-Path $From 'minio'
if (-not (Test-Path $sql)) { throw "Not found: $sql" }

$answer = Read-Host "This replaces the current database and CV files with $From. Type YES to continue"
if ($answer -ne 'YES') { Write-Host 'Cancelled.'; exit 1 }

Write-Host "1/2 MySQL..."
docker compose cp $sql mysql:/tmp/sscip-restore.sql
docker compose exec -T mysql sh -c 'mysql -uroot -p$MYSQL_ROOT_PASSWORD < /tmp/sscip-restore.sql && rm -f /tmp/sscip-restore.sql'
if ($LASTEXITCODE -ne 0) { throw 'MySQL restore failed' }

if (Test-Path $minio) {
  Write-Host "2/2 MinIO..."
  docker compose cp "$minio/." minio:/data
  docker compose restart minio
}
docker compose restart core ai
Write-Host "Restore done from $From"
