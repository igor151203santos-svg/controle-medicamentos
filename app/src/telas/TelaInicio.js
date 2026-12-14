import { Pressable, StyleSheet, Text, View } from 'react-native';

import { cores, tamanhos } from '../estilo';

const NOMES_DOS_TIPOS = {
  idoso: 'Idoso(a)',
  cuidador: 'Cuidador(a)',
  profissional: 'Profissional de saúde',
};

// Tela provisória depois do login. No próximo passo ela vira a
// "Doses de hoje" (idoso) ou o painel do cuidador.
export default function TelaInicio({ usuario, aoSair }) {
  const primeiroNome = usuario.nome.split(' ')[0];

  return (
    <View style={estilos.tela}>
      <Text style={estilos.titulo} role="heading">
        Olá, {primeiroNome}!
      </Text>
      <Text style={estilos.texto}>Você entrou como: {NOMES_DOS_TIPOS[usuario.tipo] ?? usuario.tipo}</Text>
      <Text style={estilos.texto}>{usuario.email}</Text>

      <Pressable style={estilos.botao} onPress={aoSair} role="button" accessibilityLabel="Sair">
        <Text style={estilos.botaoTexto}>Sair</Text>
      </Pressable>
    </View>
  );
}

const estilos = StyleSheet.create({
  tela: {
    flex: 1,
    backgroundColor: cores.fundo,
    justifyContent: 'center',
    alignItems: 'center',
    padding: tamanhos.espaco,
    gap: 12,
  },
  titulo: { fontSize: tamanhos.titulo, fontWeight: 'bold', color: cores.primaria },
  texto: { fontSize: tamanhos.texto, color: cores.texto },
  botao: {
    marginTop: 24,
    borderWidth: 2,
    borderColor: cores.primaria,
    borderRadius: tamanhos.raio,
    height: tamanhos.botaoAltura,
    paddingHorizontal: 40,
    justifyContent: 'center',
  },
  botaoTexto: { color: cores.primaria, fontSize: 22, fontWeight: 'bold' },
});
