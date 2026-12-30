@echo off
setlocal
cd /d "%~dp0"

set "PY_EXE=..\.venv\Scripts\python.exe"
if not exist "%PY_EXE%" (
    set "PY_EXE=python"
)

if not exist "frontend\dist\index.html" (
    echo Building React frontend...
    pushd frontend
    if not exist "node_modules" call npm install
    call npm run build
    popd
)

echo Starting Contact Management System at http://127.0.0.1:8002 ...
start "" /b powershell -NoProfile -WindowStyle Hidden -Command "Start-Sleep -Seconds 2; Start-Process 'http://127.0.0.1:8002'"
"%PY_EXE%" backend\main.py
if errorlevel 1 (
    echo.
    echo Server exited with an error.
    pause
)
