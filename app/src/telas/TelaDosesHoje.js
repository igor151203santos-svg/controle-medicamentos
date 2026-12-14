import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { adiarDose, buscarDosesDoDia, tomarDose } from '../api';
import CartaoDose from '../componentes/CartaoDose';
import { cores, tamanhos } from '../estilo';
import { dataPorExtenso, hora } from '../formatar';

const ATUALIZAR_A_CADA_MS = 60 * 1000; // a tela se atualiza sozinha a cada minuto

// A tela principal do idoso: os remédios de hoje (RF07).
export default function TelaDosesHoje({ usuario, token, aoSair }) {
  const [doses, setDoses] = useState([]);
  const [carregando, setCarregando] = useState(true);
  const [atualizando, setAtualizando] = useState(false);
  const [erroLista, setErroLista] = useState('');
  const [aviso, setAviso] = useState(null); // { tipo: 'sucesso' | 'atencao' | 'erro', texto }
  const [ocupada, setOcupada] = useState(null); // id da dose com um botão em andamento
  const [agora, setAgora] = useState(new Date());
  const temporizadorAviso = useRef(null);

  // useCallback "guarda" a função para ela não ser recriada a cada desenho da tela.
  const carregar = useCallback(async () => {
    try {
      setDoses(await buscarDosesDoDia(token, usuario.id_usuario));
      setErroLista('');
    } catch (e) {
      setErroLista(e.message);
    } finally {
      setAgora(new Date());
      setCarregando(false);
      setAtualizando(false);
    }
  }, [token, usuario.id_usuario]);

  // Carrega ao abrir e depois de minuto em minuto. O "return" limpa o
  // relógio quando a tela fecha (senão ele continuaria rodando à toa).
  useEffect(() => {
    carregar();
    const relogio = setInterval(carregar, ATUALIZAR_A_CADA_MS);
    return () => {
      clearInterval(relogio);
      clearTimeout(temporizadorAviso.current);
    };
  }, [carregar]);

  function mostrarAviso(tipo, texto) {
    setAviso({ tipo, texto });
    clearTimeout(temporizadorAviso.current);
    temporizadorAviso.current = setTimeout(() => setAviso(null), 6000);
  }

  async function aoTomar(dose) {
    setOcupada(dose.id_dose);
    try {
      const resposta = await tomarDose(token, dose.id_dose);
      if (resposta.estoque_baixo) {
        mostrarAviso(
          'atencao',
          `Dose registrada! Atenção: o ${dose.medicamento} está acabando (restam ${resposta.estoque_atual}). Seu cuidador foi avisado.`,
        );
      } else {
        mostrarAviso('sucesso', `Muito bem! ${dose.medicamento} registrado.`);
      }
      await carregar();
    } catch (e) {
      mostrarAviso('erro', e.message);
    } finally {
      setOcupada(null);
    }
  }

  async function aoAdiar(dose) {
    setOcupada(dose.id_dose);
    try {
      const resposta = await adiarDose(token, dose.id_dose);
      mostrarAviso('sucesso', `Combinado! Vou lembrar de novo às ${hora(resposta.adiada_ate)}.`);
      await carregar();
    } catch (e) {
      mostrarAviso('erro', e.message);
    } finally {
      setOcupada(null);
    }
  }

  const tomadas = doses.filter((d) => d.status === 'TOMADA').length;
  const primeiroNome = usuario.nome.split(' ')[0];
  const corAviso = {
    sucesso: [cores.sucessoFundo, cores.sucesso],
    atencao: [cores.atencaoFundo, cores.atencao],
    erro: [cores.erroFundo, cores.erro],
  };

  return (
    <View style={estilos.tela}>
      {/* Cabeçalho */}
      <View style={estilos.cabecalho}>
        <View style={{ flex: 1 }}>
          <Text style={estilos.ola} role="heading">
            Olá, {primeiroNome}!
          </Text>
          <Text style={estilos.data}>{dataPorExtenso(agora)}</Text>
        </View>
        <Pressable onPress={aoSair} role="button" accessibilityLabel="Sair" style={estilos.sair}>
          <Text style={estilos.sairTexto}>Sair</Text>
        </Pressable>
      </View>

      {/* Aviso depois de apertar um botão */}
      {aviso ? (
        <Text
          role="alert"
          style={[
            estilos.aviso,
            { backgroundColor: corAviso[aviso.tipo][0], color: corAviso[aviso.tipo][1], borderColor: corAviso[aviso.tipo][1] },
          ]}
        >
          {aviso.texto}
        </Text>
      ) : null}

      <ScrollView
        contentContainerStyle={estilos.conteudo}
        // "Puxar para baixo para atualizar", como em outros apps
        refreshControl={
          <RefreshControl
            refreshing={atualizando}
            onRefresh={() => {
              setAtualizando(true);
              carregar();
            }}
          />
        }
      >
        <Text style={estilos.secao}>Seus remédios de hoje</Text>

        {carregando ? (
          <ActivityIndicator size="large" color={cores.primaria} style={{ marginTop: 40 }} />
        ) : erroLista ? (
          <View style={estilos.vazio}>
            <Text style={estilos.vazioTexto}>{erroLista}</Text>
            <Pressable style={estilos.tentarDeNovo} onPress={carregar} role="button">
              <Text style={estilos.tentarDeNovoTexto}>Tentar de novo</Text>
            </Pressable>
          </View>
        ) : doses.length === 0 ? (
          <View style={estilos.vazio}>
            <Text style={estilos.vazioEmoji}>🌿</Text>
            <Text style={estilos.vazioTexto}>Nenhum remédio para hoje.</Text>
          </View>
        ) : (
          <>
            {/* Progresso do dia */}
            <View style={estilos.progresso} accessibilityLabel={`${tomadas} de ${doses.length} remédios tomados`}>
              <Text style={estilos.progressoTexto}>
                {tomadas} de {doses.length} tomados
              </Text>
              <View style={estilos.barra}>
                <View style={[estilos.barraCheia, { width: `${(100 * tomadas) / doses.length}%` }]} />
              </View>
            </View>

            {doses.map((dose) => (
              <CartaoDose
                key={dose.id_dose}
                dose={dose}
                agora={agora}
                ocupado={ocupada === dose.id_dose}
                aoTomar={aoTomar}
                aoAdiar={aoAdiar}
              />
            ))}
          </>
        )}
      </ScrollView>
    </View>
  );
}

const estilos = StyleSheet.create({
  tela: { flex: 1, backgroundColor: cores.fundo },
  cabecalho: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: cores.primaria,
    paddingHorizontal: tamanhos.espaco,
    paddingTop: 48, // espaço para a barra de status do celular
    paddingBottom: 18,
  },
  ola: { fontSize: 30, fontWeight: 'bold', color: '#fff' },
  data: { fontSize: 19, color: '#DCE7F7', marginTop: 2 },
  sair: { borderWidth: 2, borderColor: '#fff', borderRadius: tamanhos.raio, paddingHorizontal: 14, paddingVertical: 8 },
  sairTexto: { color: '#fff', fontSize: 18, fontWeight: 'bold' },
  aviso: {
    fontSize: 19,
    fontWeight: '600',
    margin: tamanhos.espaco,
    marginBottom: 0,
    padding: 14,
    borderRadius: tamanhos.raio,
    borderWidth: 2,
  },
  conteudo: { padding: tamanhos.espaco, paddingBottom: 40, width: '100%', maxWidth: 560, alignSelf: 'center' },
  secao: { fontSize: 24, fontWeight: 'bold', color: cores.texto, marginBottom: 12 },
  progresso: { marginBottom: 18 },
  progressoTexto: { fontSize: 20, color: cores.texto, marginBottom: 8 },
  barra: { height: 14, backgroundColor: '#DDE2E8', borderRadius: 7, overflow: 'hidden' },
  barraCheia: { height: '100%', backgroundColor: cores.sucesso },
  vazio: { alignItems: 'center', marginTop: 40, gap: 12 },
  vazioEmoji: { fontSize: 48 },
  vazioTexto: { fontSize: tamanhos.texto, color: cores.textoSuave, textAlign: 'center' },
  tentarDeNovo: { borderWidth: 2, borderColor: cores.primaria, borderRadius: tamanhos.raio, padding: 12 },
  tentarDeNovoTexto: { color: cores.primaria, fontSize: 19, fontWeight: 'bold' },
});
