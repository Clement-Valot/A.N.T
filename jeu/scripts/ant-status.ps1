$services = @(
    @{ Name = "SERVEUR PRINCIPAL"; Port = 3000 },
    @{ Name = "SERVEUR TEST"; Port = 3001 },
    @{ Name = "INTERFACE REACT"; Port = 5173 }
)

Write-Host ""
Write-Host "===== A.N.T. - ETAT DES SERVICES =====" -ForegroundColor Cyan

foreach ($service in $services) {
    $connection = Get-NetTCPConnection `
        -LocalPort $service.Port `
        -State Listen `
        -ErrorAction SilentlyContinue |
        Select-Object -First 1

    if ($connection) {
        Write-Host "$($service.Name) [$($service.Port)] : ACTIF (PID $($connection.OwningProcess))" -ForegroundColor Green
    } else {
        Write-Host "$($service.Name) [$($service.Port)] : ARRETE" -ForegroundColor Red
    }
}

Write-Host "====================================="
