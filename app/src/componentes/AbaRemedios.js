import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { listarMedicamentos } from '../api';
import { cores, tamanhos } from '../estilo';
import { BotaoSecundario } from './formulario';

// Os remédios do idoso e quanto tem de cada um (RF03, RF09).
export default function AbaRemedios({ token, idoso, navegar }) {
  const idIdoso = idoso.id_usuario;
  const [remedios, setRemedios] = useState(null);
  const [erro, setErro] = useState('');

  useEffect(() => {
    listarMedicamentos(token, idIdoso).then(setRemedios).catch((e) => setErro(e.message));
  }, [token, idIdoso]);

  if (erro) return <Text style={estilos.erro}>{erro}</Text>;
  if (!remedios) return <ActivityIndicator size="large" color={cores.primaria} style={{ marginTop: 40 }} />;

  // Os que estão acabando aparecem primeiro.
  const ordenados = [...remedios].sort((a, b) => b.estoque_baixo - a.estoque_baixo);

  return (
    <ScrollView contentContainerStyle={estilos.conteudo}>
      <View style={estilos.acoes}>
        <View style={{ flex: 1 }}>
          <BotaoSecundario texto="+ Remédio" aoApertar={() => navegar.irPara('formRemedio', { idoso })} />
        </View>
        <View style={{ flex: 1 }}>
          <BotaoSecundario texto="+ Horários" aoApertar={() => navegar.irPara('formPrescricao', { idoso })} />
        </View>
      </View>

      <Text style={estilos.secao}>Remédios ({remedios.length})</Text>
      {remedios.length === 0 ? <Text style={estilos.vazio}>Nenhum remédio cadastrado.</Text> : null}

      {ordenados.map((r) => (
        <View key={r.id_medicamento} style={[estilos.cartao, r.estoque_baixo && estilos.cartaoBaixo]}>
          <View style={{ flex: 1 }}>
            <Text style={estilos.nome}>
              {r.nome} {r.concentracao ?? ''}
            </Text>
            {r.principio_ativo ? <Text style={estilos.detalhe}>{r.principio_ativo}</Text> : null}
            {r.estoque_baixo ? (
              <Text style={estilos.alerta}>⚠️ Acabando: compre mais</Text>
            ) : null}
            <Pressable
              onPress={() => navegar.irPara('reporEstoque', { remedio: r })}
              role="button"
              accessibilityLabel={`Comprei mais ${r.nome}`}
              style={estilos.repor}
            >
              <Text style={estilos.reporTexto}>+ Comprei mais</Text>
            </Pressable>
          </View>
          <View style={estilos.estoque} accessibilityLabel={`Restam ${r.estoque_atual}`}>
            <Text style={[estilos.numero, r.estoque_baixo && { color: cores.atencao }]}>{r.estoque_atual}</Text>
            <Text style={estilos.unidade}>restam</Text>
          </View>
        </View>
      ))}
    </ScrollView>
  );
}

const estilos = StyleSheet.create({
  conteudo: { padding: tamanhos.espaco, paddingBottom: 40, width: '100%', maxWidth: 560, alignSelf: 'center' },
  acoes: { flexDirection: 'row', gap: 10, marginBottom: 20 },
  repor: { alignSelf: 'flex-start', marginTop: 8, paddingVertical: 6 },
  reporTexto: { fontSize: 17, color: cores.primaria, fontWeight: 'bold' },
  secao: { fontSize: 24, fontWeight: 'bold', color: cores.texto, marginBottom: 12 },
  cartao: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: cores.cartao,
    borderWidth: 2,
    borderColor: cores.borda,
    borderRadius: tamanhos.raio,
    padding: tamanhos.espaco,
    marginBottom: 12,
  },
  cartaoBaixo: { borderColor: cores.atencao, backgroundColor: cores.atencaoFundo },
  nome: { fontSize: 21, fontWeight: 'bold', color: cores.texto },
  detalhe: { fontSize: 17, color: cores.textoSuave, marginTop: 2 },
  alerta: { fontSize: 18, color: cores.atencao, fontWeight: '600', marginTop: 6 },
  estoque: { alignItems: 'center', minWidth: 64 },
  numero: { fontSize: 30, fontWeight: 'bold', color: cores.texto },
  unidade: { fontSize: 15, color: cores.textoSuave },
  vazio: { fontSize: tamanhos.texto, color: cores.textoSuave },
  erro: { fontSize: 19, color: cores.erro, margin: tamanhos.espaco },
});
