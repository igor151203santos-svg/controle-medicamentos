import { useState } from 'react';
import { View } from 'react-native';

import { cadastrarMedicamento } from '../api';
import {
  BotaoPrincipal,
  BotaoSecundario,
  Campo,
  Contador,
  MensagemErro,
  TelaFormulario,
} from '../componentes/formulario';

// Cadastrar um remédio que o idoso tem em casa (RF03).
export default function TelaFormRemedio({ token, navegar, idoso }) {
  const [nome, setNome] = useState('');
  const [concentracao, setConcentracao] = useState('');
  const [principioAtivo, setPrincipioAtivo] = useState('');
  const [estoque, setEstoque] = useState(30);
  const [minimo, setMinimo] = useState(5);
  const [erros, setErros] = useState({});
  const [erroGeral, setErroGeral] = useState('');
  const [salvando, setSalvando] = useState(false);

  // Confere os campos ANTES de mandar ao servidor: a resposta é na hora
  // e a mensagem fica do lado do campo certo.
  function validar() {
    const novos = {};
    if (nome.trim().length < 2) novos.nome = 'Digite o nome do remédio.';
    setErros(novos);
    return Object.keys(novos).length === 0;
  }

  async function salvar(depois) {
    if (!validar()) return;
    setSalvando(true);
    setErroGeral('');
    try {
      const remedio = await cadastrarMedicamento(token, idoso.id_usuario, {
        nome: nome.trim(),
        concentracao: concentracao.trim() || null,
        principio_ativo: principioAtivo.trim() || null,
        estoque_atual: estoque,
        estoque_minimo: minimo,
      });
      if (depois === 'horarios') {
        // Troca esta tela pela de horários, já com o remédio escolhido.
        navegar.voltar({ aviso: `${remedio.nome} cadastrado!` });
        navegar.irPara('formPrescricao', { idoso, idMedicamento: remedio.id_medicamento });
      } else {
        navegar.voltar({ aviso: `${remedio.nome} cadastrado!` });
      }
    } catch (e) {
      setErroGeral(e.message);
      setSalvando(false);
    }
  }

  return (
    <TelaFormulario titulo="Novo remédio" subtitulo={idoso.nome} aoVoltar={() => navegar.voltar()}>
      <MensagemErro texto={erroGeral} />
      <Campo
        rotulo="Nome do remédio"
        obrigatorio
        value={nome}
        onChangeText={setNome}
        placeholder="Ex.: Losartana"
        erro={erros.nome}
        autoCapitalize="words"
      />
      <Campo
        rotulo="Concentração"
        value={concentracao}
        onChangeText={setConcentracao}
        placeholder="Ex.: 50 mg"
        dica="Está escrito na caixa, perto do nome."
      />
      <Campo
        rotulo="Princípio ativo"
        value={principioAtivo}
        onChangeText={setPrincipioAtivo}
        placeholder="Ex.: Losartana potássica"
        dica="Opcional. Ajuda a reconhecer o genérico."
      />
      <Contador
        rotulo="Quantos tem em casa?"
        valor={estoque}
        aoMudar={setEstoque}
        dica="Comprimidos, cápsulas ou doses."
      />
      <Contador
        rotulo="Avisar quando chegar em"
        valor={minimo}
        aoMudar={setMinimo}
        dica="Quando o estoque chegar nesse número, você recebe um aviso para comprar mais."
      />
      <BotaoPrincipal texto="Salvar e definir horários" aoApertar={() => salvar('horarios')} carregando={salvando} />
      <View style={{ marginTop: 12 }}>
        <BotaoSecundario texto="Só salvar" aoApertar={() => !salvando && salvar('voltar')} />
      </View>
    </TelaFormulario>
  );
}
