import assert from 'node:assert/strict';
import { test } from 'node:test';

import { montarAlarmes } from '../src/alarmes.js';

// "Agora" fixo: 14/12/2026 às 10:00 (hora local).
const agora = new Date(2026, 11, 14, 10, 0);

function dose(extra) {
  return {
    id_dose: 1,
    medicamento: 'Losartana 50 mg',
    dosagem: '1 comprimido',
    horario_previsto: '2026-12-14T12:00:00',
    adiada_ate: null,
    status: 'PENDENTE',
    ...extra,
  };
}

test('ignora doses tomadas e perdidas', () => {
  const doses = [dose({ id_dose: 1, status: 'TOMADA' }), dose({ id_dose: 2, status: 'PERDIDA' })];
  assert.deepEqual(montarAlarmes(doses, agora), []);
});

test('usa o horario previsto e o texto certo', () => {
  const alarmes = montarAlarmes([dose({ id_dose: 7 })], agora);
  assert.equal(alarmes.length, 1);
  assert.equal(alarmes[0].idDose, 7);
  assert.equal(alarmes[0].quando.getHours(), 12);
  assert.equal(alarmes[0].titulo, '💊 Hora do Losartana 50 mg');
  assert.equal(alarmes[0].corpo, '1 comprimido');
});

test('usa adiada_ate quando a dose foi adiada', () => {
  const alarmes = montarAlarmes(
    [dose({ horario_previsto: '2026-12-14T09:50:00', adiada_ate: '2026-12-14T10:05:00' })],
    agora,
  );
  assert.equal(alarmes.length, 1);
  assert.equal(alarmes[0].quando.getHours(), 10);
  assert.equal(alarmes[0].quando.getMinutes(), 5);
});

test('nao agenda no passado', () => {
  const doses = [
    dose({ id_dose: 1, horario_previsto: '2026-12-14T08:00:00' }),
    dose({ id_dose: 2, horario_previsto: '2026-12-14T09:00:00', adiada_ate: '2026-12-14T09:30:00' }),
  ];
  assert.deepEqual(montarAlarmes(doses, agora), []);
});

test('ordena e limita a 60', () => {
  const doses = [];
  for (let i = 1; i <= 70; i += 1) {
    const h = new Date(2026, 11, 14, 10, i);
    const texto = `2026-12-14T${String(h.getHours()).padStart(2, '0')}:${String(h.getMinutes()).padStart(2, '0')}:00`;
    doses.push(dose({ id_dose: i, horario_previsto: texto }));
  }
  doses.reverse(); // fora de ordem de propósito
  const alarmes = montarAlarmes(doses, agora);
  assert.equal(alarmes.length, 60);
  assert.equal(alarmes[0].idDose, 1);
  assert.equal(alarmes[0].quando.getMinutes(), 1);
  for (let i = 1; i < alarmes.length; i += 1) {
    assert.ok(alarmes[i].quando > alarmes[i - 1].quando);
  }
});
