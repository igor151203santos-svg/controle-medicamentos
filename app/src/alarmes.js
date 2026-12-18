// Decide QUAIS alarmes devem existir no celular do idoso.
// É só lógica (sem React Native), para poder ser testada no PC com `npm test`.

// O iPhone guarda no máximo 64 alarmes agendados; deixamos uma folga.
export const MAXIMO_DE_ALARMES = 60;

// doses: lista vinda do servidor (DoseResposta). agora: Date.
// Devolve [{ idDose, quando, titulo, corpo }], do mais próximo ao mais distante.
export function montarAlarmes(doses, agora) {
  return doses
    .filter((d) => d.status === 'PENDENTE')
    .map((d) => ({
      idDose: d.id_dose,
      // Se o idoso pediu "Lembrar em 10 minutos", o alarme vai para o novo horário.
      // O texto "2026-12-14T08:00:00" (sem fuso) é lido como hora local.
      quando: new Date(d.adiada_ate || d.horario_previsto),
      titulo: `💊 Hora do ${d.medicamento}`,
      corpo: d.dosagem,
    }))
    .filter((a) => a.quando > agora) // nunca agenda no passado
    .sort((a, b) => a.quando - b.quando)
    .slice(0, MAXIMO_DE_ALARMES);
}
