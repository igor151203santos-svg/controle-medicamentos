"""
Ponto de entrada do servidor.

Para rodar (com o ambiente virtual ativado, dentro da pasta "servidor"):
    uvicorn app.main:app --reload --reload-dir app

Depois abra no navegador: http://127.0.0.1:8000/docs
"""

import asyncio
from contextlib import asynccontextmanager

from fastapi import FastAPI
from sqlalchemy import text

from app.agendador import rodar_para_sempre
from app.banco import engine
from app.config import config
from app.rotas import alertas, autenticacao, doses, idosos, medicamentos, prescricoes, relatorios, usuarios


@asynccontextmanager
async def ciclo_de_vida(app: FastAPI):
    """O que roda quando o servidor liga (antes do yield) e desliga (depois)."""
    tarefa = asyncio.create_task(rodar_para_sempre()) if config.agendador_ativo else None
    yield
    if tarefa:
        tarefa.cancel()


# Cria a aplicação. O título e a descrição aparecem na página /docs.
app = FastAPI(
    title="Controle de Medicamentos para Idosos",
    description="API do sistema de controle de medicamentos (ODS 3).",
    version="0.6.0",
    lifespan=ciclo_de_vida,
)

# "Pluga" no servidor as rotas que estão em outros arquivos.
app.include_router(autenticacao.router)
app.include_router(usuarios.router)
app.include_router(idosos.router)
app.include_router(medicamentos.router)
app.include_router(prescricoes.router)
app.include_router(doses.router)
app.include_router(alertas.router)
app.include_router(relatorios.router)


# "@app.get('/')" quer dizer: quando alguém pedir o endereço "/" com o
# método GET (o método usado para "ler" algo), execute a função abaixo.
@app.get("/", tags=["Sistema"])
def inicio():
    # O FastAPI transforma o dicionário Python em JSON automaticamente.
    return {"mensagem": "Servidor do Controle de Medicamentos funcionando!"}


@app.get("/saude", tags=["Sistema"])
def verificar_saude():
    """Confere se o servidor consegue conversar com o banco de dados."""
    # "with" abre uma conexão e garante que ela seja fechada no final,
    # mesmo se der erro no meio do caminho.
    with engine.connect() as conexao:
        # Pergunta ao PostgreSQL quais tabelas existem no nosso banco.
        resultado = conexao.execute(
            text(
                "SELECT table_name FROM information_schema.tables "
                "WHERE table_schema = 'public' ORDER BY table_name"
            )
        )
        tabelas = [linha.table_name for linha in resultado]

    return {
        "servidor": "ok",
        "banco": "conectado",
        "quantidade_de_tabelas": len(tabelas),
        "tabelas": tabelas,
    }
