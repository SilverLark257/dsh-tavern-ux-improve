@echo off
setlocal
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\tavern-ux-patch.ps1" -Action Backup %*
set "EXIT_CODE=%ERRORLEVEL%"
echo.
if "%EXIT_CODE%"=="0" (echo Backup completed.) else (echo Backup failed. Exit code %EXIT_CODE%.)
pause
exit /b %EXIT_CODE%
