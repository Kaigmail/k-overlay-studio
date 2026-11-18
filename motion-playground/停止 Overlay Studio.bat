@echo off
REM ============================================================
REM Overlay Studio 停止器(Windows)
REM 双击即可:精确关掉占用 5177 端口的本地服务器
REM 只认端口、只杀 node,不会误伤其他程序
REM ============================================================
chcp 65001 >nul
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0stop-overlay-studio.ps1"
echo.
pause
