// Peças de formulário reaproveitadas em todas as telas de cadastro.
// Assim todos os formulários têm a mesma cara e o mesmo tamanho de letra.
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { cores, tamanhos } from '../estilo';
import Cabecalho from './Cabecalho';

// Moldura de uma tela de formulário: cabeçalho com "voltar" + conteúdo rolável.
export function TelaFormulario({ titulo, subtitulo, aoVoltar, children }) {
  return (
    <View style={{ flex: 1, backgroundColor: cores.fundo }}>
      <Cabecalho titulo={titulo} subtitulo={subtitulo} aoVoltar={aoVoltar} />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={estilos.conteudo} keyboardShouldPersistTaps="handled">
          {children}
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

// Campo de texto com rótulo, dica e mensagem de erro.
// "...resto" repassa qualquer outra propriedade para o TextInput.
export function Campo({ rotulo, dica, erro, obrigatorio, ...resto }) {
  return (
    <View style={estilos.grupo}>
      <Text style={estilos.rotulo}>
        {rotulo}
        {obrigatorio ? <Text style={{ color: cores.erro }}> *</Text> : null}
      </Text>
      <TextInput
        style={[estilos.campo, erro && { borderColor: cores.erro }]}
        placeholderTextColor="#8A8F98"
        accessibilityLabel={rotulo}
        {...resto}
      />
      {erro ? <Text style={estilos.erroCampo}>{erro}</Text> : dica ? <Text style={estilos.dica}>{dica}</Text> : null}
    </View>
  );
}

// Botões de escolha ("1x ao dia", "2x ao dia"...): só um fica marcado.
export function Opcoes({ rotulo, opcoes, valor, aoMudar, dica }) {
  return (
    <View style={estilos.grupo} role="radiogroup" accessibilityLabel={rotulo}>
      <Text style={estilos.rotulo}>{rotulo}</Text>
      <View style={estilos.opcoes}>
        {opcoes.map((op) => {
          const marcada = op.valor === valor;
          return (
            <Pressable
              key={String(op.valor)}
              onPress={() => aoMudar(op.valor)}
              style={[estilos.opcao, marcada && estilos.opcaoMarcada]}
              role="radio"
              aria-checked={marcada}
              accessibilityLabel={op.rotulo}
            >
              <Text style={[estilos.opcaoTexto, marcada && estilos.opcaoTextoMarcada]}>{op.rotulo}</Text>
            </Pressable>
          );
        })}
      </View>
      {dica ? <Text style={estilos.dica}>{dica}</Text> : null}
    </View>
  );
}

// Número com botões − e + (mais fácil que digitar no celular).
export function Contador({ rotulo, valor, aoMudar, minimo = 0, maximo = 9999, passo = 1, dica }) {
  const mudar = (delta) => aoMudar(Math.min(maximo, Math.max(minimo, valor + delta)));
  return (
    <View style={estilos.grupo}>
      <Text style={estilos.rotulo}>{rotulo}</Text>
      <View style={estilos.contador}>
        <Pressable
          style={estilos.botaoContador}
          onPress={() => mudar(-passo)}
          role="button"
          accessibilityLabel={`Diminuir ${rotulo}`}
        >
          <Text style={estilos.botaoContadorTexto}>−</Text>
        </Pressable>
        <TextInput
          style={estilos.numero}
          value={String(valor)}
          onChangeText={(t) => {
            const n = parseInt(t.replace(/\D/g, '') || '0', 10);
            aoMudar(Math.min(maximo, Math.max(minimo, n)));
          }}
          keyboardType="number-pad"
          accessibilityLabel={rotulo}
        />
        <Pressable
          style={estilos.botaoContador}
          onPress={() => mudar(passo)}
          role="button"
          accessibilityLabel={`Aumentar ${rotulo}`}
        >
          <Text style={estilos.botaoContadorTexto}>+</Text>
        </Pressable>
      </View>
      {dica ? <Text style={estilos.dica}>{dica}</Text> : null}
    </View>
  );
}

export function BotaoPrincipal({ texto, aoApertar, carregando }) {
  return (
    <Pressable
      style={({ pressed }) => [estilos.botao, pressed && { opacity: 0.85 }]}
      onPress={aoApertar}
      disabled={carregando}
      role="button"
      accessibilityLabel={texto}
    >
      {carregando ? <ActivityIndicator color="#fff" /> : <Text style={estilos.botaoTexto}>{texto}</Text>}
    </Pressable>
  );
}

export function BotaoSecundario({ texto, aoApertar, cor = cores.primaria }) {
  return (
    <Pressable
      style={({ pressed }) => [estilos.botaoSec, { borderColor: cor }, pressed && { opacity: 0.7 }]}
      onPress={aoApertar}
      role="button"
      accessibilityLabel={texto}
    >
      <Text style={[estilos.botaoSecTexto, { color: cor }]}>{texto}</Text>
    </Pressable>
  );
}

export function MensagemErro({ texto }) {
  if (!texto) return null;
  return (
    <Text style={estilos.erroGeral} role="alert">
      {texto}
    </Text>
  );
}

// Caixa de destaque (ex.: "Horários: 08:00 e 20:00")
export function Resumo({ children }) {
  return <View style={estilos.resumo}>{children}</View>;
}

export const estilos = StyleSheet.create({
  conteudo: { padding: tamanhos.espaco, paddingBottom: 48, width: '100%', maxWidth: 560, alignSelf: 'center' },
  grupo: { marginBottom: 20 },
  rotulo: { fontSize: 19, fontWeight: '600', color: cores.texto, marginBottom: 8 },
  dica: { fontSize: 16, color: cores.textoSuave, marginTop: 6 },
  campo: {
    fontSize: 19,
    borderWidth: 2,
    borderColor: cores.borda,
    borderRadius: tamanhos.raio,
    paddingHorizontal: 14,
    minHeight: 56,
    color: cores.texto,
    backgroundColor: '#fff',
  },
  erroCampo: { fontSize: 16, color: cores.erro, marginTop: 6, fontWeight: '600' },
  opcoes: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  opcao: {
    borderWidth: 2,
    borderColor: cores.borda,
    backgroundColor: '#fff',
    borderRadius: 999,
    paddingHorizontal: 16,
    paddingVertical: 11,
  },
  opcaoMarcada: { borderColor: cores.primaria, backgroundColor: cores.primaria },
  opcaoTexto: { fontSize: 18, color: cores.texto },
  opcaoTextoMarcada: { color: '#fff', fontWeight: 'bold' },
  contador: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  botaoContador: {
    width: 56,
    height: 56,
    borderRadius: tamanhos.raio,
    borderWidth: 2,
    borderColor: cores.primaria,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#fff',
  },
  botaoContadorTexto: { fontSize: 30, color: cores.primaria, fontWeight: 'bold', lineHeight: 32 },
  numero: {
    width: 90,
    height: 56,
    textAlign: 'center',
    fontSize: 24,
    fontWeight: 'bold',
    borderWidth: 2,
    borderColor: cores.borda,
    borderRadius: tamanhos.raio,
    backgroundColor: '#fff',
    color: cores.texto,
  },
  botao: {
    backgroundColor: cores.primaria,
    height: tamanhos.botaoAltura,
    borderRadius: tamanhos.raio,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 8,
  },
  botaoTexto: { color: '#fff', fontSize: 21, fontWeight: 'bold' },
  botaoSec: {
    borderWidth: 2,
    borderRadius: tamanhos.raio,
    minHeight: 52,
    paddingHorizontal: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#fff',
  },
  botaoSecTexto: { fontSize: 18, fontWeight: 'bold' },
  erroGeral: {
    fontSize: 18,
    color: cores.erro,
    backgroundColor: cores.erroFundo,
    padding: 14,
    borderRadius: tamanhos.raio,
    marginBottom: 16,
  },
  resumo: {
    backgroundColor: cores.primariaFundo,
    borderRadius: tamanhos.raio,
    padding: 16,
    marginBottom: 20,
    borderWidth: 2,
    borderColor: cores.primaria,
  },
});
