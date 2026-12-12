"""
O agendador: um "relógio" que roda junto com o servidor e, a cada
minuto, executa uma volta do ciclo das doses (ciclo_dose.executar_ciclo):
marca as perdidas, cria os lembretes e estende a agenda.

Ele usa asyncio, o jeito do Python de fazer várias coisas "ao mesmo
tempo" num só programa: enquanto o agendador espera o próximo minuto,
o servidor continua atendendo o app normalmente.
"""

import asyncio
import logging

from app import tempo
from app.banco import SessaoLocal
from app.ciclo_dose import executar_ciclo
from app.config import config

log = logging.getLogger("agendador")


def rodar_uma_vez() -> dict[str, int]:
    with SessaoLocal() as sessao:
        return executar_ciclo(sessao, tempo.agora())


async def rodar_para_sempre() -> None:
    while True:
        try:
            # to_thread: o trabalho com o banco roda "ao lado", sem travar o servidor.
            resultado = await asyncio.to_thread(rodar_uma_vez)
            if any(resultado.values()):
                log.warning("Agendador: %s", resultado)
        except Exception:
            # Um erro numa volta não pode derrubar o relógio: registra e segue.
            log.exception("Erro no agendador")
        await asyncio.sleep(config.agendador_intervalo_segundos)
