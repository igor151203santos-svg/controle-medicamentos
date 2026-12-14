import { useState } from 'react';
import { Text } from 'react-native';

import { atualizarMedicamento } from '../api';
import {
  BotaoPrincipal,
  Contador,
  MensagemErro,
  Opcoes,
  Resumo,
  TelaFormulario,
} from '../componentes/formulario';
import { cores } from '../estilo';

// "Comprei mais": soma a compra ao estoque do remédio (RF09).
export default function TelaReporEstoque({ token, navegar, remedio }) {
  const [comprados, setComprados] = useState(30);
  const [erro, setErro] = useState('');
  const [salvando, setSalvando] = useState(false);
  const novoTotal = remedio.estoque_atual + comprados;

  async function salvar() {
    setSalvando(true);
    try {
      await atualizarMedicamento(token, remedio.id_medicamento, { estoque_atual: novoTotal });
      navegar.voltar({ aviso: `Estoque de ${remedio.nome} atualizado: ${novoTotal}.` });
    } catch (e) {
      setErro(e.message);
      setSalvando(false);
    }
  }

  return (
    <TelaFormulario
      titulo="Comprei mais"
      subtitulo={`${remedio.nome} ${remedio.concentracao ?? ''}`}
      aoVoltar={() => navegar.voltar()}
    >
      <MensagemErro texto={erro} />
      <Opcoes
        rotulo="Quantos você comprou?"
        opcoes={[10, 20, 28, 30, 60].map((n) => ({ valor: n, rotulo: String(n) }))}
        valor={comprados}
        aoMudar={setComprados}
        dica="Ou ajuste o número exato abaixo."
      />
      <Contador rotulo="Quantidade comprada" valor={comprados} aoMudar={setComprados} minimo={1} />
      <Resumo>
        <Text style={{ fontSize: 19, color: cores.texto }}>
          Tinha <Text style={{ fontWeight: 'bold' }}>{remedio.estoque_atual}</Text> + comprou{' '}
          <Text style={{ fontWeight: 'bold' }}>{comprados}</Text> ={' '}
          <Text style={{ fontWeight: 'bold', color: cores.primaria }}>{novoTotal}</Text>
        </Text>
      </Resumo>
      <BotaoPrincipal texto="Salvar" aoApertar={salvar} carregando={salvando} />
    </TelaFormulario>
  );
}
