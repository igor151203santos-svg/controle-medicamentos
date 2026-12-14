import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';

import {
  buscarDosesDoDia,
  listarAlertas,
  listarIdosos,
  listarMedicamentos,
  marcarTodosAlertasComoLidos,
} from '../api';
import Cabecalho from '../componentes/Cabecalho';
import { BotaoSecundario } from '../componentes/formulario';
import { cores, tamanhos } from '../estilo';
import { dataPorExtenso, idade, quandoFoi } from '../formatar';

const ICONE_DO_ALERTA = { DOSE_PERDIDA: '✗', ESTOQUE_BAIXO: '⚠️', LEMBRETE: '⏰' };

// Painel do cuidador (e do profissional): avisos novos e a lista de
// idosos acompanhados, com um resumo do dia de cada um.
export default function TelaPainel({ usuario, token, navegar, aoSair, aviso }) {
  const [idosos, setIdosos] = useState([]); // cada item: { idoso, doses, remedios }
  const [alertas, setAlertas] = useState([]);
  const [carregando, setCarregando] = useState(true);
  const [atualizando, setAtualizando] = useState(false);
  const [erro, setErro] = useState('');

  const carregar = useCallback(async () => {
    try {
      const [lista, avisos] = await Promise.all([listarIdosos(token), listarAlertas(token)]);
      // Para cada idoso, busca as doses de hoje e os remédios AO MESMO TEMPO
      // (Promise.all), em vez de um depois do outro. Fica bem mais rápido.
      const completos = await Promise.all(
        lista.map(async (idoso) => {
          const [doses, remedios] = await Promise.all([
            buscarDosesDoDia(token, idoso.id_usuario),
            listarMedicamentos(token, idoso.id_usuario),
          ]);
          return { idoso, doses, remedios };
        }),
      );
      setIdosos(completos);
      setAlertas(avisos);
      setErro('');
    } catch (e) {
      setErro(e.message);
    } finally {
      setCarregando(false);
      setAtualizando(false);
    }
  }, [token]);

  useEffect(() => {
    carregar();
    const relogio = setInterval(carregar, 60 * 1000);
    return () => clearInterval(relogio);
  }, [carregar]);

  async function marcarLidos() {
    try {
      await marcarTodosAlertasComoLidos(token);
      setAlertas([]);
    } catch (e) {
      setErro(e.message);
    }
  }

  function abrirIdoso(idoso) {
    navegar.irPara('idoso', { idoso });
  }

  const primeiroNome = usuario.nome.split(' ')[0];

  useEffect(() => {
    if (!aviso) return undefined;
    const t = setTimeout(() => navegar.atualizar({ aviso: null }), 5000);
    return () => clearTimeout(t);
  }, [aviso]);

  return (
    <View style={estilos.tela}>
      <Cabecalho titulo={`Olá, ${primeiroNome}!`} subtitulo={dataPorExtenso()} aoSair={aoSair} />

      <ScrollView
        contentContainerStyle={estilos.conteudo}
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
        {carregando ? (
          <ActivityIndicator size="large" color={cores.primaria} style={{ marginTop: 40 }} />
        ) : erro ? (
          <Text style={estilos.erro} role="alert">
            {erro}
          </Text>
        ) : (
          <>
            {aviso ? (
              <Text style={estilos.sucesso} role="alert">
                ✓ {aviso}
              </Text>
            ) : null}

            {/* Avisos novos */}
            {alertas.length > 0 ? (
              <View style={estilos.blocoAvisos}>
                <View style={estilos.linhaTitulo}>
                  <Text style={estilos.secao}>Avisos ({alertas.length})</Text>
                  <Pressable onPress={marcarLidos} role="button" accessibilityLabel="Marcar todos os avisos como lidos">
                    <Text style={estilos.link}>Marcar como lidos</Text>
                  </Pressable>
                </View>
                {alertas.slice(0, 5).map((alerta) => {
                  const item = idosos.find((i) => i.idoso.id_usuario === alerta.id_idoso);
                  return (
                    <Pressable
                      key={alerta.id_alerta}
                      style={[estilos.aviso, alerta.tipo === 'DOSE_PERDIDA' && estilos.avisoPerdida]}
                      onPress={() => item && abrirIdoso(item.idoso)}
                      role="button"
                    >
                      <Text style={estilos.avisoIcone}>{ICONE_DO_ALERTA[alerta.tipo]}</Text>
                      <View style={{ flex: 1 }}>
                        <Text style={estilos.avisoTexto}>{alerta.mensagem}</Text>
                        <Text style={estilos.avisoQuando}>{quandoFoi(alerta.data_envio)}</Text>
                      </View>
                    </Pressable>
                  );
                })}
              </View>
            ) : null}

            {/* Idosos acompanhados */}
            <Text style={estilos.secao}>Quem você acompanha</Text>
            {idosos.length === 0 ? (
              <Text style={estilos.vazio}>
                Você ainda não acompanha ninguém. Peça para o idoso adicionar você pelo e-mail.
              </Text>
            ) : (
              idosos.map(({ idoso, doses, remedios }) => {
                const tomadas = doses.filter((d) => d.status === 'TOMADA').length;
                const perdidas = doses.filter((d) => d.status === 'PERDIDA').length;
                const acabando = remedios.filter((r) => r.estoque_baixo);
                const precisaAtencao = perdidas > 0 || acabando.length > 0;
                return (
                  <Pressable
                    key={idoso.id_usuario}
                    style={({ pressed }) => [
                      estilos.cartaoIdoso,
                      precisaAtencao && estilos.cartaoAtencao,
                      pressed && { opacity: 0.85 },
                    ]}
                    onPress={() => abrirIdoso(idoso)}
                    role="button"
                    accessibilityLabel={`Abrir ${idoso.nome}`}
                  >
                    <View style={estilos.linhaTitulo}>
                      <Text style={estilos.nomeIdoso}>{idoso.nome}</Text>
                      <Text style={estilos.seta}>›</Text>
                    </View>
                    <Text style={estilos.detalhe}>{idade(idoso.data_nascimento)} anos</Text>

                    <Text style={estilos.resumo}>
                      {doses.length === 0
                        ? 'Nenhum remédio para hoje'
                        : `Hoje: ${tomadas} de ${doses.length} tomados`}
                    </Text>
                    {perdidas > 0 ? (
                      <Text style={[estilos.resumo, { color: cores.erro }]}>
                        ✗ {perdidas} {perdidas === 1 ? 'dose não tomada' : 'doses não tomadas'}
                      </Text>
                    ) : null}
                    {acabando.length > 0 ? (
                      <Text style={[estilos.resumo, { color: cores.atencao }]}>
                        ⚠️ Acabando: {acabando.map((r) => r.nome).join(', ')}
                      </Text>
                    ) : null}
                  </Pressable>
                );
              })
            )}

            {usuario.tipo === 'cuidador' ? (
              <View style={{ marginTop: 8 }}>
                <BotaoSecundario texto="+ Cadastrar idoso" aoApertar={() => navegar.irPara('cadastrarIdoso')} />
              </View>
            ) : null}
          </>
        )}
      </ScrollView>
    </View>
  );
}

const estilos = StyleSheet.create({
  tela: { flex: 1, backgroundColor: cores.fundo },
  conteudo: { padding: tamanhos.espaco, paddingBottom: 40, width: '100%', maxWidth: 560, alignSelf: 'center' },
  secao: { fontSize: 24, fontWeight: 'bold', color: cores.texto, marginBottom: 12 },
  linhaTitulo: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  link: { fontSize: 18, color: cores.primaria, fontWeight: 'bold', marginBottom: 12 },
  blocoAvisos: { marginBottom: 20 },
  aviso: {
    flexDirection: 'row',
    gap: 12,
    backgroundColor: cores.atencaoFundo,
    borderLeftWidth: 6,
    borderLeftColor: cores.atencao,
    borderRadius: tamanhos.raio,
    padding: 14,
    marginBottom: 10,
  },
  avisoPerdida: { backgroundColor: cores.erroFundo, borderLeftColor: cores.erro },
  avisoIcone: { fontSize: 22 },
  avisoTexto: { fontSize: 18, color: cores.texto },
  avisoQuando: { fontSize: 16, color: cores.textoSuave, marginTop: 4 },
  cartaoIdoso: {
    backgroundColor: cores.cartao,
    borderWidth: 2,
    borderColor: cores.borda,
    borderRadius: tamanhos.raio,
    padding: tamanhos.espaco,
    marginBottom: 14,
  },
  cartaoAtencao: { borderColor: cores.atencao },
  nomeIdoso: { fontSize: 24, fontWeight: 'bold', color: cores.primaria, flex: 1 },
  seta: { fontSize: 36, color: cores.primaria, lineHeight: 36 },
  detalhe: { fontSize: 18, color: cores.textoSuave, marginBottom: 10 },
  resumo: { fontSize: 19, color: cores.texto, marginTop: 4, fontWeight: '600' },
  vazio: { fontSize: tamanhos.texto, color: cores.textoSuave },
  sucesso: {
    fontSize: 18,
    fontWeight: '600',
    color: cores.sucesso,
    backgroundColor: cores.sucessoFundo,
    borderWidth: 2,
    borderColor: cores.sucesso,
    borderRadius: tamanhos.raio,
    padding: 12,
    marginBottom: 16,
  },
  erro: { fontSize: 19, color: cores.erro, backgroundColor: cores.erroFundo, padding: 14, borderRadius: tamanhos.raio },
});
