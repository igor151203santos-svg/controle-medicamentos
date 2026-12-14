import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { buscarIdoso, desvincularPessoa, vincularPessoa } from '../api';
import { cores, tamanhos } from '../estilo';
import { BotaoSecundario, Campo, MensagemErro } from './formulario';

// Pergunta "tem certeza?" antes de remover. No celular usa o Alert do
// sistema; no navegador, o confirm() (o Alert não funciona lá).
function confirmar(pergunta) {
  if (Platform.OS === 'web') return Promise.resolve(window.confirm(pergunta));
  return new Promise((resolver) =>
    Alert.alert('Confirmar', pergunta, [
      { text: 'Cancelar', style: 'cancel', onPress: () => resolver(false) },
      { text: 'Remover', style: 'destructive', onPress: () => resolver(true) },
    ]),
  );
}

// Quem acompanha o idoso: cuidadores e profissionais (RF02, AJUSTE 7).
export default function AbaPessoas({ token, usuario, idIdoso, aoAvisar }) {
  const [detalhe, setDetalhe] = useState(null);
  const [erro, setErro] = useState('');
  const [adicionando, setAdicionando] = useState(null); // 'cuidadores' | 'profissionais' | null
  const [email, setEmail] = useState('');
  const [salvando, setSalvando] = useState(false);
  const podeGerenciar = usuario.tipo !== 'profissional';

  const carregar = useCallback(() => {
    buscarIdoso(token, idIdoso).then(setDetalhe).catch((e) => setErro(e.message));
  }, [token, idIdoso]);
  useEffect(carregar, [carregar]);

  async function adicionar() {
    setSalvando(true);
    setErro('');
    try {
      setDetalhe(await vincularPessoa(token, idIdoso, adicionando, email));
      aoAvisar(adicionando === 'cuidadores' ? 'Cuidador(a) adicionado(a)!' : 'Profissional autorizado(a)!');
      setAdicionando(null);
      setEmail('');
    } catch (e) {
      setErro(e.message);
    } finally {
      setSalvando(false);
    }
  }

  async function remover(tipo, pessoa) {
    const souEu = pessoa.id_usuario === usuario.id_usuario;
    const pergunta = souEu
      ? 'Parar de acompanhar este idoso? Você não verá mais os dados dele.'
      : `Remover ${pessoa.nome}? A pessoa não verá mais os dados deste idoso.`;
    if (!(await confirmar(pergunta))) return;
    try {
      await desvincularPessoa(token, idIdoso, tipo, pessoa.id_usuario);
      aoAvisar(`${pessoa.nome} removido(a).`);
      carregar();
    } catch (e) {
      setErro(e.message);
    }
  }

  if (!detalhe) {
    return erro ? <Text style={estilos.erro}>{erro}</Text> : <ActivityIndicator size="large" color={cores.primaria} style={{ marginTop: 40 }} />;
  }

  // Chamada como função ({secao(...)}) e não como <Secao />: um componente
  // criado DENTRO de outro é recriado a cada letra digitada, e o campo de
  // e-mail perderia o foco (o teclado fecharia).
  function secao({ titulo, tipo, pessoas, descrever }) {
    return (
      <View style={{ marginBottom: 24 }}>
        <Text style={estilos.secao}>{titulo}</Text>
        {pessoas.length === 0 ? <Text style={estilos.vazio}>Ninguém ainda.</Text> : null}
        {pessoas.map((p) => (
          <View key={p.id_usuario} style={estilos.pessoa}>
            <View style={{ flex: 1 }}>
              <Text style={estilos.nome}>
                {p.nome}
                {p.id_usuario === usuario.id_usuario ? ' (você)' : ''}
              </Text>
              <Text style={estilos.detalhe}>{descrever(p)}</Text>
            </View>
            {podeGerenciar ? (
              <Pressable onPress={() => remover(tipo, p)} role="button" accessibilityLabel={`Remover ${p.nome}`} style={estilos.remover}>
                <Text style={estilos.removerTexto}>Remover</Text>
              </Pressable>
            ) : null}
          </View>
        ))}
        {podeGerenciar && adicionando !== tipo ? (
          <BotaoSecundario
            texto={tipo === 'cuidadores' ? '+ Adicionar cuidador' : '+ Autorizar profissional'}
            aoApertar={() => {
              setAdicionando(tipo);
              setEmail('');
              setErro('');
            }}
          />
        ) : null}
        {adicionando === tipo ? (
          <View style={estilos.caixaAdicionar}>
            <Campo
              rotulo="E-mail da pessoa"
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
              dica="Ela precisa já ter criado a conta dela no app."
              autoFocus
            />
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <View style={{ flex: 1 }}>
                <BotaoSecundario texto="Cancelar" cor={cores.textoSuave} aoApertar={() => setAdicionando(null)} />
              </View>
              <Pressable style={[estilos.confirmar, salvando && { opacity: 0.6 }]} onPress={adicionar} disabled={salvando} role="button" accessibilityLabel="Adicionar">
                <Text style={estilos.confirmarTexto}>{salvando ? '...' : 'Adicionar'}</Text>
              </Pressable>
            </View>
          </View>
        ) : null}
      </View>
    );
  }

  return (
    <ScrollView contentContainerStyle={estilos.conteudo} keyboardShouldPersistTaps="handled">
      <MensagemErro texto={erro} />
      {secao({
        titulo: 'Cuidadores',
        tipo: 'cuidadores',
        pessoas: detalhe.cuidadores,
        descrever: (p) => [p.parentesco, p.telefone || p.email].filter(Boolean).join(' · '),
      })}
      {secao({
        titulo: 'Profissionais de saúde',
        tipo: 'profissionais',
        pessoas: detalhe.profissionais,
        descrever: (p) => [p.especialidade, p.registro_profissional].filter(Boolean).join(' · '),
      })}
    </ScrollView>
  );
}

const estilos = StyleSheet.create({
  conteudo: { padding: tamanhos.espaco, paddingBottom: 40, width: '100%', maxWidth: 560, alignSelf: 'center' },
  secao: { fontSize: 22, fontWeight: 'bold', color: cores.texto, marginBottom: 12 },
  vazio: { fontSize: 18, color: cores.textoSuave, marginBottom: 12 },
  pessoa: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: cores.cartao,
    borderWidth: 2,
    borderColor: cores.borda,
    borderRadius: tamanhos.raio,
    padding: 14,
    marginBottom: 10,
    gap: 10,
  },
  nome: { fontSize: 20, fontWeight: 'bold', color: cores.texto },
  detalhe: { fontSize: 17, color: cores.textoSuave, marginTop: 2 },
  remover: { padding: 10 },
  removerTexto: { fontSize: 17, color: cores.erro, fontWeight: 'bold' },
  caixaAdicionar: { backgroundColor: cores.cartao, borderRadius: tamanhos.raio, padding: 14, borderWidth: 2, borderColor: cores.primaria },
  confirmar: { flex: 1, backgroundColor: cores.primaria, borderRadius: tamanhos.raio, alignItems: 'center', justifyContent: 'center', minHeight: 52 },
  confirmarTexto: { color: '#fff', fontSize: 18, fontWeight: 'bold' },
  erro: { fontSize: 19, color: cores.erro, margin: tamanhos.espaco },
});
