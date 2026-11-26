@echo off
title Reaction Zones Trading Terminal - Frontend
echo ========================================================
echo  Reaction Zones Trading Terminal (Emergent App)
echo ========================================================
echo.

cd /d "%~dp0frontend"

echo Starting React Development Server on http://localhost:3000 ...
echo.
npm start
pause
