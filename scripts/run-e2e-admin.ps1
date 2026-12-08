<#
.SYNOPSIS
Lance le backend de test (profil test) puis la suite Playwright avec le mot de passe superadmin de test saisi à la demande.

.DESCRIPTION
Le mot de passe n'est jamais affiché, journalisé ni écrit sur disque. Il est transmis uniquement via les variables
d'environnement TEST_ADMIN_PASSWORD (backend de test) et E2E_ADMIN_PASSWORD (Playwright), puis effacé en fin de script.
Le profil test utilise H2 en mémoire (create-drop) : redémarrer le backend ne touche à aucune donnée durable.
Le frontend ng serve (port 4200) doit déjà tourner et le port backend 8080 doit etre libre.
Utilise E2E_ADMIN_PASSWORD ou TEST_ADMIN_PASSWORD deja fourni, ou -AdminPassword (SecureString).
Sans credential fourni, demande une saisie securisee ; aucun mot de passe n'est genere.

.EXAMPLE
powershell -ExecutionPolicy Bypass -File scripts\run-e2e-admin.ps1
#>
param(
    [string]$RepoRoot = (Split-Path -Parent $PSScriptRoot),
    [string]$JavaHome = 'C:\Program Files\Eclipse Adoptium\jdk-21.0.2.13-hotspot',
    [string]$NodeHome = (Join-Path $env:LOCALAPPDATA 'EliteTunisiaTools\node-v26.12.1-win-x64'),
    [Security.SecureString]$AdminPassword
)

$ErrorActionPreference = 'Stop'

function Get-ListenerProcessId([int]$Port) {
    $connection = Get-NetTCPConnection -State Listen -LocalPort $Port -ErrorAction SilentlyContinue | Select-Object -First 1
    if ($connection) { return [int]$connection.OwningProcess }
    return $null
}

function Wait-Port([int]$Port, [bool]$Open, [int]$TimeoutSeconds) {
    $deadline = (Get-Date).AddSeconds($TimeoutSeconds)
    while ((Get-Date) -lt $deadline) {
        $isOpen = [bool](Get-ListenerProcessId $Port)
        if ($isOpen -eq $Open) { return $true }
        Start-Sleep -Seconds 2
    }
    return $false
}

function Stop-OwnedProcessTree([int]$ProcessId) {
    foreach ($child in (Get-CimInstance Win32_Process -Filter "ParentProcessId=$ProcessId")) {
        Stop-OwnedProcessTree ([int]$child.ProcessId)
    }
    $process = Get-Process -Id $ProcessId -ErrorAction SilentlyContinue
    if ($process) { Stop-Process -Id $ProcessId -Force }
}

if (Get-ListenerProcessId 8080) { throw 'Le port 8080 est occupe : aucun processus existant ne sera arrete.' }
if (-not (Get-ListenerProcessId 4200)) { throw 'Le frontend doit deja ecouter sur 4200.' }
foreach ($path in "$JavaHome\bin\java.exe", "$NodeHome\node.exe") {
    if (-not (Test-Path $path)) { throw "Outil requis introuvable : $path" }
}
if ($env:E2E_ADMIN_PASSWORD -and $env:TEST_ADMIN_PASSWORD -and $env:E2E_ADMIN_PASSWORD -cne $env:TEST_ADMIN_PASSWORD) {
    throw 'E2E_ADMIN_PASSWORD et TEST_ADMIN_PASSWORD doivent correspondre ; aucune valeur affichee.'
}
if ($AdminPassword) {
    $bstr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($AdminPassword)
    try { $plain = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($bstr) }
    finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstr) }
} elseif ($env:E2E_ADMIN_PASSWORD) {
    $plain = $env:E2E_ADMIN_PASSWORD
} elseif ($env:TEST_ADMIN_PASSWORD) {
    $plain = $env:TEST_ADMIN_PASSWORD
} else {
    $secure = Read-Host 'Mot de passe superadmin de test (sera utilisé pour TEST_ADMIN_PASSWORD et E2E_ADMIN_PASSWORD)' -AsSecureString
    $bstr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure)
    try { $plain = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($bstr) }
    finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstr) }
}
if ([string]::IsNullOrWhiteSpace($plain)) { throw 'Mot de passe vide : arrêt.' }

$previousEnvironment = @{}
foreach ($name in 'TEST_ADMIN_PASSWORD', 'E2E_ADMIN_PASSWORD', 'JAVA_HOME', 'PATH') {
    $previousEnvironment[$name] = [Environment]::GetEnvironmentVariable($name, 'Process')
}
$backendProcess = $null
try {
    $env:TEST_ADMIN_PASSWORD = $plain
    $env:E2E_ADMIN_PASSWORD = $plain
    $env:JAVA_HOME = $JavaHome

    $backendDir = Join-Path $RepoRoot 'backend'
    $mvnw = Join-Path $backendDir 'mvnw.cmd'
    $backendProcess = Start-Process -FilePath $env:ComSpec `
        -ArgumentList '/d', '/c', "`"$mvnw`" -B -ntp spring-boot:run -Dspring-boot.run.profiles=test -Dspring-boot.run.useTestClasspath=true" `
        -WorkingDirectory $backendDir -PassThru -WindowStyle Hidden
    if (-not (Wait-Port 8080 $true 240)) { throw 'Le backend de test ne répond pas sur 8080 après 240 s.' }
    $null = Invoke-RestMethod 'http://127.0.0.1:8080/api/health' -TimeoutSec 10
    Write-Host "Backend de test disponible (processus lance : $($backendProcess.Id))."

    $env:PATH = "$NodeHome;$env:PATH"
    Push-Location (Join-Path $RepoRoot 'frontend')
    try {
        & npx playwright test
        $exitCode = $LASTEXITCODE
    } finally {
        Pop-Location
    }
    exit $exitCode
} finally {
    try {
        if ($backendProcess) { Stop-OwnedProcessTree $backendProcess.Id }
    } finally {
        foreach ($name in $previousEnvironment.Keys) {
            [Environment]::SetEnvironmentVariable($name, $previousEnvironment[$name], 'Process')
        }
        $plain = $null
    }
}
