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
import { cores, tamanhos } from '../estilo';
import { hora } from '../formatar';
import CartaoDose from './CartaoDose';

const ATUALIZAR_A_CADA_MS = 60 * 1000; // a tela se atualiza sozinha a cada minuto

// A lista de remédios de hoje de um idoso, com os botões (RF07).
// Usada pelo próprio idoso e pelo cuidador. "somenteLeitura" esconde os
// botões (o profissional acompanha, mas não marca dose).
// "titulo" é o texto acima da lista.
// aoMudarDoses (opcional): chamada sempre que a lista é carregada com sucesso.
// A tela do idoso usa para refazer os alarmes do celular.
export default function ListaDosesHoje({ token, idIdoso, nomeIdoso, somenteLeitura, titulo, aoMudarDoses }) {
  const [doses, setDoses] = useState([]);
  const [carregando, setCarregando] = useState(true);
  const [atualizando, setAtualizando] = useState(false);
  const [erroLista, setErroLista] = useState('');
  const [aviso, setAviso] = useState(null); // { tipo: 'sucesso' | 'atencao' | 'erro', texto }
  const [ocupada, setOcupada] = useState(null); // id da dose com um botão em andamento
  const [agora, setAgora] = useState(new Date());
  const temporizadorAviso = useRef(null);
  // Guardado num ref para não recriar "carregar" (e reiniciar o relógio) a cada desenho.
  const aoMudarDosesRef = useRef(aoMudarDoses);
  aoMudarDosesRef.current = aoMudarDoses;

  // useCallback "guarda" a função para ela não ser recriada a cada desenho da tela.
  const carregar = useCallback(async () => {
    try {
      setDoses(await buscarDosesDoDia(token, idIdoso));
      setErroLista('');
      aoMudarDosesRef.current?.();
    } catch (e) {
      setErroLista(e.message);
    } finally {
      setAgora(new Date());
      setCarregando(false);
      setAtualizando(false);
    }
  }, [token, idIdoso]);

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
          `Dose registrada! Atenção: o ${dose.medicamento} está acabando (restam ${resposta.estoque_atual}). ${nomeIdoso ? 'Os cuidadores foram avisados.' : 'Seu cuidador foi avisado.'}`,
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
  const corAviso = {
    sucesso: [cores.sucessoFundo, cores.sucesso],
    atencao: [cores.atencaoFundo, cores.atencao],
    erro: [cores.erroFundo, cores.erro],
  };

  return (
    <View style={estilos.tela}>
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
        <Text style={estilos.secao}>{titulo}</Text>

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
                aoTomar={somenteLeitura ? null : aoTomar}
                aoAdiar={somenteLeitura ? null : aoAdiar}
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
