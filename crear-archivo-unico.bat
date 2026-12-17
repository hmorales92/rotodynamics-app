@echo off
REM Builds Rotodynamics.html: the whole calculator in ONE file that opens
REM with a double-click, offline. Needs Node.js 20+ (https://nodejs.org) only to build it.
setlocal
cd /d "%~dp0frontend"
where npm >nul 2>nul
if errorlevel 1 (
  echo Node.js no esta instalado. Descargalo de https://nodejs.org y vuelve a ejecutar este archivo.
  pause
  exit /b 1
)
call npm ci --no-audit --no-fund || goto :error
call npm run build:single || goto :error
copy /Y "dist-single\Rotodynamics.html" "..\Rotodynamics.html" >nul || goto :error
echo.
echo Listo: %~dp0Rotodynamics.html
echo Abrelo con doble clic (Chrome, Edge o Firefox).
pause
exit /b 0
:error
echo Algo fallo. Revisa los mensajes de arriba.
pause
exit /b 1
