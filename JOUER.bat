@echo off
chcp 65001 >nul
title Police - Intervention tactique
cd /d "%~dp0"

echo.
echo   ===============================================
echo      POLICE - INTERVENTION TACTIQUE
echo   ===============================================
echo.

where node >nul 2>nul
if errorlevel 1 (
  echo   Node.js n'est pas installé : le jeu en a besoin pour tourner.
  echo   Télécharge la version LTS sur https://nodejs.org puis relance ce fichier.
  echo.
  start "" "https://nodejs.org"
  pause
  exit /b 1
)

if not exist "assets3d\index.json" (
  echo   Les modèles 3D sont introuvables ^(dossier assets3d^).
  echo   Le dossier du jeu est incomplet.
  echo.
  pause
  exit /b 1
)

echo   Le jeu s'ouvre dans ton navigateur : menu, campagne, missions.
echo   Laisse cette fenêtre ouverte pendant que tu joues.
echo   Pour quitter : ferme cette fenêtre ^(ou Ctrl+C^).
echo.
node tools\serveur.mjs menu.html
echo.
pause
