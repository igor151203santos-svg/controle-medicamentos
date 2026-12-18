# Inicia o Expo para abrir o app no celular (Expo Go), na mesma rede Wi-Fi.
# Uso (dentro da pasta app):  powershell -ExecutionPolicy Bypass -File .\iniciar-celular.ps1
# Descobre sozinho o IP do PC na rede de casa (ele pode mudar de um dia para o outro).
$ip = (Get-NetIPConfiguration | Where-Object { $_.IPv4DefaultGateway -ne $null } | Select-Object -First 1).IPv4Address.IPAddress
Write-Host "IP do computador: $ip  ->  no Expo Go: exp://${ip}:8081"
$env:REACT_NATIVE_PACKAGER_HOSTNAME = $ip
Remove-Item Env:CI -ErrorAction SilentlyContinue
npx.cmd expo start --lan --port 8081
