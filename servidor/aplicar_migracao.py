"""
Aplica um arquivo de migração SQL no banco, usando a senha do .env.

Uso (dentro da pasta "servidor", com o ambiente virtual ativado):
    python aplicar_migracao.py ../banco/migracoes/002_profissional_idoso_e_horario_inicio.sql

Tudo roda numa transação: se qualquer comando falhar, nada é aplicado.
"""

import sys
from pathlib import Path

from app.banco import engine

if len(sys.argv) != 2:
    print("Uso: python aplicar_migracao.py <arquivo.sql>")
    sys.exit(1)

arquivo = Path(sys.argv[1])
sql = arquivo.read_text(encoding="utf-8")

# engine.begin() abre uma transação e faz commit no final
# (ou desfaz tudo se der erro no meio).
with engine.begin() as conexao:
    conexao.exec_driver_sql(sql)

print(f"Migração aplicada: {arquivo.name}")
