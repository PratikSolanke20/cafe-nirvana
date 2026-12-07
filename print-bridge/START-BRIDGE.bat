@echo off
title Cafe Nirvana Print Bridge - keep this window open
cd /d "%~dp0"
:loop
node bridge.js
echo.
echo The bridge stopped. Starting again in 5 seconds...
timeout /t 5 /nobreak >nul
goto loop