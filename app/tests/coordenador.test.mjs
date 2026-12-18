import assert from 'node:assert/strict';
import { test } from 'node:test';

import { criarCoordenador } from '../src/coordenador.js';

// Tarefa falsa: cada execução fica "pendurada" até liberarmos.
function tarefaControlada() {
  const chamadas = [];
  const tarefa = (arg, foiCancelada) =>
    new Promise((liberar) => chamadas.push({ arg, foiCancelada, liberar }));
  return { tarefa, chamadas };
}
const esperar = () => new Promise((r) => setTimeout(r, 0));

test('pedido durante uma execucao roda de novo depois, com os dados novos', async () => {
  const { tarefa, chamadas } = tarefaControlada();
  const c = criarCoordenador(tarefa);
  const p1 = c.pedir('a');
  const p2 = c.pedir('b');
  assert.equal(chamadas.length, 1);
  chamadas[0].liberar(1);
  assert.equal(await p1, 1);
  await esperar();
  assert.equal(chamadas.length, 2);
  assert.equal(chamadas[1].arg, 'b');
  chamadas[1].liberar(2);
  assert.equal(await p2, 2);
});

test('varios pedidos durante uma execucao viram uma unica repeticao', async () => {
  const { tarefa, chamadas } = tarefaControlada();
  const c = criarCoordenador(tarefa);
  c.pedir('a');
  c.pedir('b');
  const ultimo = c.pedir('c');
  chamadas[0].liberar(1);
  await esperar();
  assert.equal(chamadas.length, 2);
  assert.equal(chamadas[1].arg, 'c');
  chamadas[1].liberar(3);
  assert.equal(await ultimo, 3);
});

test('cancelar avisa a execucao em andamento e descarta a repeticao', async () => {
  const { tarefa, chamadas } = tarefaControlada();
  const c = criarCoordenador(tarefa);
  c.pedir('a');
  const repeticao = c.pedir('b');
  let limpou = false;
  await c.cancelar(async () => {
    limpou = true;
  });
  assert.equal(limpou, true);
  assert.equal(chamadas[0].foiCancelada(), true);
  chamadas[0].liberar(0);
  assert.equal(await repeticao, 0);
  await esperar();
  assert.equal(chamadas.length, 1);
});

test('depois de cancelar, um pedido novo roda normalmente', async () => {
  const { tarefa, chamadas } = tarefaControlada();
  const c = criarCoordenador(tarefa);
  await c.cancelar(async () => {});
  const p = c.pedir('x');
  assert.equal(chamadas[0].foiCancelada(), false);
  chamadas[0].liberar(5);
  assert.equal(await p, 5);
});
