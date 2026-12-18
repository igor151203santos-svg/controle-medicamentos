"""
Prepara um banco vazio na nuvem: cria as tabelas a partir do schema.sql.

Só roda quando CRIAR_TABELAS_SE_FALTAR=true (no Render). No PC fica desligado.
"""

from pathlib import Path

from sqlalchemy import Engine, inspect

# banco/schema.sql fica na raiz do projeto (duas pastas acima de servidor/app).
SCHEMA = Path(__file__).resolve().parents[2] / "banco" / "schema.sql"


def criar_tabelas_se_faltar(engine: Engine, caminho_schema: Path = SCHEMA) -> bool:
    """Cria as tabelas se a tabela "usuario" não existir. Devolve True se criou."""
    if inspect(engine).has_table("usuario"):
        return False
    sql = caminho_schema.read_text(encoding="utf-8")
    with engine.begin() as conexao:  # tudo ou nada
        conexao.exec_driver_sql(sql)
    return True
