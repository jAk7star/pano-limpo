# Start Elite Motion Studio (Port 5174)
Write-Host "==========================================================" -ForegroundColor Cyan
Write-Host "       🚀 INICIANDO ELITE MOTION STUDIO (v1.0)" -ForegroundColor Yellow
Write-Host "==========================================================" -ForegroundColor Cyan

Set-Location "$PSScriptRoot\..\studio"

Write-Host "Studio Web URL: http://localhost:5174" -ForegroundColor Green
Write-Host "Pressione Ctrl+C para encerrar o servidor a qualquer momento.`n" -ForegroundColor DarkGray

npm run dev
