@echo off
for /f "delims=" %%I in ('powershell -command "Get-Date -Format 'yyyy-MM-dd HH:mm'"') do set timestamp=%%I

git add .
git commit -m "Update %timestamp%"
git push
pause
