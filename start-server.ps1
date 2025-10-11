# ZyncPay Dynamic QR Code System - Server Startup Script
Write-Host "========================================" -ForegroundColor Cyan
Write-Host "    ZyncPay Dynamic QR Code System" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""

# Check for existing processes on port 3001
Write-Host "Checking for existing processes on port 3001..." -ForegroundColor Yellow
$processes = netstat -ano | Select-String ":3001" | ForEach-Object {
    $parts = $_ -split '\s+'
    if ($parts[1] -match ':3001$') {
        $parts[-1]
    }
}

if ($processes) {
    Write-Host "Found existing processes: $($processes -join ', ')" -ForegroundColor Red
    foreach ($pid in $processes) {
        Write-Host "Killing process $pid..." -ForegroundColor Yellow
        try {
            Stop-Process -Id $pid -Force -ErrorAction SilentlyContinue
            Write-Host "✓ Process $pid terminated" -ForegroundColor Green
        } catch {
            Write-Host "✗ Could not terminate process $pid" -ForegroundColor Red
        }
    }
} else {
    Write-Host "✓ No existing processes found on port 3001" -ForegroundColor Green
}

Write-Host ""
Write-Host "Starting ZyncPay QR Server..." -ForegroundColor Green
Write-Host ""
Write-Host "Server will be available at:" -ForegroundColor Cyan
Write-Host "  Web Interface: http://localhost:3001/" -ForegroundColor White
Write-Host "  Health Check:  http://localhost:3001/health" -ForegroundColor White
Write-Host "  API Endpoints: http://localhost:3001/api/qr/*" -ForegroundColor White
Write-Host ""
Write-Host "Press Ctrl+C to stop the server" -ForegroundColor Yellow
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""

# Start the server
npm start
