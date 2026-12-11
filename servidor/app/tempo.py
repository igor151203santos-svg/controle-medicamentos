"""
Data e hora "oficiais" do sistema.

Todos os horários do banco (horario_previsto, horario_tomada...) são
guardados no horário de Brasília, sem fuso anotado. Para não haver
confusão, o resto do código pega "agora" e "hoje" SEMPRE por aqui,
e nunca chama datetime.now() direto.

Por quê? Se o servidor um dia rodar na nuvem, numa máquina configurada
em outro fuso (ex.: Estados Unidos), datetime.now() daria a hora de lá,
e os lembretes sairiam com horas de diferença.
"""

from datetime import date, datetime
from zoneinfo import ZoneInfo

from app.config import config

FUSO = ZoneInfo(config.fuso_horario)


def agora() -> datetime:
    """Data e hora atuais no fuso do sistema, sem segundos quebrados."""
    return datetime.now(FUSO).replace(tzinfo=None, microsecond=0)


def hoje() -> date:
    return agora().date()
