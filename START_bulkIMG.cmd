@echo off
setlocal
title AURORA Asset Studio - latest

set "APP_DIR=%~dp0repo"
set "DESKTOP_DIR=%APP_DIR%\apps\desktop"
set "APP_PORT=5173"
set "MAX_PORT=5199"

cd /d "%~dp0repo"

where corepack >nul 2>nul
if errorlevel 1 (
  echo Corepack was not found. Please install Node.js 20+ and try again.
  pause
  exit /b 1
)

if not exist "node_modules" (
  echo Installing dependencies. This only needs to happen the first time.
  call corepack pnpm install
  if errorlevel 1 (
    echo Dependency installation failed.
    pause
    exit /b 1
  )
)

call :find_port_or_existing
if errorlevel 1 (
  echo Could not find an available local port between 5173 and %MAX_PORT%.
  pause
  exit /b 1
)

set "APP_URL=http://127.0.0.1:%APP_PORT%"

echo Starting AURORA Asset Studio latest from:
echo %DESKTOP_DIR%
echo.
echo SISTE ENDRINGER:
echo - Natural language image refinement fra generated previews er lagt til.
echo - Compare: velg Refine paa et generert provider-resultat og lag en ny variant uten aa lukke compare.
echo - Review: Refine bruker vanlig tekst, quick chips og lager en ny valgt variant.
echo - History: genererte og refined candidates viser lineage, edit request, download og Refine.
echo - Runtime: /api/candidates/:candidateId/refine lager durable candidate-versjoner med parent/root metadata.
echo - Prompt lineage: originalPrompt beholdes, userEditRequest og synthesizedEditPrompt lagres separat.
echo - Provider limitation: refinement bruker prompt_regenerate_fallback der ekte image edit ikke er implementert.
echo - Review: lagt til avhuking per bilde, Approve selected og Approve all.
echo - Review: bulk approve oppdaterer valgte/persistente kandidater og tester dekker flyten.
echo - Gemini: HTTP 429, billing, prepayment og depleted credits markeres som quota_blocked.
echo - Gemini: Settings har Refresh provider status som tommer runtime cache etter billing/quota-fiks.
echo - Viktig: Gemini krever Google AI Studio credits/billing eller en annen nokkel med quota.
echo.
echo Open this address in your browser if it does not open automatically:
echo %APP_URL%
echo.

if "%AURORA_ALREADY_RUNNING%"=="1" (
  echo AURORA is already running on port %APP_PORT%. Opening existing session.
  start "" "%APP_URL%"
  exit /b 0
)

start "AURORA browser opener" /min powershell -NoProfile -ExecutionPolicy Bypass -Command "$url='%APP_URL%'; for ($i = 0; $i -lt 90; $i++) { try { Invoke-WebRequest -UseBasicParsing -Uri $url -TimeoutSec 1 | Out-Null; Start-Process $url; exit 0 } catch { Start-Sleep -Milliseconds 500 } }; Start-Process $url"

cd /d "%APP_DIR%"
call corepack pnpm --filter @bulkimg/desktop exec vite --host 127.0.0.1 --port %APP_PORT% --strictPort
pause

exit /b 0

:find_port_or_existing
set "AURORA_ALREADY_RUNNING=0"
:check_port
if %APP_PORT% GTR %MAX_PORT% exit /b 1
powershell -NoProfile -ExecutionPolicy Bypass -Command "$port=%APP_PORT%; $url='http://127.0.0.1:' + $port; try { $content=(Invoke-WebRequest -UseBasicParsing -Uri $url -TimeoutSec 1).Content; if ($content -match 'AURORA Asset Studio') { exit 0 }; exit 2 } catch { $client=New-Object Net.Sockets.TcpClient; $async=$client.BeginConnect('127.0.0.1',$port,$null,$null); $connected=$async.AsyncWaitHandle.WaitOne(200,$false); if ($connected -and $client.Connected) { $client.Close(); exit 2 }; $client.Close(); exit 1 }"
if errorlevel 2 (
  echo Port %APP_PORT% is in use by another app. Trying next port.
  set /a APP_PORT+=1
  goto check_port
)
if not errorlevel 1 (
  set "AURORA_ALREADY_RUNNING=1"
  exit /b 0
)
exit /b 0
