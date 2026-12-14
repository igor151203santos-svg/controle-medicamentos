"""
Configurações do servidor.

Os valores vêm do arquivo .env (que fica só no seu computador e nunca
vai para o Git). Assim, a senha do banco não fica escrita no código.
"""

from pydantic_settings import BaseSettings, SettingsConfigDict


class Configuracoes(BaseSettings):
    # Cada atributo abaixo é lido de uma linha do .env com o mesmo nome
    # (maiúsculas ou minúsculas tanto faz). Se não estiver no .env,
    # usa o valor padrão depois do "=".
    db_usuario: str = "postgres"
    db_senha: str  # sem valor padrão: é obrigatório estar no .env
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
    cors_origens: list[str] = ["http://localhost:8081", "http://127.0.0.1:8081"]

    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8")


# Criamos um único objeto com as configurações, que o resto do código importa.
config = Configuracoes()
