@echo off
setlocal
title bulkIMG - AURORA Asset Studio
cd /d "%~dp0repo"

where corepack >nul 2>nul
if errorlevel 1 (
  echo Corepack was not found. Please install Node.js 20+ and try again.
  pause
  exit /b 1
)

if not exist "node_modules" (
  echo Installing dependencies. This only needs to happen the first time.
  corepack pnpm install
  if errorlevel 1 (
    echo Dependency installation failed.
    pause
    exit /b 1
  )
)

echo Starting bulkIMG...
echo.
echo Open this address in your browser if it does not open automatically:
echo http://127.0.0.1:5173
echo.
start "" "http://127.0.0.1:5173"
corepack pnpm dev
pause
