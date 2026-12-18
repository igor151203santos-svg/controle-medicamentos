# 💊 Meus Remédios — Controle de Medicamentos para Idosos

Aplicativo para ajudar **idosos a tomarem seus remédios na hora certa** e permitir que
**cuidadores acompanhem** a rotina à distância. Projeto alinhado ao
**ODS 3 da ONU — Saúde e Bem-Estar**.

> Nasceu da modelagem feita na faculdade (requisitos, casos de uso, diagramas e banco).
> A implementação completa — servidor, banco, app e publicação — foi feita depois,
> como projeto de estudo e portfólio.

## 🔗 Experimente

**App:** https://controle-medicamentos-app-delta.vercel.app

| Perfil | E-mail | Senha |
|---|---|---|
| 👵 Idosa (vê os remédios do dia) | `rosa@emailteste-claude.com` | `senhaTeste123` |
| 👩 Cuidadora (painel, relatórios, cadastros) | `ana@emailteste-claude.com` | `senhaTeste123` |
| 👴 Idoso (remédio acabando) | `joao@emailteste-claude.com` | `senhaTeste123` |

> ⏳ O servidor está num plano gratuito que "dorme" sem uso: **o primeiro acesso pode levar
> ~50 segundos**. Depois fica rápido. Os dados de demonstração são fictícios e se renovam
> sozinhos, com uma semana de histórico sempre terminando no dia de hoje.

**API (documentação interativa):** https://meus-remedios-api.onrender.com/docs

## 📱 Telas

<!-- Prints tirados no iPhone: coloque os arquivos em docs/imagens/ -->
| Remédios de hoje (idosa) | Painel da cuidadora | Adesão |
|---|---|---|
| ![Remédios de hoje](docs/imagens/doses-hoje.png) | ![Painel](docs/imagens/painel.png) | ![Adesão](docs/imagens/adesao.png) |

## ✨ Funcionalidades

**Para o idoso**
- Lista dos remédios do dia com letras e botões grandes (pensado para acessibilidade).
- Botão **"Já tomei"** (baixa o estoque) e **"Lembrar em 10 minutos"**.
- **Notificação no celular** na hora de cada dose, mesmo com o app fechado.

**Para o cuidador**
- Painel com todos os idosos acompanhados: doses de hoje, doses perdidas e remédios acabando.
- **Avisos automáticos**: dose não confirmada no prazo e estoque baixo.
- Cadastro de idosos, remédios e horários (com resumo em português antes de salvar).
- **Relatório de adesão**: percentual, gráfico por dia, por remédio e doses perdidas.
- Compartilhar o acompanhamento com outros cuidadores e profissionais de saúde.

**No servidor**
- Agenda de doses gerada a partir da prescrição (frequência, início, duração).
- "Relógio" que roda a cada minuto: marca doses perdidas, envia lembretes e estende a agenda.
- Login com senha protegida (Argon2) e tokens JWT; cada usuário só vê o que pode.

## 🛠️ Tecnologias

| Parte | Tecnologias |
|---|---|
| App | React Native, Expo, expo-notifications, React Native Web |
| Servidor | Python, FastAPI, SQLAlchemy, Pydantic, Argon2, JWT |
| Banco | PostgreSQL |
| Testes | pytest (35 testes), Node test runner (9 testes) |
| Publicação | Render (API), Neon (PostgreSQL), Vercel (app web), GitHub |

## 🗂️ Estrutura

```
app/        App React Native (Expo) — telas, componentes, notificações
servidor/   API FastAPI — rotas, regras do ciclo da dose, agendador, testes
banco/      schema.sql e migrações do PostgreSQL
docs/       Design e planos de cada funcionalidade
render.yaml Receita de publicação da API no Render
```

## 💻 Rodar no seu computador

**Requisitos:** Python 3.13, Node.js, PostgreSQL.

```bash
# Banco: crie o banco "controle_medicamentos" e rode banco/schema.sql

# Servidor
cd servidor
python -m venv .venv
.venv\Scripts\activate          # Windows (no Linux/Mac: source .venv/bin/activate)
pip install -r requirements.txt
copy .env.example .env          # e preencha a senha do banco e o JWT_SEGREDO
uvicorn app.main:app --reload   # http://127.0.0.1:8000/docs

# App
cd app
npm install
npx expo start --web            # http://localhost:8081
```

Para abrir no celular com o **Expo Go** (mesma rede Wi-Fi):
`powershell -ExecutionPolicy Bypass -File .\iniciar-celular.ps1` dentro de `app/`.

**Testes:** `cd servidor && pytest` · `cd app && npm test`

## 📌 Próximos passos
- Avisos push no celular do cuidador (dose perdida / estoque baixo com o app fechado).
- App próprio nas lojas, com som de alarme personalizado.
