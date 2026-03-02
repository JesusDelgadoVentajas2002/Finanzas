@echo off
echo ========================================
echo    InvestAI - Stock Analysis Tool
echo ========================================
echo.
echo Iniciando servidor...
echo.

cd /d "%~dp0"

REM Activar entorno virtual
call .venv\Scripts\activate.bat

REM Iniciar servidor en segundo plano
start /B python backend/main.py

REM Esperar 3 segundos para que el servidor inicie
timeout /t 3 /nobreak >nul

REM Abrir navegador
start http://localhost:8000

echo.
echo ========================================
echo   Servidor iniciado correctamente!
echo   URL: http://localhost:8000
echo ========================================
echo.
echo Presiona Ctrl+C para detener el servidor
echo.

REM Mantener la ventana abierta
pause
