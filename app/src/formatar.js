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
