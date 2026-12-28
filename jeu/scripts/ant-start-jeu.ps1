# Serveur A.N.T. avec sauvegarde et delais (port 3103), puis ecran du jeu (port 5175).
$racine = Split-Path -Parent $PSScriptRoot
Set-Location $racine

$secret = Read-Host "Mot de passe PostgreSQL" -AsSecureString
$env:PGPASSWORD = [System.Net.NetworkCredential]::new("", $secret).Password
$env:PGDATABASE = "ant_jeu"
$env:ANT_CREER_BASE = "1"

$tsx = Join-Path $racine "node_modules\.bin\tsx.cmd"
$motDePasse = $env:PGPASSWORD
Remove-Item Env:PGPASSWORD
Start-Process powershell.exe -WorkingDirectory $racine -ArgumentList "-NoProfile", "-NoExit", "-Command", "& .\node_modules\.bin\tsx.cmd scripts/persistent-client.mjs"
$env:PGPASSWORD = $motDePasse

try { & $tsx scripts/persistent-server.ts } finally { Remove-Item Env:PGPASSWORD -ErrorAction SilentlyContinue }
