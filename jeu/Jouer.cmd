@echo off
rem Partie d essai sur cet ordinateur, sans mot de passe (serveur 3103, ecran 5175).
title A.N.T.
chcp 65001 >nul
cd /d "%~dp0"
echo Demarrage du jeu, patientez quelques secondes...
call "node_modules\.bin\tsx.CMD" scripts\essai.ts
pause
