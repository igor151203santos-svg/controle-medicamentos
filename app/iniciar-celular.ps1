# Inicia o Expo para abrir o app no celular (Expo Go), na mesma rede Wi-Fi.
# Uso (dentro da pasta app):  .\iniciar-celular.ps1
# O IP abaixo e o do PC na rede de casa. Se mudar, ajuste aqui e no arquivo .env.
$env:REACT_NATIVE_PACKAGER_HOSTNAME = '192.168.0.100'
Remove-Item Env:CI -ErrorAction SilentlyContinue
npx.cmd expo start --lan --port 8081
