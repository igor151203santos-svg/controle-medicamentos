import { useState } from 'react';
import { Text } from 'react-native';

import { cadastrarIdoso } from '../api';
import { BotaoPrincipal, Campo, MensagemErro, Resumo, TelaFormulario } from '../componentes/formulario';
import { cores } from '../estilo';
import { lerDataBR, mascaraData } from '../formatar';

// O cuidador cria a conta do idoso (e já fica ligado a ele).
export default function TelaCadastrarIdoso({ token, navegar }) {
  const [nome, setNome] = useState('');
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [nascimento, setNascimento] = useState('');
  const [condicoes, setCondicoes] = useState('');
  const [erros, setErros] = useState({});
  const [erroGeral, setErroGeral] = useState('');
  const [salvando, setSalvando] = useState(false);

  function validar() {
    const novos = {};
    if (nome.trim().length < 2) novos.nome = 'Digite o nome.';
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) novos.email = 'Digite um e-mail válido.';
    if (senha.length < 8) novos.senha = 'A senha precisa ter pelo menos 8 caracteres.';
    const data = lerDataBR(nascimento);
    if (!data) novos.nascimento = 'Use o formato dia/mês/ano, ex.: 15/03/1950.';
    else if (data > new Date().toISOString().slice(0, 10)) novos.nascimento = 'A data não pode ser no futuro.';
    setErros(novos);
    return Object.keys(novos).length === 0;
  }

  async function salvar() {
    if (!validar()) return;
    setSalvando(true);
    setErroGeral('');
    try {
      const idoso = await cadastrarIdoso(token, {
        nome: nome.trim(),
        email: email.trim().toLowerCase(),
        senha,
        data_nascimento: lerDataBR(nascimento),
        condicoes_saude: condicoes.trim() || null,
      });
      navegar.voltar({ aviso: `${idoso.nome} cadastrado(a)! Agora você já acompanha.` });
    } catch (e) {
      setErroGeral(e.message);
      setSalvando(false);
    }
  }

  return (
    <TelaFormulario titulo="Cadastrar idoso" aoVoltar={() => navegar.voltar()}>
      <MensagemErro texto={erroGeral} />
      <Campo rotulo="Nome completo" obrigatorio value={nome} onChangeText={setNome} erro={erros.nome} autoCapitalize="words" />
      <Campo
        rotulo="Data de nascimento"
        obrigatorio
        value={nascimento}
        onChangeText={(t) => setNascimento(mascaraData(t))}
        placeholder="dd/mm/aaaa"
        keyboardType="number-pad"
        erro={erros.nascimento}
      />
      <Campo
        rotulo="Condições de saúde"
        value={condicoes}
        onChangeText={setCondicoes}
        placeholder="Ex.: hipertensão, diabetes"
        dica="Opcional."
        multiline
      />

      <Resumo>
        <Text style={{ fontSize: 18, color: cores.texto }}>
          O idoso usa o e-mail e a senha abaixo para entrar no app no celular dele.
        </Text>
      </Resumo>
      <Campo
        rotulo="E-mail do idoso"
        obrigatorio
        value={email}
        onChangeText={setEmail}
        keyboardType="email-address"
        autoCapitalize="none"
        erro={erros.email}
      />
      <Campo
        rotulo="Senha para o idoso"
        obrigatorio
        value={senha}
        onChangeText={setSenha}
        secureTextEntry
        dica="Mínimo de 8 caracteres. Anote para entregar a ele(a)."
        erro={erros.senha}
      />
      <BotaoPrincipal texto="Cadastrar" aoApertar={salvar} carregando={salvando} />
    </TelaFormulario>
  );
}

