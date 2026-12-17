@echo off
chcp 65001 >nul
cd /d "%~dp0"
title 鹈鹕骑行 - 本地服务器（关闭本窗口即停止服务）
echo 正在启动本地服务器… 浏览器稍后会自动打开 http://127.0.0.1:8000/Pelican-on-Wheels-3D.html
echo 游玩期间请保持此窗口开启；关闭本窗口（或按 Ctrl+C）即停止服务器。
start "" powershell -NoProfile -WindowStyle Hidden -Command "Start-Sleep -Milliseconds 900; Start-Process 'http://127.0.0.1:8000/Pelican-on-Wheels-3D.html'"
python -m http.server 8000 --bind 127.0.0.1
echo.
echo 服务器已停止。
pause
