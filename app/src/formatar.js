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
