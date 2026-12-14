// Conversa com o servidor. As telas nunca chamam fetch direto:
// elas usam as funções daqui. Se o servidor mudar, mudamos só aqui.
import { API_URL } from './config';

// Erro com uma mensagem pronta para mostrar na tela.
export class ErroApi extends Error {
  constructor(mensagem, status) {
    super(mensagem);
    this.status = status;
  }
}

async function chamar(caminho, { metodo = 'GET', token, corpo, formulario } = {}) {
  const cabecalhos = {};
  if (token) cabecalhos.Authorization = `Bearer ${token}`;

  let body;
  if (formulario) {
    // O login usa o formato de formulário (padrão OAuth2), não JSON.
    cabecalhos['Content-Type'] = 'application/x-www-form-urlencoded';
    body = new URLSearchParams(formulario).toString();
  } else if (corpo) {
    cabecalhos['Content-Type'] = 'application/json';
    body = JSON.stringify(corpo);
  }

  let resposta;
  try {
    resposta = await fetch(`${API_URL}${caminho}`, { method: metodo, headers: cabecalhos, body });
  } catch {
    // fetch só "explode" quando nem conseguiu falar com o servidor.
    throw new ErroApi('Não foi possível conectar ao servidor. Verifique a internet.', 0);
  }

  if (resposta.status === 204) return null;
  const dados = await resposta.json().catch(() => null);

  if (!resposta.ok) {
    // O FastAPI manda o motivo em "detail": um texto, ou uma lista (erros 422).
    const detalhe = dados?.detail;
    let mensagem = detalhe || 'Algo deu errado. Tente de novo.';
    if (Array.isArray(detalhe)) {
      // Erros de validação (422). Se for uma regra nossa ("Value error, ..."),
      // mostramos o texto dela; senão, uma mensagem genérica.
      const regra = detalhe.find((d) => String(d.msg).startsWith('Value error, '));
      mensagem = regra ? regra.msg.replace('Value error, ', '') : 'Confira os dados digitados.';
    }
    throw new ErroApi(mensagem, resposta.status);
  }
  return dados;
}

export async function entrar(email, senha) {
  const dados = await chamar('/auth/login', {
    metodo: 'POST',
    formulario: { username: email.trim(), password: senha },
  });
  return dados.access_token;
}

export function buscarUsuarioLogado(token) {
  return chamar('/usuarios/eu', { token });
}

// ---------------------------------------------------------------------
// Doses
// ---------------------------------------------------------------------

// dia no formato "2026-12-14". Sem dia = hoje (o servidor decide).
export function buscarDosesDoDia(token, idIdoso, dia) {
  const filtro = dia ? `?dia=${dia}` : '';
  return chamar(`/idosos/${idIdoso}/doses${filtro}`, { token });
}

// "Já tomei". Devolve a dose e como ficou o estoque.
export function tomarDose(token, idDose) {
  return chamar(`/doses/${idDose}/tomar`, { metodo: 'POST', token });
}

// "Lembrar em 10 minutos"
export function adiarDose(token, idDose, minutos = 10) {
  return chamar(`/doses/${idDose}/adiar?minutos=${minutos}`, { metodo: 'POST', token });
}

// ---------------------------------------------------------------------
// Idosos, remédios, relatório e alertas (painel do cuidador)
// ---------------------------------------------------------------------
export function listarIdosos(token) {
  return chamar('/idosos', { token });
}

export function buscarIdoso(token, idIdoso) {
  return chamar(`/idosos/${idIdoso}`, { token });
}

export function listarMedicamentos(token, idIdoso) {
  return chamar(`/idosos/${idIdoso}/medicamentos`, { token });
}

// Sem datas = últimos 7 dias
export function buscarRelatorio(token, idIdoso) {
  return chamar(`/idosos/${idIdoso}/relatorio`, { token });
}

export function listarAlertas(token, somenteNaoLidos = true) {
  return chamar(`/alertas?somente_nao_lidos=${somenteNaoLidos}`, { token });
}

export function marcarTodosAlertasComoLidos(token) {
  return chamar('/alertas/lidos', { metodo: 'POST', token });
}

// ---------------------------------------------------------------------
// Cadastros do cuidador
// ---------------------------------------------------------------------
export function cadastrarMedicamento(token, idIdoso, dados) {
  return chamar(`/idosos/${idIdoso}/medicamentos`, { metodo: 'POST', token, corpo: dados });
}

// Muda só os campos enviados (ex.: { estoque_atual: 60 })
export function atualizarMedicamento(token, idMedicamento, dados) {
  return chamar(`/medicamentos/${idMedicamento}`, { metodo: 'PATCH', token, corpo: dados });
}

export function cadastrarPrescricao(token, idIdoso, dados) {
  return chamar(`/idosos/${idIdoso}/prescricoes`, { metodo: 'POST', token, corpo: dados });
}

export function listarPrescricoes(token, idIdoso) {
  return chamar(`/idosos/${idIdoso}/prescricoes`, { token });
}

export function cadastrarIdoso(token, dados) {
  return chamar('/idosos', { metodo: 'POST', token, corpo: dados });
}

// tipo: 'cuidadores' ou 'profissionais'
export function vincularPessoa(token, idIdoso, tipo, email) {
  return chamar(`/idosos/${idIdoso}/${tipo}`, { metodo: 'POST', token, corpo: { email: email.trim() } });
}

export function desvincularPessoa(token, idIdoso, tipo, idPessoa) {
  return chamar(`/idosos/${idIdoso}/${tipo}/${idPessoa}`, { metodo: 'DELETE', token });
}
