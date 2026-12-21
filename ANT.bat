@echo off
title A.N.T. - CENTRE DE CONTROLE
cd /d C:\ANT

:MENU
cls
echo ====================================
echo       A.N.T. - DEVELOPPEMENT
echo ====================================
echo.
echo [1] Etat des services
echo [2] Demarrer serveur TEST - 3001
echo [3] Demarrer interface React - 5173
echo [4] Ouvrir A.N.T. dans le navigateur
echo [0] Quitter
echo.
set /p choix=Votre choix :

if "%choix%"=="1" goto STATUS
if "%choix%"=="2" goto TEST
if "%choix%"=="3" goto CLIENT
if "%choix%"=="4" goto BROWSER
if "%choix%"=="0" exit /b
goto MENU

:STATUS
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "C:\ANT\scripts\ant-status.ps1"
pause
goto MENU

:TEST
start "A.N.T. - SERVEUR TEST" powershell.exe -NoProfile -ExecutionPolicy Bypass -File "C:\ANT\scripts\ant-start-test.ps1"
goto MENU

:CLIENT
start "A.N.T. - INTERFACE REACT" powershell.exe -NoProfile -ExecutionPolicy Bypass -File "C:\ANT\scripts\ant-start-client.ps1"
goto MENU

:BROWSER
start "" "http://127.0.0.1:5173/"
goto MENU
