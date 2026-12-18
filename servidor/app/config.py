"""
Configurações do servidor.

Os valores vêm do arquivo .env (que fica só no seu computador e nunca
vai para o Git). Assim, a senha do banco não fica escrita no código.
"""

from typing import Optional

from pydantic_settings import BaseSettings, SettingsConfigDict


class Configuracoes(BaseSettings):
    # Cada atributo abaixo é lido de uma linha do .env com o mesmo nome
    # (maiúsculas ou minúsculas tanto faz). Se não estiver no .env,
    # usa o valor padrão depois do "=".
    # Na nuvem (Neon), o banco vem num endereço só: DATABASE_URL.
    # Se ele existir, os campos DB_* abaixo são ignorados.
    database_url: Optional[str] = None

    db_usuario: str = "postgres"
    db_senha: str = ""  # no PC vem do .env; na nuvem usamos DATABASE_URL
    db_host: str = "localhost"
    db_porta: int = 5432
    db_nome: str = "controle_medicamentos"

    # Tokens de login (JWT)
    jwt_segredo: str  # obrigatório: chave secreta que "assina" os tokens
    jwt_expira_minutos: int = 60 * 24 * 7  # o login vale por 7 dias

    # Agenda de doses
    fuso_horario: str = "America/Sao_Paulo"
    dias_agenda: int = 7  # quantos dias à frente as doses ficam geradas

    # Ciclo da dose (passo 7)
    antecedencia_confirmacao_minutos: int = 60  # dá para confirmar até 1 h antes
    agendador_ativo: bool = True  # liga o "relógio" que roda junto do servidor
    agendador_intervalo_segundos: int = 60  # de quanto em quanto tempo ele roda

    # Endereços de onde o app pode chamar a API pelo NAVEGADOR (CORS).
    # 8081 é a porta do Expo quando testamos o app no navegador.
    # Na nuvem, passe uma lista em JSON, ex.: CORS_ORIGENS=["https://meu-app.vercel.app"]
    cors_origens: list[str] = ["http://localhost:8081", "http://127.0.0.1:8081"]

    # Só na nuvem (no PC ficam desligados):
    criar_tabelas_se_faltar: bool = False  # cria as tabelas do schema.sql num banco vazio
    demo_resetar_ao_iniciar: bool = False  # recria os dados de demonstração ao ligar

    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8")


# Criamos um único objeto com as configurações, que o resto do código importa.
config = Configuracoes()
