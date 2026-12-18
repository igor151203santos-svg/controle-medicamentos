"""
Testes do roteiro de demonstração (usado no deploy).
Rodam numa transação desfeita no final: o banco local não muda.
"""

from datetime import timedelta

import pytest
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app import tempo
from app.banco import engine
from app.demo import DOMINIO, resetar_demo
from app.modelos import Dose, Medicamento, Prescricao, Usuario


@pytest.fixture
def sessao():
    conexao = engine.connect()
    transacao = conexao.begin()
    s = Session(bind=conexao, join_transaction_mode="create_savepoint")
    yield s
    s.close()
    transacao.rollback()
    conexao.close()


def usuario(sessao, email):
    return sessao.scalar(select(Usuario).where(Usuario.email == email))


def test_cria_rosa_joao_ana(sessao):
    resetar_demo(sessao, tempo.agora())
    rosa = usuario(sessao, f"rosa{DOMINIO}")
    joao = usuario(sessao, f"joao{DOMINIO}")
    ana = usuario(sessao, f"ana{DOMINIO}")
    assert rosa.idoso and joao.idoso and ana.cuidador
    assert {i.id_usuario for i in ana.cuidador.idosos} == {rosa.id_usuario, joao.id_usuario}
    remedios = sessao.scalar(select(func.count()).select_from(Medicamento).where(Medicamento.id_idoso == rosa.id_usuario))
    assert remedios == 5


def test_rodar_duas_vezes_nao_duplica(sessao):
    agora = tempo.agora()
    resetar_demo(sessao, agora)
    resetar_demo(sessao, agora)
    demo = sessao.scalar(select(func.count()).select_from(Usuario).where(Usuario.email.like(f"%{DOMINIO}")))
    assert demo == 3
    rosa = usuario(sessao, f"rosa{DOMINIO}")
    remedios = sessao.scalar(select(func.count()).select_from(Medicamento).where(Medicamento.id_idoso == rosa.id_usuario))
    assert remedios == 5


def test_nao_toca_em_usuario_real(sessao):
    real = Usuario(nome="Pessoa Real", email="pessoa.real@exemplo.com.br", senha_hash="x")
    sessao.add(real)
    sessao.flush()
    resetar_demo(sessao, tempo.agora())
    assert usuario(sessao, "pessoa.real@exemplo.com.br") is not None


def test_historico_termina_hoje(sessao):
    agora = tempo.agora()
    resetar_demo(sessao, agora)
    rosa = usuario(sessao, f"rosa{DOMINIO}")
    doses = sessao.scalars(
        select(Dose)
        .join(Prescricao, Prescricao.id_prescricao == Dose.id_prescricao)
        .where(Prescricao.id_idoso == rosa.id_usuario, Dose.horario_previsto >= agora - timedelta(days=7),
               Dose.horario_previsto <= agora)
    ).all()
    status = [d.status for d in doses]
    assert status.count("TOMADA") >= 10
    assert status.count("PERDIDA") >= 1
    # E há doses agendadas para depois de agora (a tela "Hoje" não fica vazia).
    futuras = sessao.scalar(
        select(func.count()).select_from(Dose)
        .join(Prescricao, Prescricao.id_prescricao == Dose.id_prescricao)
        .where(Prescricao.id_idoso == rosa.id_usuario, Dose.horario_previsto > agora)
    )
    assert futuras > 0
