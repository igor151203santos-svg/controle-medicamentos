// Fala com o celular: pede permissão e agenda os alarmes de remédio.
// QUAIS alarmes criar é decidido em alarmes.js (testado no PC).
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import { montarAlarmes } from './alarmes';
import { criarCoordenador } from './coordenador';
import { buscarDosesDoDia } from './api';
import { dataISO } from './formatar';

const naWeb = Platform.OS === 'web'; // no navegador não agendamos nada

// Chamar uma vez ao abrir o app.
export function configurarNotificacoes() {
  if (naWeb) return;
  // Mostra o aviso com som mesmo se o app estiver aberto na hora.
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
  // No Android, o som depende de um "canal" de importância alta.
  if (Platform.OS === 'android') {
    Notifications.setNotificationChannelAsync('remedios', {
      name: 'Hora do remédio',
      importance: Notifications.AndroidImportance.MAX,
      sound: 'default',
    });
  }
}

// Pede permissão só se a pessoa ainda não respondeu. Devolve true se pode avisar.
export async function pedirPermissao() {
  if (naWeb) return false;
  const atual = await Notifications.getPermissionsAsync();
  if (atual.granted) return true;
  if (!atual.canAskAgain) return false;
  const resposta = await Notifications.requestPermissionsAsync();
  return resposta.granted;
}

// Uma reagenda por vez; um pedido no meio roda de novo depois (ver coordenador.js).
const coordenador = criarCoordenador(({ token, idIdoso }, foiCancelada) =>
  reagendar(token, idIdoso, foiCancelada),
);

// Busca as doses de hoje e amanhã e refaz TODOS os alarmes. Devolve quantos agendou.
export function reagendarAlarmes(token, idIdoso) {
  if (naWeb) return Promise.resolve(0);
  return coordenador.pedir({ token, idIdoso });
}

async function reagendar(token, idIdoso, foiCancelada) {
  const permissao = await Notifications.getPermissionsAsync();
  if (!permissao.granted) return 0;

  const agora = new Date();
  const amanha = new Date(agora);
  amanha.setDate(amanha.getDate() + 1);

  // Primeiro busca tudo. Se a internet falhar aqui, os alarmes antigos continuam valendo.
  const [hoje, depois] = await Promise.all([
    buscarDosesDoDia(token, idIdoso, dataISO(agora)),
    buscarDosesDoDia(token, idIdoso, dataISO(amanha)),
  ]);
  const alarmes = montarAlarmes([...hoje, ...depois], agora);

  if (foiCancelada()) return 0; // saiu da conta enquanto buscava: não agenda nada
  await Notifications.cancelAllScheduledNotificationsAsync();
  for (const alarme of alarmes) {
    if (foiCancelada()) return 0;
    await Notifications.scheduleNotificationAsync({
      content: { title: alarme.titulo, body: alarme.corpo, sound: true, data: { idDose: alarme.idDose } },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: alarme.quando,
        channelId: 'remedios',
      },
    });
  }
  return alarmes.length;
}

// Ao sair da conta: nenhum alarme deve tocar depois.
export async function cancelarAlarmes() {
  if (naWeb) return;
  await coordenador.cancelar(() => Notifications.cancelAllScheduledNotificationsAsync());
}
