$Host.UI.RawUI.WindowTitle = "A.N.T. - SERVEUR TEST - 3001"

$existing = Get-NetTCPConnection `
    -LocalPort 3001 `
    -State Listen `
    -ErrorAction SilentlyContinue

if ($existing) {
    Write-Host "Le port 3001 est deja utilise. Aucun serveur demarre." -ForegroundColor Yellow
    Read-Host "Appuyez sur Entree pour fermer"
    exit
}

Set-Location "C:\ANT"

$env:ANT_GAME_ID = "ant-dev-m4"
$env:ANT_PORT = "3001"
$env:PGPASSWORD = Read-Host "Mot de passe PostgreSQL"

Write-Host ""
Write-Host "Demarrage du serveur de test A.N.T." -ForegroundColor Cyan

& "$env:APPDATA\npm\pnpm.cmd" exec tsx scripts/dev-server.ts
