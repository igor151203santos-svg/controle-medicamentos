import { View } from 'react-native';

import Cabecalho from '../componentes/Cabecalho';
import ListaDosesHoje from '../componentes/ListaDosesHoje';
import { cores } from '../estilo';
import { dataPorExtenso } from '../formatar';

// A tela principal do idoso: os remédios de hoje (RF07).
export default function TelaDosesHoje({ usuario, token, aoSair }) {
  const primeiroNome = usuario.nome.split(' ')[0];
  return (
    <View style={{ flex: 1, backgroundColor: cores.fundo }}>
      <Cabecalho titulo={`Olá, ${primeiroNome}!`} subtitulo={dataPorExtenso()} aoSair={aoSair} />
      <ListaDosesHoje token={token} idIdoso={usuario.id_usuario} titulo="Seus remédios de hoje" />
    </View>
  );
}
