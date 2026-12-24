@echo off
cd /d "%~dp0"
start "" /min cmd /c "timeout /t 2 >nul & start http://localhost:3000/tv"
node server.js
pause
