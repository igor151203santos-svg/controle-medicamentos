// Transforma datas do servidor em textos para a tela.
// O servidor manda "2026-12-14T08:00:00" (horário de Brasília, sem fuso),
// e o JavaScript entende esse formato como horário local.

export function hora(textoData) {
  const d = new Date(textoData);
  return d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
}

// "domingo, 14 de dezembro"
export function dataPorExtenso(data = new Date()) {
  return data.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' });
}

export function idade(dataNascimento) {
  const nasc = new Date(dataNascimento + 'T00:00:00');
  const hoje = new Date();
  let anos = hoje.getFullYear() - nasc.getFullYear();
  const aindaNaoFezAniversario =
    hoje.getMonth() < nasc.getMonth() ||
    (hoje.getMonth() === nasc.getMonth() && hoje.getDate() < nasc.getDate());
  if (aindaNaoFezAniversario) anos -= 1;
  return anos;
}

// "há 5 min", "há 2 h", "ontem às 08:00"
export function quandoFoi(textoData) {
  const d = new Date(textoData);
  const minutos = Math.round((Date.now() - d) / 60000);
  if (minutos < 1) return 'agora';
  if (minutos < 60) return `há ${minutos} min`;
  if (minutos < 24 * 60) return `há ${Math.round(minutos / 60)} h`;
  return `${d.toLocaleDateString('pt-BR')} às ${hora(textoData)}`;
}

// Date do JavaScript -> "2026-12-14" (o formato que o servidor entende)
export function dataISO(data) {
  const doisDigitos = (n) => String(n).padStart(2, '0');
  return `${data.getFullYear()}-${doisDigitos(data.getMonth() + 1)}-${doisDigitos(data.getDate())}`;
}

// Enquanto a pessoa digita "15031950", vira "15/03/1950"
export function mascaraData(texto) {
  const n = texto.replace(/\D/g, '').slice(0, 8);
  if (n.length <= 2) return n;
  if (n.length <= 4) return `${n.slice(0, 2)}/${n.slice(2)}`;
  return `${n.slice(0, 2)}/${n.slice(2, 4)}/${n.slice(4)}`;
}

// "15/03/1950" -> "1950-03-15", ou null se a data não existir (ex.: 31/02)
export function lerDataBR(texto) {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(texto);
  if (!m) return null;
  const [, dia, mes, ano] = m.map(Number);
  const d = new Date(ano, mes - 1, dia);
  if (d.getFullYear() !== ano || d.getMonth() !== mes - 1 || d.getDate() !== dia) return null;
  return dataISO(d);
}

// Enquanto a pessoa digita "0800", vira "08:00"
export function mascaraHora(texto) {
  const n = texto.replace(/\D/g, '').slice(0, 4);
  return n.length <= 2 ? n : `${n.slice(0, 2)}:${n.slice(2)}`;
}

export function horaValida(texto) {
  const m = /^(\d{2}):(\d{2})$/.exec(texto);
  return Boolean(m) && Number(m[1]) < 24 && Number(m[2]) < 60;
}

// Horários do dia a partir da primeira dose: ("08:00", 8) -> ["08:00", "16:00", "00:00"]
export function horariosDoDia(primeira, frequenciaHoras) {
  if (!horaValida(primeira) || !frequenciaHoras) return [];
  const [h, m] = primeira.split(':').map(Number);
  const vezes = Math.max(1, Math.floor(24 / frequenciaHoras));
  const lista = [];
  for (let i = 0; i < vezes; i += 1) {
    const total = (h * 60 + m + i * frequenciaHoras * 60) % (24 * 60);
    lista.push(`${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`);
  }
  return lista.sort();
}
