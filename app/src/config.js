import Constants from 'expo-constants';
import { Platform } from 'react-native';

// Endereço do servidor (a API que fizemos em Python), descoberto sozinho:
// - No navegador: o mesmo computador que abriu a página (ex.: localhost).
// - No celular (Expo Go): o mesmo computador de onde o Expo enviou o app.
//   Assim, se o roteador trocar o IP do PC, nada precisa ser mudado.
// Para forçar outro endereço (ex.: servidor na internet), crie app/.env com:
//   EXPO_PUBLIC_API_URL=https://meu-servidor.com
const PORTA = 8000;

function descobrirEndereco() {
  if (process.env.EXPO_PUBLIC_API_URL) return process.env.EXPO_PUBLIC_API_URL;
  if (Platform.OS === 'web') return `http://${window.location.hostname}:${PORTA}`;
  // hostUri é algo como "192.168.0.103:8081" (o PC rodando o Expo).
  const computador = Constants.expoConfig?.hostUri?.split(':')[0];
  return computador ? `http://${computador}:${PORTA}` : `http://127.0.0.1:${PORTA}`;
}

export const API_URL = descobrirEndereco();
