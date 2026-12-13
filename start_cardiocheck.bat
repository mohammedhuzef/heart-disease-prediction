@echo off
title CardioCheck Local Server
cd /d "%~dp0"
echo Starting CardioCheck...
py -3.12 server.py
echo.
echo The server stopped. Press any key to close this window.
pause > nul
