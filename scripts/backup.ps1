# Backup of the local stack: MySQL dump + MinIO data (CV files). Safe to run while the stack is up.
# Usage (repo root, PowerShell):  .\scripts\backup.ps1
# Result: backups\<yyyyMMdd-HHmmss>\db.sql and backups\<...>\minio\  (backups\ is git-ignored: it holds personal data)
$ErrorActionPreference = 'Stop'
$stamp = Get-Date -Format 'yyyyMMdd-HHmmss'
$dir = Join-Path 'backups' $stamp
New-Item -ItemType Directory -Force -Path $dir | Out-Null

Write-Host "1/2 MySQL dump..."
# Dump inside the container, then copy the file out: no PowerShell redirection, so no encoding change.
docker compose exec -T mysql sh -c 'mysqldump -uroot -p$MYSQL_ROOT_PASSWORD --single-transaction --routines --triggers --databases $MYSQL_DATABASE > /tmp/sscip-backup.sql'
if ($LASTEXITCODE -ne 0) { throw 'mysqldump failed (is the mysql container running?)' }
docker compose cp mysql:/tmp/sscip-backup.sql (Join-Path $dir 'db.sql')
docker compose exec -T mysql rm -f /tmp/sscip-backup.sql

Write-Host "2/2 MinIO data (CV files)..."
docker compose cp minio:/data (Join-Path $dir 'minio')
if ($LASTEXITCODE -ne 0) { throw 'copying MinIO data failed (is the minio container running?)' }

Write-Host "Backup done: $dir"
