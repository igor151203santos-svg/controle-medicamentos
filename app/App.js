// O "cérebro" do app: decide qual tela mostrar.
//   - carregando: ainda conferindo se há um login salvo
//   - sem usuário: tela de login
//   - com usuário: tela inicial
import { useEffect, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';

import { buscarUsuarioLogado } from './src/api';
import { apagarToken, lerToken, salvarToken } from './src/sessao';
import { cores } from './src/estilo';
import TelaInicio from './src/telas/TelaInicio';
import TelaLogin from './src/telas/TelaLogin';

export default function App() {
  const [carregando, setCarregando] = useState(true);
  const [usuario, setUsuario] = useState(null);

  // useEffect com [] roda UMA vez, quando o app abre:
  // se já existe um token salvo, tentamos usá-lo.
  useEffect(() => {
    async function restaurarLogin() {
      const token = await lerToken();
      if (token) {
        try {
          setUsuario(await buscarUsuarioLogado(token));
        } catch {
          await apagarToken(); // token vencido ou inválido: pede login de novo
        }
      }
      setCarregando(false);
    }
    restaurarLogin();
  }, []);

  async function aoEntrar(token) {
    const dados = await buscarUsuarioLogado(token);
    await salvarToken(token);
    setUsuario(dados);
  }

  async function aoSair() {
    await apagarToken();
    setUsuario(null);
  }

  let tela;
  if (carregando) {
    tela = (
      <View style={{ flex: 1, justifyContent: 'center', backgroundColor: cores.fundo }}>
        <ActivityIndicator size="large" color={cores.primaria} />
      </View>
    );
  } else if (usuario) {
    tela = <TelaInicio usuario={usuario} aoSair={aoSair} />;
  } else {
    tela = <TelaLogin aoEntrar={aoEntrar} />;
  }

  return (
    <>
      {tela}
      <StatusBar style="dark" />
    </>
  );
}
