@echo off
setlocal
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\tavern-ux-patch.ps1" -Action Install %*
set "EXIT_CODE=%ERRORLEVEL%"
echo.
if "%EXIT_CODE%"=="0" (echo Install completed.) else (echo Install failed. Exit code %EXIT_CODE%.)
pause
exit /b %EXIT_CODE%
