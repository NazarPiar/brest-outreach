@echo off
setlocal EnableDelayedExpansion
set "TASK_CMD=%~dp0send-one.cmd"
set /a i=1

for %%T in (18:00 18:30 19:00 19:30 20:00 20:30 21:00 21:30 22:00 22:30) do (
  if !i! LSS 10 (set "N=0!i!") else (set "N=!i!")
  schtasks /Create /F /SC DAILY /ST %%T /TN "BrestAI-Mail-!N!" /TR "%TASK_CMD%" >nul
  if errorlevel 1 (
    echo Ошибка создания задачи BrestAI-Mail-!N! на %%T
  ) else (
    echo Создана задача BrestAI-Mail-!N! на %%T
  )
  set /a i+=1
)

echo.
echo Готово. Задачи: 10 писем в сутки, разное время.
pause
