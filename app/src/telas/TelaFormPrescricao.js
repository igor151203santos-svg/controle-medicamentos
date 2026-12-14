import { useEffect, useState } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';

import { cadastrarPrescricao, listarMedicamentos } from '../api';
import {
  BotaoPrincipal,
  BotaoSecundario,
  Campo,
  Contador,
  MensagemErro,
  Opcoes,
  Resumo,
  TelaFormulario,
} from '../componentes/formulario';
import { cores } from '../estilo';
import { dataISO, horaValida, horariosDoDia, mascaraHora } from '../formatar';

const FREQUENCIAS = [
  { valor: 24, rotulo: '1x ao dia' },
  { valor: 12, rotulo: '2x ao dia' },
  { valor: 8, rotulo: '3x ao dia' },
  { valor: 6, rotulo: '4x ao dia' },
  { valor: 'outra', rotulo: 'Outra' },
];

const DURACOES = [
  { valor: 'continuo', rotulo: 'Uso contínuo' },
  { valor: 7, rotulo: '7 dias' },
  { valor: 10, rotulo: '10 dias' },
  { valor: 30, rotulo: '30 dias' },
  { valor: 'outra', rotulo: 'Outro' },
];

const TOLERANCIAS = [
  { valor: 30, rotulo: '30 min' },
  { valor: 60, rotulo: '1 hora' },
  { valor: 120, rotulo: '2 horas' },
];

function juntar(lista) {
  // ["08:00", "14:00", "20:00"] -> "08:00, 14:00 e 20:00"
  return lista.length <= 1 ? lista.join('') : `${lista.slice(0, -1).join(', ')} e ${lista[lista.length - 1]}`;
}

// "Nova prescrição": qual remédio, quanto e em que horários (RF04).
// Ao salvar, o servidor já gera a agenda de doses (RF05).
export default function TelaFormPrescricao({ token, navegar, idoso, idMedicamento }) {
  const [remedios, setRemedios] = useState(null);
  const [idMed, setIdMed] = useState(idMedicamento ?? null);
  const [dosagem, setDosagem] = useState('1 comprimido');
  const [quantidade, setQuantidade] = useState(1);
  const [frequencia, setFrequencia] = useState(24);
  const [frequenciaOutra, setFrequenciaOutra] = useState('');
  const [horario, setHorario] = useState('08:00');
  const [inicio, setInicio] = useState('hoje');
  const [duracao, setDuracao] = useState('continuo');
  const [duracaoOutra, setDuracaoOutra] = useState('');
  const [tolerancia, setTolerancia] = useState(60);
  const [erros, setErros] = useState({});
  const [erroGeral, setErroGeral] = useState('');
  const [salvando, setSalvando] = useState(false);

  useEffect(() => {
    listarMedicamentos(token, idoso.id_usuario)
      .then((lista) => {
        setRemedios(lista);
        if (!idMedicamento && lista.length === 1) setIdMed(lista[0].id_medicamento);
      })
      .catch((e) => setErroGeral(e.message));
  }, [token, idoso.id_usuario, idMedicamento]);

  // Valores "de verdade", a partir das escolhas
  const horas = frequencia === 'outra' ? parseInt(frequenciaOutra, 10) || 0 : frequencia;
  const dias = duracao === 'outra' ? parseInt(duracaoOutra, 10) || 0 : duracao;
  const dataInicio = new Date();
  if (inicio === 'amanha') dataInicio.setDate(dataInicio.getDate() + 1);
  let dataFim = null;
  if (duracao !== 'continuo' && dias > 0) {
    dataFim = new Date(dataInicio);
    dataFim.setDate(dataFim.getDate() + dias - 1);
  }
  const remedio = remedios?.find((r) => r.id_medicamento === idMed);
  const horariosHoje = horariosDoDia(horario, horas);

  function validar() {
    const novos = {};
    if (!idMed) novos.remedio = 'Escolha o remédio.';
    if (!dosagem.trim()) novos.dosagem = 'Escreva quanto tomar.';
    if (!(horas >= 1 && horas <= 168)) novos.frequencia = 'Digite de 1 a 168 horas.';
    if (!horaValida(horario)) novos.horario = 'Use o formato 08:00.';
    if (duracao === 'outra' && !(dias >= 1)) novos.duracao = 'Digite quantos dias.';
    setErros(novos);
    return Object.keys(novos).length === 0;
  }

  async function salvar() {
    if (!validar()) {
      setErroGeral('Confira os campos marcados em vermelho.');
      return;
    }
    setSalvando(true);
    setErroGeral('');
    try {
      const resposta = await cadastrarPrescricao(token, idoso.id_usuario, {
        id_medicamento: idMed,
        dosagem: dosagem.trim(),
        quantidade_por_dose: quantidade,
        frequencia_horas: horas,
        tolerancia_minutos: tolerancia,
        data_inicio: dataISO(dataInicio),
        horario_inicio: horario,
        data_fim: dataFim ? dataISO(dataFim) : null,
      });
      navegar.voltar({
        aviso: `Horários de ${remedio.nome} salvos! ${resposta.doses_geradas} doses agendadas.`,
        aba: 'hoje',
      });
    } catch (e) {
      setErroGeral(e.message);
      setSalvando(false);
    }
  }

  if (!remedios) {
    return (
      <TelaFormulario titulo="Horários do remédio" subtitulo={idoso.nome} aoVoltar={() => navegar.voltar()}>
        <MensagemErro texto={erroGeral} />
        {!erroGeral ? <ActivityIndicator size="large" color={cores.primaria} /> : null}
      </TelaFormulario>
    );
  }

  if (remedios.length === 0) {
    return (
      <TelaFormulario titulo="Horários do remédio" subtitulo={idoso.nome} aoVoltar={() => navegar.voltar()}>
        <Text style={{ fontSize: 19, marginBottom: 16, color: cores.texto }}>
          Primeiro cadastre o remédio que {idoso.nome.split(' ')[0]} tem em casa.
        </Text>
        <BotaoSecundario texto="+ Cadastrar remédio" aoApertar={() => navegar.irPara('formRemedio', { idoso })} />
      </TelaFormulario>
    );
  }

  return (
    <TelaFormulario titulo="Horários do remédio" subtitulo={idoso.nome} aoVoltar={() => navegar.voltar()}>
      <MensagemErro texto={erroGeral} />

      <Opcoes
        rotulo="Qual remédio?"
        opcoes={remedios.map((r) => ({
          valor: r.id_medicamento,
          rotulo: `${r.nome}${r.concentracao ? ' ' + r.concentracao : ''}`,
        }))}
        valor={idMed}
        aoMudar={setIdMed}
      />
      {erros.remedio ? <Text style={{ color: cores.erro, fontSize: 16, marginTop: -12, marginBottom: 16 }}>{erros.remedio}</Text> : null}

      <Campo
        rotulo="Quanto tomar"
        obrigatorio
        value={dosagem}
        onChangeText={setDosagem}
        placeholder="Ex.: 1 comprimido, com água"
        dica="É o que aparece na tela do idoso."
        erro={erros.dosagem}
      />
      <Contador
        rotulo="Quantas unidades saem do estoque por vez?"
        valor={quantidade}
        aoMudar={setQuantidade}
        minimo={1}
        maximo={20}
      />

      <Opcoes rotulo="Quantas vezes por dia?" opcoes={FREQUENCIAS} valor={frequencia} aoMudar={setFrequencia} />
      {frequencia === 'outra' ? (
        <Campo
          rotulo="De quantas em quantas horas?"
          value={frequenciaOutra}
          onChangeText={(t) => setFrequenciaOutra(t.replace(/\D/g, ''))}
          keyboardType="number-pad"
          placeholder="Ex.: 48 (dia sim, dia não)"
          erro={erros.frequencia}
        />
      ) : null}

      <Campo
        rotulo="Horário da primeira dose"
        obrigatorio
        value={horario}
        onChangeText={(t) => setHorario(mascaraHora(t))}
        keyboardType="number-pad"
        placeholder="08:00"
        erro={erros.horario}
      />

      <Opcoes
        rotulo="Começa"
        opcoes={[
          { valor: 'hoje', rotulo: 'Hoje' },
          { valor: 'amanha', rotulo: 'Amanhã' },
        ]}
        valor={inicio}
        aoMudar={setInicio}
      />
      <Opcoes rotulo="Por quanto tempo?" opcoes={DURACOES} valor={duracao} aoMudar={setDuracao} />
      {duracao === 'outra' ? (
        <Campo
          rotulo="Quantos dias?"
          value={duracaoOutra}
          onChangeText={(t) => setDuracaoOutra(t.replace(/\D/g, ''))}
          keyboardType="number-pad"
          placeholder="Ex.: 14"
          erro={erros.duracao}
        />
      ) : null}

      <Opcoes
        rotulo="Tempo para confirmar"
        opcoes={TOLERANCIAS}
        valor={tolerancia}
        aoMudar={setTolerancia}
        dica="Se passar desse tempo sem o idoso apertar 'Já tomei', você recebe um aviso."
      />

      {/* Resumo em português do que vai acontecer */}
      {remedio && horariosHoje.length > 0 ? (
        <Resumo>
          <Text style={{ fontSize: 18, fontWeight: 'bold', color: cores.primaria, marginBottom: 6 }}>Resumo</Text>
          <Text style={{ fontSize: 19, color: cores.texto, lineHeight: 28 }}>
            {remedio.nome}: {dosagem || '…'}
            {horas <= 24 ? `, às ${juntar(horariosHoje)}` : `, a cada ${horas} horas a partir das ${horario}`}
            {', '}
            {inicio === 'hoje' ? 'começando hoje' : 'começando amanhã'}
            {dataFim ? ` até ${dataFim.toLocaleDateString('pt-BR')}.` : ', sem data para acabar.'}
          </Text>
        </Resumo>
      ) : null}

      <View>
        <BotaoPrincipal texto="Salvar horários" aoApertar={salvar} carregando={salvando} />
      </View>
    </TelaFormulario>
  );
}
