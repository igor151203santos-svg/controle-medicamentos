import { useEffect, useState } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';

import Cabecalho from '../componentes/Cabecalho';
import ListaDosesHoje from '../componentes/ListaDosesHoje';
import { cores, tamanhos } from '../estilo';
import { dataPorExtenso } from '../formatar';
import { pedirPermissao, reagendarAlarmes } from '../notificacoes';

// A tela principal do idoso: os remédios de hoje (RF07).
export default function TelaDosesHoje({ usuario, token, aoSair }) {
  const primeiroNome = usuario.nome.split(' ')[0];
  const [avisosDesligados, setAvisosDesligados] = useState(false);

  // Ao abrir: pede licença para avisar na hora do remédio (só no celular).
  useEffect(() => {
    if (Platform.OS === 'web') return;
    pedirPermissao()
      .then((pode) => {
        setAvisosDesligados(!pode);
        if (pode) reagendar();
      })
      .catch(() => setAvisosDesligados(true));
  }, []);

  // Refaz os alarmes do celular. Se falhar (ex.: sem internet), os antigos continuam.
  function reagendar() {
    reagendarAlarmes(token, usuario.id_usuario).catch((e) => console.warn('Alarmes:', e.message));
  }
  return (
    <View style={{ flex: 1, backgroundColor: cores.fundo }}>
      <Cabecalho titulo={`Olá, ${primeiroNome}!`} subtitulo={dataPorExtenso()} aoSair={aoSair} />
      {avisosDesligados ? (
        <Text style={estilos.aviso} role="alert">
          🔕 Os avisos estão desligados. Para o celular avisar na hora do remédio, ligue as notificações do
          Expo Go nos Ajustes do celular.
        </Text>
      ) : null}
      <ListaDosesHoje
        token={token}
        idIdoso={usuario.id_usuario}
        titulo="Seus remédios de hoje"
        aoMudarDoses={reagendar}
      />
    </View>
  );
}

const estilos = StyleSheet.create({
  aviso: {
    fontSize: 18,
    color: cores.atencao,
    backgroundColor: cores.atencaoFundo,
    borderColor: cores.atencao,
    borderWidth: 2,
    borderRadius: tamanhos.raio,
    padding: 12,
    margin: tamanhos.espaco,
    marginBottom: 0,
  },
});
