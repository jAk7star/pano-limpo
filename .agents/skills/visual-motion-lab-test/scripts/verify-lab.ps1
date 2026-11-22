$ErrorActionPreference = "Stop"

Write-Host "[1/3] Checking Vite server on port 5173..."
$portOpen = $false
try {
    $tcp = New-Object System.Net.Sockets.TcpClient("127.0.0.1", 5173)
    $tcp.Close()
    $portOpen = $true
} catch {
    $portOpen = $false
}
Write-Host "VITE_5173_OPEN=$portOpen"

Write-Host "[2/3] Building extension (tsc + vite build)..."
Push-Location extension
try {
    npm run build
} finally {
    Pop-Location
}

Write-Host "[3/3] Running Puck editor tests..."
npx tsx tests/test_puck_editor.ts

Write-Host "LAB_VERIFY_OK=true"
