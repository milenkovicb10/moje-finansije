$ErrorActionPreference = 'Stop'
$port = 4173
Write-Host "Moje finansije: http://localhost:$port"
Write-Host 'Zaustavi server sa Ctrl+C.'
node .\server.mjs $port
