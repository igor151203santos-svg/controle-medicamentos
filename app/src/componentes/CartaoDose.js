import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import { cores, tamanhos } from '../estilo';
import { hora } from '../formatar';

// Dá para confirmar a dose até 1 h antes (a mesma regra do servidor).
const ANTECEDENCIA_MS = 60 * 60 * 1000;

// Em que situação a dose está AGORA? Isso decide cor, texto e botões.
export function situacaoDaDose(dose, agora) {
  if (dose.status === 'TOMADA') return 'tomada';
  if (dose.status === 'PERDIDA') return 'perdida';
  const previsto = new Date(dose.horario_previsto);
  if (dose.adiada_ate && new Date(dose.adiada_ate) > agora) return 'adiada';
  if (previsto <= agora) return 'agora';
  if (previsto - agora <= ANTECEDENCIA_MS) return 'em_breve';
  return 'mais_tarde';
}

// A "cara" de cada situação.
const VISUAL = {
  agora: { fundo: cores.atencaoFundo, borda: cores.atencao, cor: cores.atencao, texto: '⏰ Hora de tomar!' },
  adiada: { fundo: cores.atencaoFundo, borda: cores.atencao, cor: cores.atencao, texto: null },
  em_breve: { fundo: cores.primariaFundo, borda: cores.primaria, cor: cores.primaria, texto: 'Daqui a pouco' },
  mais_tarde: { fundo: cores.cartao, borda: cores.borda, cor: cores.textoSuave, texto: 'Mais tarde' },
  tomada: { fundo: cores.sucessoFundo, borda: cores.sucesso, cor: cores.sucesso, texto: null },
  perdida: { fundo: cores.erroFundo, borda: cores.erro, cor: cores.erro, texto: '✗ Não foi tomado' },
};

export default function CartaoDose({ dose, agora, ocupado, aoTomar, aoAdiar }) {
  const situacao = situacaoDaDose(dose, agora);
  const visual = VISUAL[situacao];

  let textoSituacao = visual.texto;
  if (situacao === 'tomada') textoSituacao = `✓ Tomado às ${hora(dose.horario_tomada)}`;
  if (situacao === 'adiada') textoSituacao = `🔔 Vou lembrar às ${hora(dose.adiada_ate)}`;

  const podeTomar = ['agora', 'adiada', 'em_breve'].includes(situacao);
  const podeAdiar = situacao === 'agora';

  return (
    <View
      style={[estilos.cartao, { backgroundColor: visual.fundo, borderColor: visual.borda }]}
      accessibilityLabel={`${hora(dose.horario_previsto)}, ${dose.medicamento}, ${dose.dosagem}. ${textoSituacao}`}
    >
      <View style={estilos.linha}>
        <Text style={[estilos.hora, { color: visual.cor }]}>{hora(dose.horario_previsto)}</Text>
        <View style={estilos.info}>
          <Text style={estilos.remedio}>{dose.medicamento}</Text>
          <Text style={estilos.dosagem}>{dose.dosagem}</Text>
          <Text style={[estilos.situacao, { color: visual.cor }]}>{textoSituacao}</Text>
        </View>
      </View>

      {podeTomar && aoTomar ? (
        <View style={estilos.botoes}>
          <Pressable
            style={({ pressed }) => [estilos.botaoTomar, pressed && { opacity: 0.85 }]}
            onPress={() => aoTomar(dose)}
            disabled={ocupado}
            role="button"
            accessibilityLabel={`Já tomei ${dose.medicamento}`}
          >
            {ocupado ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={estilos.botaoTomarTexto}>✓ Já tomei</Text>
            )}
          </Pressable>

          {podeAdiar && aoAdiar ? (
            <Pressable
              style={({ pressed }) => [estilos.botaoAdiar, pressed && { opacity: 0.7 }]}
              onPress={() => aoAdiar(dose)}
              disabled={ocupado}
              role="button"
              accessibilityLabel={`Lembrar de ${dose.medicamento} em 10 minutos`}
            >
              <Text style={estilos.botaoAdiarTexto}>Lembrar em 10 minutos</Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

const estilos = StyleSheet.create({
  cartao: {
    borderWidth: 2,
    borderRadius: tamanhos.raio,
    padding: tamanhos.espaco,
    marginBottom: 14,
  },
  linha: { flexDirection: 'row', gap: 16 },
  hora: { fontSize: 28, fontWeight: 'bold', minWidth: 82 },
  info: { flex: 1 },
  remedio: { fontSize: 22, fontWeight: 'bold', color: cores.texto },
  dosagem: { fontSize: 19, color: cores.textoSuave, marginTop: 2 },
  situacao: { fontSize: 19, fontWeight: '600', marginTop: 8 },
  botoes: { marginTop: 14, gap: 10 },
  botaoTomar: {
    backgroundColor: cores.sucesso,
    height: tamanhos.botaoAltura,
    borderRadius: tamanhos.raio,
    alignItems: 'center',
    justifyContent: 'center',
  },
  botaoTomarTexto: { color: '#fff', fontSize: 22, fontWeight: 'bold' },
  botaoAdiar: {
    borderWidth: 2,
    borderColor: cores.atencao,
    backgroundColor: '#fff',
    height: 54,
    borderRadius: tamanhos.raio,
    alignItems: 'center',
    justifyContent: 'center',
  },
  botaoAdiarTexto: { color: cores.atencao, fontSize: 19, fontWeight: 'bold' },
});
