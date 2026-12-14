// Guarda o token do login para o idoso não precisar entrar toda vez.
//
// No celular usamos o SecureStore: um cofre criptografado do sistema.
// No navegador ele não existe, então usamos o localStorage (só para testes).
import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';

const CHAVE = 'token';

export async function salvarToken(token) {
  if (Platform.OS === 'web') localStorage.setItem(CHAVE, token);
  else await SecureStore.setItemAsync(CHAVE, token);
}

export async function lerToken() {
  if (Platform.OS === 'web') return localStorage.getItem(CHAVE);
  return SecureStore.getItemAsync(CHAVE);
}

export async function apagarToken() {
  if (Platform.OS === 'web') localStorage.removeItem(CHAVE);
  else await SecureStore.deleteItemAsync(CHAVE);
}
