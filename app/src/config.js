// Endereço do servidor (a API que fizemos em Python).
//
// No navegador do computador, 127.0.0.1 funciona. No CELULAR, não:
// lá "127.0.0.1" é o próprio celular. Para testar no celular, crie o
// arquivo app/.env com o IP do seu computador na rede Wi-Fi, assim:
//   EXPO_PUBLIC_API_URL=http://192.168.0.10:8000
export const API_URL = process.env.EXPO_PUBLIC_API_URL || 'http://127.0.0.1:8000';
