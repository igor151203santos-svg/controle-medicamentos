// Organiza as "reagendas" de alarmes para nunca rodarem duas ao mesmo tempo
// e nunca perderem uma mudança. É só lógica (testada no PC com `npm test`).
//
// - Se chega um pedido enquanto outro roda, ele NÃO é ignorado: roda de novo
//   assim que o atual terminar (com os dados mais novos). Vários pedidos nesse
//   meio-tempo viram uma única repetição.
// - cancelar() avisa a execução em andamento (foiCancelada() passa a ser true)
//   e descarta a repetição. Usado ao sair da conta.
//
// tarefa(arg, foiCancelada) -> Promise<number>
export function criarCoordenador(tarefa) {
  let atual = null; // execução rodando agora
  let proxima = null; // { arg, promessa, resolver, rejeitar }
  let sessao = 0; // muda a cada cancelar()

  function iniciar(arg) {
    const minhaSessao = sessao;
    const foiCancelada = () => minhaSessao !== sessao;
    // O executor do Promise roda na hora: a tarefa começa já, e um erro vira rejeição.
    atual = new Promise((resolver) => resolver(tarefa(arg, foiCancelada))).finally(() => {
      atual = null;
      if (proxima) {
        const { arg: argNovo, resolver, rejeitar } = proxima;
        proxima = null;
        iniciar(argNovo).then(resolver, rejeitar);
      }
    });
    return atual;
  }

  function pedir(arg) {
    if (!atual) return iniciar(arg);
    if (proxima) {
      proxima.arg = arg; // fica só o pedido mais novo
    } else {
      let resolver;
      let rejeitar;
      const promessa = new Promise((r, j) => {
        resolver = r;
        rejeitar = j;
      });
      proxima = { arg, promessa, resolver, rejeitar };
    }
    return proxima.promessa;
  }

  async function cancelar(limpar) {
    sessao += 1;
    if (proxima) {
      proxima.resolver(0);
      proxima = null;
    }
    await limpar();
  }

  return { pedir, cancelar };
}
