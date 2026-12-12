"""
Testes do ciclo da dose: "Já tomei", adiar, dose perdida, lembretes e alertas.

Diferente de test_agenda.py, estes testes usam o banco de verdade.
O truque para não sujar o banco: cada teste roda dentro de uma
TRANSAÇÃO que é desfeita (rollback) no final. Tudo o que o teste
criou some, como se nunca tivesse existido.

E como as regras recebem "agora" por parâmetro, os testes escolhem a
hora que quiserem: 08:00, 08:59, 09:01... sem esperar o relógio.
"""

import uuid
from datetime import date, datetime, time, timedelta

import pytest
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.banco import engine
from app.ciclo_dose import (
    RegraDaDose,
    adiar_dose,
    confirmar_dose,
    enviar_lembretes,
    estender_agendas,
    marcar_doses_perdidas,
)
from app.modelos import Alerta, Cuidador, Dose, Idoso, Medicamento, Prescricao, Usuario

OITO_HORAS = datetime(2030, 1, 10, 8, 0)  # um dia qualquer, longe de dados reais


def minutos(n: int) -> timedelta:
    return timedelta(minutes=n)


@pytest.fixture
def sessao():
    conexao = engine.connect()
    transacao = conexao.begin()
    # create_savepoint: os commit() do código viram "pontos de salvamento"
    # dentro da transação, que no fim é desfeita por inteiro.
    s = Session(bind=conexao, join_transaction_mode="create_savepoint")
    yield s
    s.close()
    transacao.rollback()
    conexao.close()


def criar_usuario(sessao, nome):
    return Usuario(
        nome=nome,
        email=f"{uuid.uuid4().hex[:10]}@emailteste-claude.com",
        senha_hash="x",
    )


@pytest.fixture
def cenario(sessao):
    """Um idoso com um cuidador, um remédio e uma dose às 08:00 (tolerância 60 min)."""
    idoso = Idoso(usuario=criar_usuario(sessao, "Dona Rosa"), data_nascimento=date(1945, 3, 2))
    cuidador = Cuidador(usuario=criar_usuario(sessao, "Carlos"))
    idoso.cuidadores.append(cuidador)
    remedio = Medicamento(
        idoso=idoso, nome="Losartana", concentracao="50mg", estoque_atual=8, estoque_minimo=5
    )
    prescricao = Prescricao(
        id_idoso=0,  # preenchido abaixo, depois que o idoso ganhar id
        id_criado_por=0,
        medicamento=remedio,
        dosagem="1 comprimido",
        quantidade_por_dose=2,
        frequencia_horas=24,
        tolerancia_minutos=60,
        data_inicio=OITO_HORAS.date(),
        horario_inicio=time(8, 0),
        data_fim=OITO_HORAS.date() + timedelta(days=10),
    )
    sessao.add_all([idoso, cuidador])
    sessao.flush()
    prescricao.id_idoso = idoso.id_usuario
    prescricao.id_criado_por = cuidador.id_usuario
    dose = Dose(prescricao=prescricao, horario_previsto=OITO_HORAS)
    sessao.add_all([prescricao, dose])
    sessao.flush()
    return {"idoso": idoso, "cuidador": cuidador, "remedio": remedio, "dose": dose}


def alertas_da_dose(sessao, dose, tipo):
    return sessao.scalars(
        select(Alerta).where(Alerta.id_dose == dose.id_dose, Alerta.tipo == tipo)
    ).all()


# --- "Já tomei" -------------------------------------------------------
def test_confirmar_marca_tomada_e_desconta_estoque(sessao, cenario):
    dose = cenario["dose"]
    confirmar_dose(sessao, dose, OITO_HORAS + minutos(5))

    assert dose.status == "TOMADA"
    assert dose.horario_tomada == OITO_HORAS + minutos(5)
    assert cenario["remedio"].estoque_atual == 6  # 8 - 2 comprimidos


def test_nao_confirma_duas_vezes(sessao, cenario):
    confirmar_dose(sessao, cenario["dose"], OITO_HORAS)
    with pytest.raises(RegraDaDose):
        confirmar_dose(sessao, cenario["dose"], OITO_HORAS)


def test_nao_confirma_muito_antes_da_hora(sessao, cenario):
    with pytest.raises(RegraDaDose):
        confirmar_dose(sessao, cenario["dose"], OITO_HORAS - minutos(61))
    confirmar_dose(sessao, cenario["dose"], OITO_HORAS - minutos(59))  # 59 min antes pode
    assert cenario["dose"].status == "TOMADA"


def test_alerta_de_estoque_so_quando_cruza_o_minimo(sessao, cenario):
    dose, remedio, cuidador = cenario["dose"], cenario["remedio"], cenario["cuidador"]
    confirmar_dose(sessao, dose, OITO_HORAS)  # 8 -> 6: ainda acima do mínimo 5
    sessao.flush()
    assert alertas_da_dose(sessao, dose, "ESTOQUE_BAIXO") == []

    dose2 = Dose(prescricao=dose.prescricao, horario_previsto=OITO_HORAS + timedelta(days=1))
    sessao.add(dose2)
    sessao.flush()
    confirmar_dose(sessao, dose2, dose2.horario_previsto)  # 6 -> 4: cruzou!
    sessao.flush()
    alertas = alertas_da_dose(sessao, dose2, "ESTOQUE_BAIXO")
    assert len(alertas) == 1
    assert alertas[0].id_usuario_destino == cuidador.id_usuario
    assert "Restam 4" in alertas[0].mensagem

    dose3 = Dose(prescricao=dose.prescricao, horario_previsto=OITO_HORAS + timedelta(days=2))
    sessao.add(dose3)
    sessao.flush()
    confirmar_dose(sessao, dose3, dose3.horario_previsto)  # 4 -> 2: já estava baixo
    sessao.flush()
    assert alertas_da_dose(sessao, dose3, "ESTOQUE_BAIXO") == []

    remedio.estoque_atual = 1
    dose4 = Dose(prescricao=dose.prescricao, horario_previsto=OITO_HORAS + timedelta(days=3))
    sessao.add(dose4)
    sessao.flush()
    confirmar_dose(sessao, dose4, dose4.horario_previsto)  # 1 -> 0 (nunca negativo)
    sessao.flush()
    assert remedio.estoque_atual == 0
    assert "acabou" in alertas_da_dose(sessao, dose4, "ESTOQUE_BAIXO")[0].mensagem


def test_sem_cuidador_o_aviso_vai_para_o_idoso(sessao, cenario):
    cenario["idoso"].cuidadores.clear()
    cenario["remedio"].estoque_atual = 6
    confirmar_dose(sessao, cenario["dose"], OITO_HORAS)  # 6 -> 4
    sessao.flush()
    alerta = alertas_da_dose(sessao, cenario["dose"], "ESTOQUE_BAIXO")[0]
    assert alerta.id_usuario_destino == cenario["idoso"].id_usuario


# --- Dose perdida -----------------------------------------------------
def test_dose_vira_perdida_so_depois_da_tolerancia(sessao, cenario):
    dose = cenario["dose"]
    marcar_doses_perdidas(sessao, OITO_HORAS + minutos(59))
    assert dose.status == "PENDENTE"

    marcar_doses_perdidas(sessao, OITO_HORAS + minutos(61))
    sessao.flush()
    assert dose.status == "PERDIDA"
    alertas = alertas_da_dose(sessao, dose, "DOSE_PERDIDA")
    assert [a.id_usuario_destino for a in alertas] == [cenario["cuidador"].id_usuario]
    assert "Dona Rosa não confirmou" in alertas[0].mensagem

    # Rodar de novo não repete o aviso.
    marcar_doses_perdidas(sessao, OITO_HORAS + minutos(90))
    sessao.flush()
    assert len(alertas_da_dose(sessao, dose, "DOSE_PERDIDA")) == 1


def test_dose_perdida_nao_pode_ser_confirmada(sessao, cenario):
    marcar_doses_perdidas(sessao, OITO_HORAS + minutos(61))
    with pytest.raises(RegraDaDose):
        confirmar_dose(sessao, cenario["dose"], OITO_HORAS + minutos(62))


def test_dose_tomada_nunca_vira_perdida(sessao, cenario):
    confirmar_dose(sessao, cenario["dose"], OITO_HORAS)
    marcar_doses_perdidas(sessao, OITO_HORAS + minutos(120))
    assert cenario["dose"].status == "TOMADA"


# --- Lembretes e "Lembrar em 10 minutos" -----------------------------
def test_lembrete_na_hora_da_dose_uma_vez_so(sessao, cenario):
    dose = cenario["dose"]
    enviar_lembretes(sessao, OITO_HORAS - minutos(1))
    sessao.flush()
    assert alertas_da_dose(sessao, dose, "LEMBRETE") == []  # ainda não é a hora

    enviar_lembretes(sessao, OITO_HORAS)
    enviar_lembretes(sessao, OITO_HORAS + minutos(1))
    sessao.flush()
    lembretes = alertas_da_dose(sessao, dose, "LEMBRETE")
    assert len(lembretes) == 1
    assert lembretes[0].id_usuario_destino == cenario["idoso"].id_usuario


def test_adiar_lembra_de_novo_depois_de_10_minutos(sessao, cenario):
    dose = cenario["dose"]
    enviar_lembretes(sessao, OITO_HORAS)  # lembrete das 08:00
    adiar_dose(sessao, dose, OITO_HORAS + minutos(2))
    assert dose.adiada_ate == OITO_HORAS + minutos(12)

    enviar_lembretes(sessao, OITO_HORAS + minutos(11))
    sessao.flush()
    assert len(alertas_da_dose(sessao, dose, "LEMBRETE")) == 1  # ainda não

    enviar_lembretes(sessao, OITO_HORAS + minutos(12))
    sessao.flush()
    assert len(alertas_da_dose(sessao, dose, "LEMBRETE")) == 2  # lembrou de novo


def test_adiar_nao_passa_do_prazo(sessao, cenario):
    dose = cenario["dose"]
    adiar_dose(sessao, dose, OITO_HORAS + minutos(55))
    assert dose.adiada_ate == OITO_HORAS + minutos(60)  # parou no prazo, não 09:05

    with pytest.raises(RegraDaDose):
        adiar_dose(sessao, dose, OITO_HORAS + minutos(60))


def test_nao_adia_antes_da_hora(sessao, cenario):
    with pytest.raises(RegraDaDose):
        adiar_dose(sessao, cenario["dose"], OITO_HORAS - minutos(5))


# --- Agenda sempre estendida ------------------------------------------
def test_agendador_estende_a_agenda_sem_duplicar(sessao, cenario):
    prescricao = cenario["dose"].prescricao
    agora = OITO_HORAS + minutos(30)
    estender_agendas(sessao, agora)
    sessao.flush()
    horarios = sessao.scalars(
        select(Dose.horario_previsto).where(Dose.id_prescricao == prescricao.id_prescricao)
    ).all()
    # 1 dose de hoje (já existia) + amanhã até daqui a 7 dias
    assert len(horarios) == 8
    assert len(set(horarios)) == 8

    assert estender_agendas(sessao, agora) == 0
