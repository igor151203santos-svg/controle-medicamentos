# Deploy grátis para portfólio — design curto

## Por quê
O projeto é para estudo e portfólio. Quem avalia (ex.: entrevista) precisa abrir um
link e usar o app, sem instalar nada e sem o PC do autor ligado.

## Objetivo
- API (FastAPI) + PostgreSQL + app web publicados de graça.
- Dados de demonstração sempre "vivos": uma semana de histórico terminando hoje.
- README com link, prints e logins de demonstração.

## Fora do escopo
- Push para o cuidador (fica para um próximo passo).
- Domínio próprio, app nas lojas, som próprio de notificação.

## Abordagens consideradas
1. **Grátis — Render (API) + Neon (banco) + Vercel (app web)** — escolhida pelo usuário.
   Limite: a API grátis dorme após 15 min sem uso; o 1º acesso leva ~50 s.
   Enquanto dorme o agendador para; ao acordar ele põe as doses em dia.
2. Pago (~US$ 5–7/mês), API sempre acordada. Recusada: é portfólio.
3. Tudo na Vercel (API como funções serverless). Recusada: o agendador de 60 s não
   roda em serverless (cron grátis da Vercel é 1x por dia).

## Como funciona (decisões)
- **Configuração por variáveis de ambiente.** `DATABASE_URL` (do Neon) tem prioridade
  sobre `DB_*`; `JWT_SEGREDO` gerado pelo Render; `CORS_ORIGENS` com o endereço da Vercel.
- **Ninguém além do usuário vê as credenciais da nuvem.** Para isso, o próprio servidor:
  - cria as tabelas a partir de `banco/schema.sql` se elas não existirem
    (`CRIAR_TABELAS_SE_FALTAR=true`, só na nuvem);
  - recria os dados de demonstração ao iniciar (`DEMO_RESETAR_AO_INICIAR=true`, só na nuvem).
    Como a API grátis "dorme e acorda", a demonstração se renova sozinha e qualquer
    bagunça de visitantes some.
- **Demonstração**: Rosa (idosa, 5 remédios, ~76% de adesão), João (idoso, estoque baixo),
  Ana (cuidadora dos dois). Todos com e-mail `@emailteste-claude.com`; o reset apaga
  **somente** esse domínio.
- **App web**: `expo export --platform web` publicado na Vercel com
  `EXPO_PUBLIC_API_URL` apontando para a API do Render. Notificações não rodam na web.
- **Contas** (Render, Neon, Vercel) são criadas e conectadas pelo usuário.
