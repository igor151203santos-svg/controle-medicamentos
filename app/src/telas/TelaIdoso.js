import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import AbaAdesao from '../componentes/AbaAdesao';
import AbaRemedios from '../componentes/AbaRemedios';
import Cabecalho from '../componentes/Cabecalho';
import ListaDosesHoje from '../componentes/ListaDosesHoje';
import { cores, tamanhos } from '../estilo';
import { idade } from '../formatar';

const ABAS = [
  { chave: 'hoje', nome: 'Hoje' },
  { chave: 'remedios', nome: 'Remédios' },
  { chave: 'adesao', nome: 'Adesão' },
];

// Tudo sobre um idoso, para o cuidador ou o profissional.
export default function TelaIdoso({ usuario, token, navegar, idoso }) {
  const [aba, setAba] = useState('hoje');
  const ehProfissional = usuario.tipo === 'profissional';

  return (
    <View style={estilos.tela}>
      <Cabecalho
        titulo={idoso.nome}
        subtitulo={`${idade(idoso.data_nascimento)} anos`}
        aoVoltar={navegar.voltar}
      />

      {/* Abas */}
      <View style={estilos.abas} role="tablist">
        {ABAS.map(({ chave, nome }) => {
          const ativa = aba === chave;
          return (
            <Pressable
              key={chave}
              onPress={() => setAba(chave)}
              style={[estilos.aba, ativa && estilos.abaAtiva]}
              role="tab"
              accessibilityLabel={nome}
              aria-selected={ativa}
            >
              <Text style={[estilos.abaTexto, ativa && estilos.abaTextoAtiva]}>{nome}</Text>
            </Pressable>
          );
        })}
      </View>

      {aba === 'hoje' ? (
        <ListaDosesHoje
          token={token}
          idIdoso={idoso.id_usuario}
          nomeIdoso={idoso.nome}
          somenteLeitura={ehProfissional}
          titulo="Remédios de hoje"
        />
      ) : null}
      {aba === 'remedios' ? <AbaRemedios token={token} idIdoso={idoso.id_usuario} /> : null}
      {aba === 'adesao' ? <AbaAdesao token={token} idIdoso={idoso.id_usuario} /> : null}
    </View>
  );
}

const estilos = StyleSheet.create({
  tela: { flex: 1, backgroundColor: cores.fundo },
  abas: { flexDirection: 'row', backgroundColor: cores.cartao, borderBottomWidth: 1, borderBottomColor: cores.borda },
  aba: { flex: 1, paddingVertical: 16, alignItems: 'center', borderBottomWidth: 4, borderBottomColor: 'transparent' },
  abaAtiva: { borderBottomColor: cores.primaria },
  abaTexto: { fontSize: 19, color: cores.textoSuave, fontWeight: '600' },
  abaTextoAtiva: { color: cores.primaria, fontWeight: 'bold' },
});
