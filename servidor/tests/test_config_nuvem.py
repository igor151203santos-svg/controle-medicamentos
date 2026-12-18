"""
Testes da configuração para a nuvem (deploy).
"""

from pathlib import Path
from types import SimpleNamespace

from app.banco import engine, montar_url_banco
from app.preparar_banco import criar_tabelas_se_faltar


def cfg(**extra):
    base = dict(
        database_url=None,
        db_usuario="postgres",
        db_senha="segredo",
        db_host="localhost",
        db_porta=5432,
        db_nome="controle_medicamentos",
    )
    base.update(extra)
    return SimpleNamespace(**base)


def test_database_url_postgres_vira_psycopg():
    url = montar_url_banco(cfg(database_url="postgres://u:p@ep-x.neon.tech/banco"))
    assert str(url).startswith("postgresql+psycopg://")
    assert url.host == "ep-x.neon.tech"
    assert url.database == "banco"


def test_database_url_mantem_sslmode():
    url = montar_url_banco(cfg(database_url="postgresql://u:p@ep-x.neon.tech/banco?sslmode=require"))
    assert url.drivername == "postgresql+psycopg"
    assert url.query["sslmode"] == "require"


def test_sem_database_url_usa_campos_db():
    url = montar_url_banco(cfg())
    assert url.drivername == "postgresql+psycopg"
    assert url.host == "localhost"
    assert url.database == "controle_medicamentos"
    assert url.password == "segredo"


def test_nao_recria_se_tabela_existe():
    # O banco local de desenvolvimento já tem as tabelas.
    schema = Path(__file__).resolve().parents[2] / "banco" / "schema.sql"
    assert criar_tabelas_se_faltar(engine, schema) is False
