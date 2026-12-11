"""
Geração da agenda de doses a partir da prescrição (RF05).

A ideia em uma frase: a primeira dose é no dia e hora de início, e as
seguintes vêm a cada "frequencia_horas", até a data de fim.

Exemplo: início 23/11 às 08:00, a cada 12 h, até 25/11
    23/11 08:00, 23/11 20:00, 24/11 08:00, 24/11 20:00, 25/11 08:00, 25/11 20:00

Duas decisões importantes:

1. Só geramos doses do FUTURO. Se a prescrição começou na semana passada,
   não criamos as doses passadas (elas virariam "perdidas" na hora e
   disparariam alertas falsos para o cuidador).

2. Só geramos alguns dias à frente (config.dias_agenda, padrão 7).
   Uma prescrição de uso contínuo (sem data de fim) geraria infinitas
   doses. Em vez disso, a agenda vai sendo "estendida" aos poucos:
   todo dia o sistema gera mais um dia (isso entra no passo do agendador).
"""

import math
from datetime import date, datetime, time, timedelta
from typing import Optional

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.config import config
from app.modelos import Dose, Prescricao


def calcular_horarios(
    data_inicio: date,
    horario_inicio: time,
    frequencia_horas: int,
    data_fim: Optional[date],
    desde: datetime,
    ate: datetime,
) -> list[datetime]:
    """
    Calcula os horários das doses entre "desde" e "ate" (inclusive).

    É uma função "pura": só faz contas com o que recebe, sem banco de
    dados e sem relógio. Isso deixa ela fácil de testar (tests/test_agenda.py).
    """
    primeira = datetime.combine(data_inicio, horario_inicio)
    passo = timedelta(hours=frequencia_horas)

    # O limite é o que vier primeiro: "ate" ou o fim do último dia da prescrição.
    limite = ate
    if data_fim is not None:
        limite = min(limite, datetime.combine(data_fim, time.max))

    # Se "desde" já passou da primeira dose, pulamos direto para a
    # primeira dose que cai em "desde" ou depois dele.
    # Ex.: primeira 08:00, a cada 12 h, desde 15:00 -> pula 1 passo -> 20:00.
    if desde > primeira:
        passos_a_pular = math.ceil((desde - primeira) / passo)
        horario = primeira + passos_a_pular * passo
    else:
        horario = primeira

    horarios = []
    while horario <= limite:
        horarios.append(horario)
        horario += passo
    return horarios


def gerar_doses(sessao: Session, prescricao: Prescricao, agora: datetime) -> int:
    """
    Cria no banco as doses que faltam para os próximos dias.
    Devolve quantas doses novas foram criadas.

    Pode ser chamada várias vezes sem problema: as doses que já existem
    são puladas (e a regra uq_dose_horario do banco garante isso também).
    """
    ate = agora + timedelta(days=config.dias_agenda)
    horarios = calcular_horarios(
        data_inicio=prescricao.data_inicio,
        horario_inicio=prescricao.horario_inicio,
        frequencia_horas=prescricao.frequencia_horas,
        data_fim=prescricao.data_fim,
        desde=agora,
        ate=ate,
    )

    # Quais desses horários já existem? Um "set" deixa a busca rápida.
    ja_existem = set(
        sessao.scalars(
            select(Dose.horario_previsto).where(
                Dose.id_prescricao == prescricao.id_prescricao,
                Dose.horario_previsto >= agora,
            )
        )
    )

    novas = [
        Dose(id_prescricao=prescricao.id_prescricao, horario_previsto=h)
        for h in horarios
        if h not in ja_existem
    ]
    sessao.add_all(novas)
    return len(novas)
