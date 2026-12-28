# Serveur A.N.T. avec sauvegarde et delais (port 3103), puis ecran du jeu (port 5175).
# -NouvellePartie : cree une partie en plus de celles deja sauvegardees.
param([switch]$NouvellePartie)
$racine = Split-Path -Parent $PSScriptRoot
Set-Location $racine

$secret = Read-Host "Mot de passe PostgreSQL" -AsSecureString
$env:PGPASSWORD = [System.Net.NetworkCredential]::new("", $secret).Password
$env:PGDATABASE = "ant_jeu"
$env:ANT_CREER_BASE = "1"
if ($NouvellePartie) { $env:ANT_NOUVELLE_PARTIE = "1" } else { Remove-Item Env:ANT_NOUVELLE_PARTIE -ErrorAction SilentlyContinue }

$pnpm = "$env:APPDATA\npm\pnpm.cmd"
$motDePasse = $env:PGPASSWORD
Remove-Item Env:PGPASSWORD
Start-Process powershell.exe -WorkingDirectory $racine -ArgumentList "-NoProfile", "-NoExit", "-Command", "& '$pnpm' exec tsx scripts/persistent-client.mjs"
$env:PGPASSWORD = $motDePasse

try { & $pnpm exec tsx scripts/persistent-server.ts } finally { Remove-Item Env:PGPASSWORD -ErrorAction SilentlyContinue }
