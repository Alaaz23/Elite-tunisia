#requires -Version 5.1
<#
.SYNOPSIS
  Sauvegarde à froid du cluster de test isolé 127.0.0.1:15432 (copie du répertoire de données).

.DESCRIPTION
  - Ne s'exécute qu'avec -Authorized (autorisation explicite de l'administrateur).
  - N'accepte que le répertoire de données du cluster de test et le port 15432. Le port 5432 et son service ne sont jamais touchés.
  - Arrête le cluster de test (pg_ctl stop -m fast), copie le répertoire de données dans un dossier daté, puis le redémarre.
  - Ne lit, ne modifie et ne réinitialise aucun rôle ni mot de passe. Ne touche pas à elite_a4_test.
  - Refuse de copier si la place disponible est insuffisante.

  Restauration (procédure manuelle, à exécuter uniquement sur autorisation) :
    1. Arrêter le cluster de test : pg_ctl -D <data> stop -m fast
    2. Renommer le répertoire de données courant (ne pas le supprimer) : <data>.avant-restauration
    3. Copier la sauvegarde vers <data> ; vérifier que postmaster.pid est absent.
    4. Redémarrer : pg_ctl -D <data> -l <log> -o "-p 15432 -c listen_addresses=127.0.0.1" -w start

.EXAMPLE
  .\scripts\pg-test-cluster-cold-backup.ps1 -BackupRoot D:\sauvegardes-pg-test -Authorized
#>
param(
    [Parameter(Mandatory)][string]$BackupRoot,
    [switch]$Authorized,
    [string]$DataDir = (Join-Path $env:LOCALAPPDATA 'EliteTunisiaTools\pg-test-cluster\data'),
    [string]$PgBin = 'C:\Program Files\PostgreSQL\18\bin',
    [string]$LogFile = (Join-Path $env:LOCALAPPDATA 'EliteTunisiaTools\pg-test-cluster\startup.log')
)
$ErrorActionPreference = 'Stop'

if (-not $Authorized) { throw 'Sauvegarde refusée : relancer avec -Authorized après autorisation explicite.' }
if (-not (Test-Path (Join-Path $DataDir 'PG_VERSION'))) { throw "Répertoire de données du cluster de test introuvable : $DataDir" }
if ($DataDir -notmatch 'pg-test-cluster') { throw "Répertoire de données non autorisé : $DataDir" }

$listener = Get-NetTCPConnection -State Listen -LocalPort 15432 -ErrorAction SilentlyContinue | Select-Object -First 1
$sourceSize = (Get-ChildItem $DataDir -Recurse -File | Measure-Object Length -Sum).Sum
$drive = (Get-Item $BackupRoot -ErrorAction SilentlyContinue)
if (-not $drive) { New-Item -ItemType Directory -Force $BackupRoot | Out-Null }
$free = (Get-PSDrive -Name (Split-Path -Qualifier (Resolve-Path $BackupRoot).Path).TrimEnd(':')).Free
if ($free -lt ($sourceSize * 1.2)) { throw "Espace disque insuffisant pour la sauvegarde ($([math]::Round($free/1GB,2)) Go libres)." }

$target = Join-Path $BackupRoot ("pg-test-cluster-{0:yyyyMMdd-HHmmss}" -f (Get-Date))
New-Item -ItemType Directory -Force $target | Out-Null

$wasRunning = [bool]$listener
if ($wasRunning) {
    & "$PgBin\pg_ctl.exe" -D $DataDir stop -m fast -w -t 60
    if ($LASTEXITCODE -ne 0) { throw 'Arrêt du cluster de test impossible ; sauvegarde annulée.' }
}
try {
    $dest = New-Item -ItemType Directory -Force (Join-Path $target 'data')
    Copy-Item -Path (Join-Path $DataDir '*') -Destination $dest.FullName -Recurse -Force
} finally {
    if ($wasRunning) {
        & "$PgBin\pg_ctl.exe" -D $DataDir -l $LogFile -o '-p 15432 -c listen_addresses=127.0.0.1' -w -t 60 start
    }
}
Write-Host "Sauvegarde à froid écrite dans : $target"
