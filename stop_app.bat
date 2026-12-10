@echo off
title Sandcastle Local / LocalCastle - Stop Servers

echo Stopping LocalCastle servers on ports 8000 and 3000...

powershell -NoProfile -Command "foreach ($port in 8000, 3000) { $conns = Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue; foreach ($c in $conns) { Write-Host ('Stopping PID ' + $c.OwningProcess + ' on port ' + $port); Stop-Process -Id $c.OwningProcess -Force -ErrorAction SilentlyContinue } }"

echo.
echo LocalCastle servers have been stopped. Your data in data\ remains safely saved.
pause
