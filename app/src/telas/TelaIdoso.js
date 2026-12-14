import { useEffect } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import AbaAdesao from '../componentes/AbaAdesao';
import AbaPessoas from '../componentes/AbaPessoas';
import AbaRemedios from '../componentes/AbaRemedios';
import Cabecalho from '../componentes/Cabecalho';
import ListaDosesHoje from '../componentes/ListaDosesHoje';
import { cores, tamanhos } from '../estilo';
import { idade } from '../formatar';

const ABAS = [
  { chave: 'hoje', nome: 'Hoje' },
  { chave: 'remedios', nome: 'Remédios' },
  { chave: 'adesao', nome: 'Adesão' },
  { chave: 'pessoas', nome: 'Pessoas' },
];

// Tudo sobre um idoso, para o cuidador ou o profissional.
// "aba" e "aviso" ficam guardados na pilha de navegação (navegar.atualizar),
// para não se perderem quando abrimos um formulário e voltamos.
export default function TelaIdoso({ usuario, token, navegar, idoso, aba = 'hoje', aviso }) {
  const ehProfissional = usuario.tipo === 'profissional';
  const setAba = (nova) => navegar.atualizar({ aba: nova });
  const avisar = (texto) => navegar.atualizar({ aviso: texto });

  // O aviso ("Remédio cadastrado!") some sozinho depois de 5 segundos.
  useEffect(() => {
    if (!aviso) return undefined;
    const t = setTimeout(() => navegar.atualizar({ aviso: null }), 5000);
    return () => clearTimeout(t);
  }, [aviso]);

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

      {aviso ? (
        <Text style={estilos.aviso} role="alert">
          ✓ {aviso}
        </Text>
      ) : null}

      {aba === 'hoje' ? (
        <ListaDosesHoje
          token={token}
          idIdoso={idoso.id_usuario}
          nomeIdoso={idoso.nome}
          somenteLeitura={ehProfissional}
          titulo="Remédios de hoje"
        />
      ) : null}
      {aba === 'remedios' ? <AbaRemedios token={token} idoso={idoso} navegar={navegar} /> : null}
      {aba === 'adesao' ? <AbaAdesao token={token} idIdoso={idoso.id_usuario} /> : null}
      {aba === 'pessoas' ? (
        <AbaPessoas token={token} usuario={usuario} idIdoso={idoso.id_usuario} aoAvisar={avisar} />
      ) : null}
    </View>
  );
}

const estilos = StyleSheet.create({
  tela: { flex: 1, backgroundColor: cores.fundo },
  abas: { flexDirection: 'row', backgroundColor: cores.cartao, borderBottomWidth: 1, borderBottomColor: cores.borda },
  aba: { flex: 1, paddingVertical: 16, alignItems: 'center', borderBottomWidth: 4, borderBottomColor: 'transparent' },
  abaAtiva: { borderBottomColor: cores.primaria },
  abaTexto: { fontSize: 17, color: cores.textoSuave, fontWeight: '600' },
  aviso: {
    fontSize: 18,
    fontWeight: '600',
    color: cores.sucesso,
    backgroundColor: cores.sucessoFundo,
    borderColor: cores.sucesso,
    borderWidth: 2,
    borderRadius: tamanhos.raio,
    padding: 12,
    margin: tamanhos.espaco,
    marginBottom: 0,
  },
  abaTextoAtiva: { color: cores.primaria, fontWeight: 'bold' },
});
