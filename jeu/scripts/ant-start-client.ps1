$Host.UI.RawUI.WindowTitle = "A.N.T. - INTERFACE REACT - 5173"

$existing = Get-NetTCPConnection `
    -LocalPort 5173 `
    -State Listen `
    -ErrorAction SilentlyContinue

if ($existing) {
    Write-Host "Le port 5173 est deja utilise. Aucun service demarre." -ForegroundColor Yellow
    Read-Host "Appuyez sur Entree pour fermer"
    exit
}

Set-Location "C:\ANT"

Write-Host ""
Write-Host "Demarrage de l'interface React A.N.T." -ForegroundColor Cyan

& "$env:APPDATA\npm\pnpm.cmd" --filter @ant/client exec vite --host 127.0.0.1
