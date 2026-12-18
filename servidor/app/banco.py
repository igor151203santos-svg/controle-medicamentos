"""
Conexão com o banco de dados PostgreSQL.
"""

from sqlalchemy import URL, create_engine, make_url
from sqlalchemy.orm import DeclarativeBase, sessionmaker

from app.config import config


def montar_url_banco(cfg) -> URL:
    """
    Monta o "endereço" do banco a partir das configurações.

    - Na nuvem: usa DATABASE_URL (ex.: "postgresql://...neon.tech/banco?sslmode=require")
      e só troca o começo para usar o driver psycopg.
    - No PC: monta com os campos DB_*. URL.create trata sozinho senhas com
      caracteres especiais (como @, # ou %).
    """
    if cfg.database_url:
        return make_url(cfg.database_url).set(drivername="postgresql+psycopg")
    return URL.create(
        drivername="postgresql+psycopg",  # banco PostgreSQL, usando o driver psycopg
        username=cfg.db_usuario,
        password=cfg.db_senha,
        host=cfg.db_host,
        port=cfg.db_porta,
        database=cfg.db_nome,
    )


url_do_banco = montar_url_banco(config)

# O "engine" é quem gerencia as conexões com o banco.
# Ele é criado uma vez só e reaproveitado pelo servidor inteiro.
# connect_timeout: se o banco não responder em 15 s, dá erro em vez de travar.
# pool_pre_ping: confere se a conexão guardada ainda vale (o Neon grátis
# "dorme" e derruba conexões paradas).
engine = create_engine(url_do_banco, connect_args={"connect_timeout": 15}, pool_pre_ping=True)

# Uma "sessão" é uma conversa com o banco: você lê, adiciona e altera
# objetos, e no final confirma tudo de uma vez com commit().
SessaoLocal = sessionmaker(bind=engine)


class Base(DeclarativeBase):
    """Classe mãe de todos os modelos (cada modelo = uma tabela)."""


def obter_sessao():
    """
    Abre uma sessão para cada pedido que chega ao servidor e fecha no final.

    O "yield" entrega a sessão para a rota e espera ela terminar;
    depois disso, o "with" fecha a sessão automaticamente.
    """
    with SessaoLocal() as sessao:
        yield sessao
