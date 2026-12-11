"""
Testes automáticos do cálculo da agenda de doses.

Como rodar (dentro da pasta "servidor", com o ambiente virtual ativado):
    pytest

O pytest procura funções que começam com "test_" e roda cada uma.
Dentro delas, "assert X" quer dizer "garanta que X é verdade".
Se algum assert falhar, o pytest mostra exatamente o que deu diferente.
"""

from datetime import date, datetime, time

from app.agenda import calcular_horarios


def dt(texto: str) -> datetime:
    """Atalho: dt("23/11/2026 08:00") -> datetime(2026, 11, 23, 8, 0)."""
    return datetime.strptime(texto, "%d/%m/%Y %H:%M")


def test_a_cada_12_horas_gera_duas_doses_por_dia():
    horarios = calcular_horarios(
        data_inicio=date(2026, 11, 23),
        horario_inicio=time(8, 0),
        frequencia_horas=12,
        data_fim=date(2026, 11, 24),
        desde=dt("23/11/2026 00:00"),
        ate=dt("30/11/2026 00:00"),
    )
    assert horarios == [
        dt("23/11/2026 08:00"),
        dt("23/11/2026 20:00"),
        dt("24/11/2026 08:00"),
        dt("24/11/2026 20:00"),
    ]


def test_dose_no_ultimo_dia_da_prescricao_entra():
    # O dia de fim conta inteiro: a dose das 20:00 do dia 24 deve entrar.
    horarios = calcular_horarios(
        date(2026, 11, 24), time(20, 0), 24, date(2026, 11, 24),
        desde=dt("24/11/2026 00:00"), ate=dt("30/11/2026 00:00"),
    )
    assert horarios == [dt("24/11/2026 20:00")]


def test_nao_gera_doses_do_passado():
    # A prescrição começou às 08:00, mas agora são 15:00:
    # a próxima dose é 20:00, e a das 08:00 não deve ser criada.
    horarios = calcular_horarios(
        date(2026, 11, 23), time(8, 0), 12, date(2026, 11, 23),
        desde=dt("23/11/2026 15:00"), ate=dt("30/11/2026 00:00"),
    )
    assert horarios == [dt("23/11/2026 20:00")]


def test_dose_exatamente_agora_entra():
    horarios = calcular_horarios(
        date(2026, 11, 23), time(8, 0), 12, date(2026, 11, 23),
        desde=dt("23/11/2026 08:00"), ate=dt("30/11/2026 00:00"),
    )
    assert horarios[0] == dt("23/11/2026 08:00")


def test_prescricao_que_comecou_dias_atras_mantem_o_ritmo():
    # Começou dia 20 às 06:00, a cada 8 h (06, 14, 22). Hoje é dia 23, 10:00.
    # A próxima dose tem que ser 14:00, mantendo o mesmo ritmo.
    horarios = calcular_horarios(
        date(2026, 11, 20), time(6, 0), 8, None,
        desde=dt("23/11/2026 10:00"), ate=dt("23/11/2026 23:59"),
    )
    assert horarios == [dt("23/11/2026 14:00"), dt("23/11/2026 22:00")]


def test_uso_continuo_para_no_limite_da_janela():
    # Sem data de fim: só gera até "ate" (a janela de dias), não infinito.
    horarios = calcular_horarios(
        date(2026, 11, 23), time(8, 0), 24, None,
        desde=dt("23/11/2026 00:00"), ate=dt("29/11/2026 23:59"),
    )
    assert len(horarios) == 7  # uma por dia, de 23 a 29
    assert horarios[-1] == dt("29/11/2026 08:00")


def test_prescricao_que_ainda_vai_comecar():
    # Começa só daqui a 2 dias: as doses começam no dia de início.
    horarios = calcular_horarios(
        date(2026, 11, 25), time(9, 0), 24, date(2026, 11, 26),
        desde=dt("23/11/2026 10:00"), ate=dt("30/11/2026 00:00"),
    )
    assert horarios == [dt("25/11/2026 09:00"), dt("26/11/2026 09:00")]


def test_prescricao_ja_encerrada_nao_gera_nada():
    horarios = calcular_horarios(
        date(2026, 11, 1), time(8, 0), 12, date(2026, 11, 10),
        desde=dt("23/11/2026 10:00"), ate=dt("30/11/2026 00:00"),
    )
    assert horarios == []


def test_frequencia_que_nao_divide_o_dia():
    # A cada 10 h os horários "andam" ao longo dos dias: isso é esperado.
    horarios = calcular_horarios(
        date(2026, 11, 23), time(8, 0), 10, date(2026, 11, 24),
        desde=dt("23/11/2026 00:00"), ate=dt("30/11/2026 00:00"),
    )
    assert horarios == [
        dt("23/11/2026 08:00"),
        dt("23/11/2026 18:00"),
        dt("24/11/2026 04:00"),
        dt("24/11/2026 14:00"),
    ]
