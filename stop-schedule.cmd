@echo off
for %%N in (01 02 03 04 05 06 07 08 09 10) do (
  schtasks /Delete /F /TN "BrestAI-Mail-%%N" >nul 2>&1
)
echo Расписание BrestAI-Mail остановлено.
pause
