"""
Conexão com o banco de dados PostgreSQL.
"""

from sqlalchemy import URL, create_engine

from app.config import config

# Monta o "endereço" do banco a partir das configurações.
# Usamos URL.create em vez de escrever o texto na mão porque ele trata
# sozinho senhas com caracteres especiais (como @, # ou %).
url_do_banco = URL.create(
    drivername="postgresql+psycopg",  # banco PostgreSQL, usando o driver psycopg
    username=config.db_usuario,
    password=config.db_senha,
    host=config.db_host,
    port=config.db_porta,
    database=config.db_nome,
)

# O "engine" é quem gerencia as conexões com o banco.
# Ele é criado uma vez só e reaproveitado pelo servidor inteiro.
engine = create_engine(url_do_banco)
