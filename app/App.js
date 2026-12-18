// O "cérebro" do app: decide qual tela mostrar.
//   - carregando: ainda conferindo se há um login salvo
//   - sem usuário: tela de login
//   - idoso: "Doses de hoje"
//   - cuidador ou profissional: painel, que abre a tela de cada idoso
import { useEffect, useState } from 'react';
import { ActivityIndicator, BackHandler, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';

import { buscarUsuarioLogado } from './src/api';
import { cancelarAlarmes, configurarNotificacoes } from './src/notificacoes';
import { cores } from './src/estilo';
import { apagarToken, lerToken, salvarToken } from './src/sessao';
import TelaCadastrarIdoso from './src/telas/TelaCadastrarIdoso';
import TelaDosesHoje from './src/telas/TelaDosesHoje';
import TelaFormPrescricao from './src/telas/TelaFormPrescricao';
import TelaFormRemedio from './src/telas/TelaFormRemedio';
import TelaIdoso from './src/telas/TelaIdoso';
import TelaLogin from './src/telas/TelaLogin';
import TelaPainel from './src/telas/TelaPainel';
import TelaReporEstoque from './src/telas/TelaReporEstoque';

// Prepara as notificações uma vez, quando o app carrega.
configurarNotificacoes();

export default function App() {
  const [carregando, setCarregando] = useState(true);
  const [usuario, setUsuario] = useState(null);
  const [token, setToken] = useState(null); // as telas precisam dele para falar com o servidor

  // Navegação: uma "pilha" de telas, como uma pilha de cartas.
  // Abrir uma tela = colocar uma carta em cima. Voltar = tirar a de cima.
  // Ex.: [painel] -> abre a Rosa -> [painel, idoso Rosa] -> voltar -> [painel]
  const [pilha, setPilha] = useState([{ tela: 'inicio' }]);
  const telaAtual = pilha[pilha.length - 1];
  const navegar = {
    irPara: (tela, params = {}) => setPilha((p) => [...p, { tela, params }]),
    // voltar({ aviso: 'Salvo!' }) entrega o recado para a tela de baixo.
    voltar: (recado = {}) =>
      setPilha((p) => {
        if (p.length <= 1) return p;
        const anterior = p[p.length - 2];
        return [...p.slice(0, -2), { ...anterior, params: { ...anterior.params, ...recado } }];
      }),
    // Guarda algo na tela atual (ex.: qual aba está aberta), para não
    // perder quando abrir outra tela e voltar.
    atualizar: (params) =>
      setPilha((p) => {
        const atual = p[p.length - 1];
        return [...p.slice(0, -1), { ...atual, params: { ...atual.params, ...params } }];
      }),
  };

  // Botão "voltar" do Android: volta uma tela em vez de fechar o app.
  useEffect(() => {
    const assinatura = BackHandler.addEventListener('hardwareBackPress', () => {
      if (pilha.length > 1) {
        navegar.voltar();
        return true; // "já cuidei disso"
      }
      return false; // deixa o Android fechar o app
    });
    return () => assinatura.remove();
  }, [pilha.length]);

  // useEffect com [] roda UMA vez, quando o app abre:
  // se já existe um token salvo, tentamos usá-lo.
  useEffect(() => {
    async function restaurarLogin() {
      const tokenSalvo = await lerToken();
      if (tokenSalvo) {
        try {
          setUsuario(await buscarUsuarioLogado(tokenSalvo));
          setToken(tokenSalvo);
        } catch {
          await apagarToken(); // token vencido ou inválido: pede login de novo
        }
      }
      setCarregando(false);
    }
    restaurarLogin();
  }, []);

  async function aoEntrar(novoToken) {
    const dados = await buscarUsuarioLogado(novoToken);
    await salvarToken(novoToken);
    setToken(novoToken);
    setUsuario(dados);
    setPilha([{ tela: 'inicio' }]);
  }

  async function aoSair() {
    await cancelarAlarmes().catch(() => {}); // nenhum alarme deve tocar depois de sair
    await apagarToken();
    setToken(null);
    setUsuario(null);
  }

  let tela;
  if (carregando) {
    tela = (
      <View style={{ flex: 1, justifyContent: 'center', backgroundColor: cores.fundo }}>
        <ActivityIndicator size="large" color={cores.primaria} />
      </View>
    );
  } else if (!usuario) {
    tela = <TelaLogin aoEntrar={aoEntrar} />;
  } else if (usuario.tipo === 'idoso') {
    tela = <TelaDosesHoje usuario={usuario} token={token} aoSair={aoSair} />;
  } else {
    // Cuidador e profissional: cada nome da pilha vira uma tela.
    const TELAS = {
      inicio: TelaPainel,
      idoso: TelaIdoso,
      formRemedio: TelaFormRemedio,
      reporEstoque: TelaReporEstoque,
      formPrescricao: TelaFormPrescricao,
      cadastrarIdoso: TelaCadastrarIdoso,
    };
    const Tela = TELAS[telaAtual.tela] ?? TelaPainel;
    tela = <Tela usuario={usuario} token={token} navegar={navegar} aoSair={aoSair} {...telaAtual.params} />;
  }

  return (
    <>
      {tela}
      <StatusBar style="light" />
    </>
  );
}
