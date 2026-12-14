import { useEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';

import { buscarRelatorio } from '../api';
import { cores, tamanhos } from '../estilo';
import { hora } from '../formatar';

// Cor da porcentagem: verde (bom), laranja (atenção), vermelho (ruim).
function corDaAdesao(pct) {
  if (pct === null) return cores.textoSuave;
  if (pct >= 90) return cores.sucesso;
  if (pct >= 70) return cores.atencao;
  return cores.erro;
}

function textoPct(pct) {
  return pct === null ? '–' : `${Math.round(pct)}%`;
}

function diaCurto(textoDia) {
  const d = new Date(textoDia + 'T00:00:00');
  return d.toLocaleDateString('pt-BR', { weekday: 'short', day: 'numeric' }); // "seg., 14"
}

// Relatório de adesão dos últimos 7 dias (RF10).
export default function AbaAdesao({ token, idIdoso }) {
  const [rel, setRel] = useState(null);
  const [erro, setErro] = useState('');

  useEffect(() => {
    buscarRelatorio(token, idIdoso).then(setRel).catch((e) => setErro(e.message));
  }, [token, idIdoso]);

  if (erro) return <Text style={estilos.erro}>{erro}</Text>;
  if (!rel) return <ActivityIndicator size="large" color={cores.primaria} style={{ marginTop: 40 }} />;

  const cor = corDaAdesao(rel.adesao_percentual);

  return (
    <ScrollView contentContainerStyle={estilos.conteudo}>
      {/* Número grande */}
      <View style={estilos.destaque}>
        <Text style={estilos.legenda}>Últimos 7 dias</Text>
        <Text style={[estilos.grande, { color: cor }]}>{textoPct(rel.adesao_percentual)}</Text>
        <Text style={estilos.legenda}>das doses foram tomadas</Text>
        <Text style={estilos.contagem}>
          ✓ {rel.tomadas} tomadas · ✗ {rel.perdidas} não tomadas
        </Text>
        {rel.atraso_medio_minutos !== null ? (
          <Text style={estilos.legenda}>Atraso médio: {rel.atraso_medio_minutos} min</Text>
        ) : null}
      </View>

      {/* Por dia: barras */}
      <Text style={estilos.secao}>Dia a dia</Text>
      {rel.por_dia.length === 0 ? <Text style={estilos.vazio}>Sem doses no período.</Text> : null}
      {rel.por_dia.map((d) => (
        <View key={d.dia} style={estilos.linhaBarra}>
          <Text style={estilos.rotuloBarra}>{diaCurto(d.dia)}</Text>
          <View style={estilos.barra}>
            <View
              style={[
                estilos.barraCheia,
                { width: `${d.adesao_percentual ?? 0}%`, backgroundColor: corDaAdesao(d.adesao_percentual) },
              ]}
            />
          </View>
          <Text style={estilos.pctBarra}>{textoPct(d.adesao_percentual)}</Text>
        </View>
      ))}

      {/* Por remédio */}
      <Text style={[estilos.secao, { marginTop: 24 }]}>Por remédio</Text>
      {rel.por_medicamento.map((m) => (
        <View key={m.medicamento} style={estilos.linhaRemedio}>
          <Text style={estilos.nomeRemedio}>{m.medicamento}</Text>
          <Text style={[estilos.pctRemedio, { color: corDaAdesao(m.adesao_percentual) }]}>
            {textoPct(m.adesao_percentual)}
          </Text>
        </View>
      ))}

      {/* Doses não tomadas */}
      {rel.doses_perdidas.length > 0 ? (
        <>
          <Text style={[estilos.secao, { marginTop: 24 }]}>Doses não tomadas</Text>
          {rel.doses_perdidas.slice(0, 10).map((p) => (
            <Text key={p.horario_previsto + p.medicamento} style={estilos.perdida}>
              ✗ {new Date(p.horario_previsto).toLocaleDateString('pt-BR')} às {hora(p.horario_previsto)} ·{' '}
              {p.medicamento}
            </Text>
          ))}
        </>
      ) : null}
    </ScrollView>
  );
}

const estilos = StyleSheet.create({
  conteudo: { padding: tamanhos.espaco, paddingBottom: 40, width: '100%', maxWidth: 560, alignSelf: 'center' },
  destaque: {
    backgroundColor: cores.cartao,
    borderRadius: tamanhos.raio,
    padding: 20,
    alignItems: 'center',
    marginBottom: 24,
    borderWidth: 2,
    borderColor: cores.borda,
  },
  grande: { fontSize: 64, fontWeight: 'bold' },
  legenda: { fontSize: 18, color: cores.textoSuave },
  contagem: { fontSize: 19, color: cores.texto, marginTop: 10, fontWeight: '600' },
  secao: { fontSize: 22, fontWeight: 'bold', color: cores.texto, marginBottom: 12 },
  linhaBarra: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 10 },
  rotuloBarra: { fontSize: 17, color: cores.texto, width: 74 },
  barra: { flex: 1, height: 22, backgroundColor: '#DDE2E8', borderRadius: 6, overflow: 'hidden' },
  barraCheia: { height: '100%' },
  pctBarra: { fontSize: 17, fontWeight: 'bold', color: cores.texto, width: 52, textAlign: 'right' },
  linhaRemedio: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: cores.borda,
  },
  nomeRemedio: { fontSize: 19, color: cores.texto, flex: 1 },
  pctRemedio: { fontSize: 20, fontWeight: 'bold' },
  perdida: { fontSize: 18, color: cores.erro, marginBottom: 6 },
  vazio: { fontSize: tamanhos.texto, color: cores.textoSuave },
  erro: { fontSize: 19, color: cores.erro, margin: tamanhos.espaco },
});
