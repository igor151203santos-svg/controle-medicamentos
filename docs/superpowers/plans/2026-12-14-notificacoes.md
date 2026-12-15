# Notificações locais de remédio — Plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** O celular do idoso toca um alarme local na hora de cada dose pendente, mesmo com o app fechado.

**Architecture:** Uma função pura (`montarAlarmes`) decide *quais* alarmes devem existir a partir das doses de hoje e amanhã; um módulo de plataforma (`notificacoes.js`) pede permissão, cancela tudo e agenda de novo com `expo-notifications`. A lista de doses do idoso chama o reagendamento sempre que recarrega.

**Tech Stack:** Expo SDK 58, `expo-notifications`, React Native; testes da parte pura com o executor nativo do Node (`node --test`).

**Spec:** `docs/superpowers/specs/2026-12-14-notificacoes-design.md`

## Global Constraints

- Só doses com `status === 'PENDENTE'` geram alarme.
- Janela: hoje + amanhã (2 dias), buscada com `buscarDosesDoDia(token, idIdoso, dia)` (`dia` em `AAAA-MM-DD`).
- Título exato: `💊 Hora do ${dose.medicamento}`; corpo: `dose.dosagem`; com som.
- Dose adiada: alarme em `adiada_ate` (não em `horario_previsto`).
- Máximo de 60 alarmes agendados (limite do iOS é 64).
- Na web (`Platform.OS === 'web'`) nada é agendado e nada quebra.
- Sair da conta cancela todos os alarmes.
- Horários do servidor são locais sem fuso (`"2026-12-14T08:00:00"`) e devem ser lidos como hora local.

## Review Focus

1. Dose adiada cujo `adiada_ate` já passou → nenhum alarme para ela (não tocar no passado). Teste na Task 1.
2. Falha de rede ao buscar amanhã → os alarmes antigos continuam (só cancela depois que as duas buscas deram certo). Teste manual na Task 2 (servidor desligado).
3. Permissão negada → app funciona normal e mostra aviso na tela de doses. Verificação na Task 3.
4. Reagendamentos sobrepostos (refresh de 60 s + "Já tomei" ao mesmo tempo) → sem alarmes duplicados (uma execução por vez). Garantido na Task 2.
5. Mais de 60 doses pendentes na janela → agenda só as 60 mais próximas. Teste na Task 1.

---

### Task 1: Decidir os alarmes (função pura)

**Files:**
- Create: `app/src/alarmes.js`
- Create: `app/tests/alarmes.test.mjs`
- Modify: `app/package.json` (script `"test": "node --test tests/"`)

**Interfaces:**
- Produces: `montarAlarmes(doses: DoseResposta[], agora: Date) -> Array<{ idDose: number, quando: Date, titulo: string, corpo: string }>` — ordenado por `quando`, no máximo 60, só no futuro.

- [ ] **Step 1: Escrever os testes** em `app/tests/alarmes.test.mjs` (`import { test } from 'node:test'`, `assert from 'node:assert/strict'`, `import { montarAlarmes } from '../src/alarmes.js'`), com `agora = new Date(2026, 11, 14, 10, 0)`:
  - `ignora doses tomadas e perdidas`: doses TOMADA/PERDIDA às 12:00 → `[]`.
  - `usa o horario previsto e o texto certo`: PENDENTE `medicamento:'Losartana 50 mg'`, `dosagem:'1 comprimido'`, `horario_previsto:'2026-12-14T12:00:00'` → um alarme, `quando.getHours()===12`, `titulo==='💊 Hora do Losartana 50 mg'`, `corpo==='1 comprimido'`.
  - `usa adiada_ate quando a dose foi adiada`: previsto 09:50, `adiada_ate:'2026-12-14T10:05:00'` → `quando.getMinutes()===5`.
  - `nao agenda no passado`: previsto 08:00 sem adiamento; e previsto 09:00 com `adiada_ate` 09:30 → `[]`.
  - `ordena e limita a 60`: 70 doses PENDENTE de minuto em minuto a partir de 10:01, embaralhadas → 60 alarmes, primeiro às 10:01, ordem crescente.
- [ ] **Step 2: Rodar e ver falhar** — `cd app; npm.cmd test` → FAIL (módulo não existe).
- [ ] **Step 3: Implementar `montarAlarmes`** em `app/src/alarmes.js` (sem importar nada de React Native, para o Node conseguir testar). `new Date('2026-12-14T12:00:00')` já é hora local.
- [ ] **Step 4: Rodar e ver passar** — `npm.cmd test` → 5 pass.
- [ ] **Step 5: Commit** — `git add app/src/alarmes.js app/tests/alarmes.test.mjs app/package.json`.

### Task 2: Agendar no aparelho

**Files:**
- Create: `app/src/notificacoes.js`
- Modify: `app/app.json` (plugin `"expo-notifications"`), `app/package.json` (via `npx.cmd expo install expo-notifications`)

**Interfaces:**
- Consumes: `montarAlarmes` (Task 1); `buscarDosesDoDia` (`app/src/api.js`); `dataISO(date)` (`app/src/formatar.js`).
- Produces:
  - `configurarNotificacoes(): void` — define o handler para mostrar alerta com som também com o app aberto.
  - `pedirPermissao(): Promise<boolean>` — pede só se ainda não decidido; `false` na web.
  - `reagendarAlarmes(token: string, idIdoso: number): Promise<number>` — busca hoje e amanhã, **só depois** cancela todos e agenda; devolve quantos agendou; na web devolve 0; se uma chamada já está em andamento, devolve a mesma promessa (sem duplicar); sem permissão devolve 0.
  - `cancelarAlarmes(): Promise<void>`.

- [ ] **Step 1: Instalar** — `cd app; npx.cmd expo install expo-notifications`; adicionar `"expo-notifications"` em `plugins` no `app.json`.
- [ ] **Step 2: Implementar `app/src/notificacoes.js`** com as assinaturas acima, usando `scheduleNotificationAsync({ content: { title, body, sound: true }, trigger: { type: SchedulableTriggerInputTypes.DATE, date: quando } })` e `cancelAllScheduledNotificationsAsync()`.
- [ ] **Step 3: Verificar** — `npm.cmd test` continua passando e o app web (`http://localhost:8081`) abre sem erro no console.
- [ ] **Step 4: Commit.**

### Task 3: Ligar na tela do idoso e no "Sair"

**Files:**
- Modify: `app/src/componentes/ListaDosesHoje.js`, `app/src/telas/TelaDosesHoje.js`, `app/App.js`

**Interfaces:**
- Consumes: `configurarNotificacoes`, `pedirPermissao`, `reagendarAlarmes`, `cancelarAlarmes` (Task 2).
- Produces: prop nova `aoMudarDoses?: () => void` em `ListaDosesHoje`, chamada depois de cada `carregar()` bem-sucedido (abrir, 60 s, puxar, "Já tomei", "Lembrar em 10 minutos").

- [ ] **Step 1:** `App.js`: chamar `configurarNotificacoes()` uma vez; em `aoSair`, `await cancelarAlarmes()` antes de `apagarToken()`.
- [ ] **Step 2:** `TelaDosesHoje`: ao montar, `pedirPermissao()`; guarda o resultado. Passa `aoMudarDoses={() => reagendarAlarmes(token, usuario.id_usuario)}` para a lista. Se permissão negada (e não for web), mostra aviso: "🔕 Os avisos estão desligados. Para o celular avisar na hora do remédio, ligue as notificações do Expo Go nos Ajustes do celular."
- [ ] **Step 3:** `ListaDosesHoje`: chamar `aoMudarDoses?.()` ao fim de `carregar()` quando der certo. A tela do cuidador não passa a prop (não agenda nada).
- [ ] **Step 4: Verificar no iPhone (Expo Go):** entrar como Rosa → aceitar permissão; cadastrar (como Ana, pela API ou app) uma dose da Rosa para daqui a 2 min; fechar o app; a notificação "💊 Hora do …" toca; tocar nela abre o app direto em "Remédios de hoje" (o idoso só tem essa tela, então não precisa de navegação extra). Tocar "Já tomei" em outra dose e confirmar (log/contagem) que ela saiu da lista agendada. Sair da conta → nenhuma notificação depois.
- [ ] **Step 5: Commit.**
