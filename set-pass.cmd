@echo off
chcp 65001 >nul
title Внедрено: подключение почты
"C:\Program Files\nodejs\node.exe" "%~dp0set-pass.js"
echo.
pause
