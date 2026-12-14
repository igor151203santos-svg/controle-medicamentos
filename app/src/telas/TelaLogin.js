import { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { entrar } from '../api';
import { cores, tamanhos } from '../estilo';

// Uma "tela" é só uma função que devolve o que aparece.
// "aoEntrar" é uma função que o App.js passa para sabermos quando o login deu certo.
export default function TelaLogin({ aoEntrar }) {
  // useState = uma "variável da tela". Quando ela muda, a tela se redesenha.
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [erro, setErro] = useState('');
  const [carregando, setCarregando] = useState(false);

  async function tentarEntrar() {
    if (!email.trim() || !senha) {
      setErro('Preencha o e-mail e a senha.');
      return;
    }
    setErro('');
    setCarregando(true);
    try {
      const token = await entrar(email, senha);
      await aoEntrar(token);
    } catch (e) {
      setErro(e.message);
      setCarregando(false);
    }
  }

  return (
    <KeyboardAvoidingView
      style={estilos.tela}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <View style={estilos.cartao}>
        <Text style={estilos.titulo} role="heading">
          Meus Remédios
        </Text>
        <Text style={estilos.subtitulo}>Entre na sua conta</Text>

        <Text style={estilos.rotulo}>E-mail</Text>
        <TextInput
          style={estilos.campo}
          value={email}
          onChangeText={setEmail}
          placeholder="seu@email.com"
          keyboardType="email-address"
          autoCapitalize="none"
          autoComplete="email"
          accessibilityLabel="E-mail"
          editable={!carregando}
        />

        <Text style={estilos.rotulo}>Senha</Text>
        <TextInput
          style={estilos.campo}
          value={senha}
          onChangeText={setSenha}
          placeholder="Sua senha"
          secureTextEntry
          autoComplete="password"
          accessibilityLabel="Senha"
          editable={!carregando}
          onSubmitEditing={tentarEntrar}
        />

        {erro ? (
          <Text style={estilos.erro} role="alert">
            {erro}
          </Text>
        ) : null}

        <Pressable
          style={({ pressed }) => [estilos.botao, pressed && { opacity: 0.8 }]}
          onPress={tentarEntrar}
          disabled={carregando}
          role="button"
          accessibilityLabel="Entrar"
        >
          {carregando ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={estilos.botaoTexto}>Entrar</Text>
          )}
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}

const estilos = StyleSheet.create({
  tela: {
    flex: 1,
    backgroundColor: cores.fundo,
    justifyContent: 'center',
    padding: tamanhos.espaco,
  },
  cartao: {
    backgroundColor: cores.cartao,
    borderRadius: tamanhos.raio,
    padding: tamanhos.espaco * 1.5,
    width: '100%',
    maxWidth: 480,
    alignSelf: 'center',
  },
  titulo: { fontSize: tamanhos.titulo, fontWeight: 'bold', color: cores.primaria },
  subtitulo: { fontSize: tamanhos.texto, color: cores.textoSuave, marginBottom: 24 },
  rotulo: { fontSize: tamanhos.texto, color: cores.texto, marginBottom: 6, fontWeight: '600' },
  campo: {
    fontSize: tamanhos.texto,
    borderWidth: 2,
    borderColor: cores.borda,
    borderRadius: tamanhos.raio,
    paddingHorizontal: 14,
    height: tamanhos.botaoAltura,
    marginBottom: 18,
    color: cores.texto,
    backgroundColor: '#fff',
  },
  erro: {
    fontSize: 18,
    color: cores.erro,
    backgroundColor: cores.erroFundo,
    padding: 12,
    borderRadius: tamanhos.raio,
    marginBottom: 16,
  },
  botao: {
    backgroundColor: cores.primaria,
    height: tamanhos.botaoAltura,
    borderRadius: tamanhos.raio,
    alignItems: 'center',
    justifyContent: 'center',
  },
  botaoTexto: { color: '#fff', fontSize: 22, fontWeight: 'bold' },
});
