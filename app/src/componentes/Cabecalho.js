import { Pressable, StyleSheet, Text, View } from 'react-native';

import { cores, tamanhos } from '../estilo';

// A faixa azul do topo, igual em todas as telas.
// "aoVoltar" mostra a seta à esquerda; "aoSair" mostra o botão Sair à direita.
export default function Cabecalho({ titulo, subtitulo, aoVoltar, aoSair }) {
  return (
    <View style={estilos.cabecalho}>
      {aoVoltar ? (
        <Pressable onPress={aoVoltar} role="button" accessibilityLabel="Voltar" style={estilos.voltar}>
          <Text style={estilos.voltarTexto}>‹</Text>
        </Pressable>
      ) : null}
      <View style={{ flex: 1 }}>
        <Text style={estilos.titulo} role="heading" numberOfLines={1}>
          {titulo}
        </Text>
        {subtitulo ? <Text style={estilos.subtitulo}>{subtitulo}</Text> : null}
      </View>
      {aoSair ? (
        <Pressable onPress={aoSair} role="button" accessibilityLabel="Sair" style={estilos.sair}>
          <Text style={estilos.sairTexto}>Sair</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const estilos = StyleSheet.create({
  cabecalho: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: cores.primaria,
    paddingHorizontal: tamanhos.espaco,
    paddingTop: 48, // espaço para a barra de status do celular
    paddingBottom: 18,
    gap: 12,
  },
  voltar: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  voltarTexto: { color: '#fff', fontSize: 44, lineHeight: 46, fontWeight: 'bold' },
  titulo: { fontSize: 28, fontWeight: 'bold', color: '#fff' },
  subtitulo: { fontSize: 18, color: '#DCE7F7', marginTop: 2 },
  sair: { borderWidth: 2, borderColor: '#fff', borderRadius: tamanhos.raio, paddingHorizontal: 14, paddingVertical: 8 },
  sairTexto: { color: '#fff', fontSize: 18, fontWeight: 'bold' },
});
