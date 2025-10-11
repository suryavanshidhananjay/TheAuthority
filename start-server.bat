@echo off
echo ========================================
echo    ZyncPay Dynamic QR Code System
echo ========================================
echo.

echo Checking for existing processes on port 3001...
for /f "tokens=5" %%a in ('netstat -ano ^| findstr :3001') do (
    echo Killing process %%a
    taskkill /f /pid %%a >nul 2>&1
)

echo.
echo Starting ZyncPay QR Server...
echo.
echo Server will be available at:
echo   Web Interface: http://localhost:3001/
echo   Health Check:  http://localhost:3001/health
echo   API Endpoints: http://localhost:3001/api/qr/*
echo.
echo Press Ctrl+C to stop the server
echo ========================================
echo.

npm start
