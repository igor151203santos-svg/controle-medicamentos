"""
Testes do cálculo do relatório de adesão (RF10).

Aqui nem precisamos do banco: o cálculo aceita qualquer objeto com os
campos de uma dose, então criamos "doses de mentira" com SimpleNamespace.
"""

from datetime import date, datetime
from types import SimpleNamespace

from app.relatorio import calcular_relatorio

AGORA = datetime(2026, 11, 25, 12, 0)


def dose(texto, medicamento, status, tomada=None):
    def ler(t):  # "24/11 08:00" -> datetime de 2026
        return datetime.strptime(f"2026/{t}", "%Y/%d/%m %H:%M")

    return SimpleNamespace(
        horario_previsto=ler(texto),
        medicamento=medicamento,
        status=status,
        horario_tomada=ler(tomada) if tomada else None,
    )


def test_adesao_conta_so_tomadas_e_perdidas():
    doses = [
        dose("24/11 08:00", "Losartana", "TOMADA", "24/11 08:10"),
        dose("24/11 20:00", "Losartana", "PERDIDA"),
        dose("25/11 08:00", "Losartana", "TOMADA", "25/11 08:30"),
        dose("25/11 08:00", "Metformina", "TOMADA", "25/11 07:50"),  # tomou antes = 0 de atraso
        dose("25/11 11:30", "Metformina", "PENDENTE"),  # ainda no prazo: aguardando
    ]
    r = calcular_relatorio(doses, AGORA)

    assert (r["tomadas"], r["perdidas"], r["aguardando"]) == (3, 1, 1)
    assert r["adesao_percentual"] == 75.0  # 3 de 4 concluídas
    assert r["atraso_medio_minutos"] == 13  # (10 + 30 + 0) / 3


def test_doses_do_futuro_ficam_de_fora():
    doses = [
        dose("25/11 08:00", "Losartana", "TOMADA", "25/11 08:00"),
        dose("25/11 20:00", "Losartana", "PENDENTE"),  # 20:00 ainda não chegou
    ]
    r = calcular_relatorio(doses, AGORA)
    assert (r["tomadas"], r["aguardando"]) == (1, 0)
    assert r["adesao_percentual"] == 100.0


def test_dose_tomada_antes_da_hora_conta():
    # 12:30 ainda não chegou (agora é 12:00), mas já foi confirmada às 11:45.
    doses = [dose("25/11 12:30", "Losartana", "TOMADA", "25/11 11:45")]
    r = calcular_relatorio(doses, AGORA)
    assert r["tomadas"] == 1
    assert r["atraso_medio_minutos"] == 0


def test_separado_por_medicamento_e_por_dia():
    doses = [
        dose("24/11 08:00", "Metformina", "PERDIDA"),
        dose("24/11 08:00", "Losartana", "TOMADA", "24/11 08:00"),
        dose("25/11 08:00", "Losartana", "TOMADA", "25/11 08:05"),
    ]
    r = calcular_relatorio(doses, AGORA)

    # Em ordem alfabética
    assert [(m["medicamento"], m["adesao_percentual"]) for m in r["por_medicamento"]] == [
        ("Losartana", 100.0),
        ("Metformina", 0.0),
    ]
    assert [(d["dia"], d["adesao_percentual"]) for d in r["por_dia"]] == [
        (date(2026, 11, 24), 50.0),
        (date(2026, 11, 25), 100.0),
    ]
    assert r["doses_perdidas"] == [
        {"horario_previsto": datetime(2026, 11, 24, 8, 0), "medicamento": "Metformina"}
    ]


def test_sem_doses_nao_divide_por_zero():
    r = calcular_relatorio([], AGORA)
    assert r["adesao_percentual"] is None
    assert r["atraso_medio_minutos"] is None
    assert r["por_dia"] == []
