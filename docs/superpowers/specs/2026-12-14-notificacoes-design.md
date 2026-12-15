# Notificações de remédio (RF06) — design curto

## Por quê
O idoso precisa ser avisado na hora do remédio mesmo com o app fechado.
Hoje o servidor já cria os alertas (LEMBRETE, DOSE_PERDIDA, ESTOQUE_BAIXO),
mas eles só aparecem quando alguém abre o app.

## Objetivo (agora)
Alarmes locais agendados no celular do **idoso** para cada dose.

## Fora do escopo (agora)
- Push do servidor para o cuidador (dose perdida / estoque baixo com o app
  fechado). Fica para depois do deploy, porque precisa do servidor na internet.
- Notificações no navegador (web): o app só agenda no celular.

## Abordagens consideradas
1. **Alarmes locais agendados no aparelho (escolhida).** Funcionam sem internet
   e no Expo Go; o celular não precisa do servidor na hora do alarme.
   Limite: não sabem de eventos novos do servidor até o app ser aberto.
2. **Push do servidor.** Única forma de avisar o cuidador sobre dose perdida;
   exige servidor público, token por aparelho e (no Android) build próprio.
   Adiada para depois do deploy.
3. **Só verificar com o app aberto (polling).** Não atende: não toca com o app
   fechado.

## Como funciona (aprovado)
- Ao entrar como idoso, o app pede permissão com explicação simples. Se negar,
  mostra um aviso discreto na tela de doses explicando como ligar depois.
- O app agenda alarmes das doses PENDENTES dos **próximos 2 dias**
  (hoje + amanhã) e **refaz a lista inteira** sempre que algo muda: ao abrir,
  ao confirmar dose, ao adiar, ao atualizar a lista (a cada 60 s / puxar).
- Texto: título "💊 Hora do <remédio> <concentração>", corpo "<dosagem>", com som.
- Tocar na notificação abre o app na tela de doses de hoje.
- Dose tomada → seu alarme some (porque a lista é refeita só com pendentes).
- "Lembrar em 10 minutos" → alarme no horário `adiada_ate`.
- Sair da conta cancela todos os alarmes.

## Decisões deixadas para quem implementa
- Biblioteca: `expo-notifications` (já compatível com o Expo Go).
- Doses de amanhã: buscar pela rota existente de doses do dia com a data.
- Limite do iOS: até 64 alarmes agendados; 2 dias cabem com folga.
