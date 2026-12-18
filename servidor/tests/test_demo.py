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
from app.demo import EMAILS_DEMO, resetar_demo
from app.seguranca import verificar_senha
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
    rosa = usuario(sessao, "rosa@email.com")
    joao = usuario(sessao, "joao@email.com")
    ana = usuario(sessao, "ana@email.com")
    assert rosa.idoso and joao.idoso and ana.cuidador
    assert {i.id_usuario for i in ana.cuidador.idosos} == {rosa.id_usuario, joao.id_usuario}
    remedios = sessao.scalar(select(func.count()).select_from(Medicamento).where(Medicamento.id_idoso == rosa.id_usuario))
    assert remedios == 5


def test_rodar_duas_vezes_nao_duplica(sessao):
    agora = tempo.agora()
    resetar_demo(sessao, agora)
    resetar_demo(sessao, agora)
    demo = sessao.scalar(select(func.count()).select_from(Usuario).where(Usuario.email.in_(EMAILS_DEMO)))
    assert demo == 3
    rosa = usuario(sessao, "rosa@email.com")
    remedios = sessao.scalar(select(func.count()).select_from(Medicamento).where(Medicamento.id_idoso == rosa.id_usuario))
    assert remedios == 5


def test_nao_toca_em_usuario_real(sessao):
    real = Usuario(nome="Pessoa Real", email="pessoa.real@exemplo.com.br", senha_hash="x")
    sessao.add(real)
    sessao.flush()
    resetar_demo(sessao, tempo.agora())
    assert usuario(sessao, "pessoa.real@exemplo.com.br") is not None


def test_senha_e_o_nome_mais_1234(sessao):
    resetar_demo(sessao, tempo.agora())
    for apelido in ("rosa", "joao", "ana"):
        u = usuario(sessao, f"{apelido}@email.com")
        assert verificar_senha(f"{apelido}1234", u.senha_hash)


def test_outro_usuario_do_mesmo_dominio_fica(sessao):
    # Alguém que se cadastrou como maria@email.com não é da demonstração.
    sessao.add(Usuario(nome="Maria", email="maria@email.com", senha_hash="x"))
    sessao.flush()
    resetar_demo(sessao, tempo.agora())
    assert usuario(sessao, "maria@email.com") is not None


def test_apaga_a_demonstracao_antiga(sessao):
    # Contas da versão anterior da demonstração não podem sobrar no servidor.
    if usuario(sessao, "rosa@emailteste-claude.com") is None:  # o banco local pode já ter
        sessao.add(Usuario(nome="Rosa antiga", email="rosa@emailteste-claude.com", senha_hash="x"))
        sessao.flush()
    resetar_demo(sessao, tempo.agora())
    assert usuario(sessao, "rosa@emailteste-claude.com") is None


def test_historico_termina_hoje(sessao):
    agora = tempo.agora()
    resetar_demo(sessao, agora)
    rosa = usuario(sessao, "rosa@email.com")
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
