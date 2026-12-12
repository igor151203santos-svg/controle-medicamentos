"""
Relatório de adesão ao tratamento (RF10).

"Adesão" = de todas as doses que já deviam ter sido tomadas, quantas
foram de fato tomadas. Ex.: 18 tomadas e 2 perdidas = 90% de adesão.

Duas decisões:
- Doses do FUTURO não entram (ainda não dava para tomar), a não ser
  que já tenham sido tomadas (dá para confirmar até 1 h antes).
- Doses PENDENTES ainda dentro do prazo aparecem à parte, como
  "aguardando", e não contam contra a adesão: o idoso ainda pode tomar.

Como em agenda.py, o cálculo é uma função "pura" (sem banco e sem
relógio), testada em tests/test_relatorio.py.
"""

from collections import defaultdict
from dataclasses import dataclass
from datetime import date, datetime
from typing import Iterable, Optional


@dataclass
class Contagem:
    tomadas: int = 0
    perdidas: int = 0
    aguardando: int = 0

    def somar(self, status: str) -> None:
        if status == "TOMADA":
            self.tomadas += 1
        elif status == "PERDIDA":
            self.perdidas += 1
        else:
            self.aguardando += 1

    @property
    def adesao_percentual(self) -> Optional[float]:
        """None quando ainda não há nenhuma dose concluída (evita dividir por zero)."""
        concluidas = self.tomadas + self.perdidas
        if concluidas == 0:
            return None
        return round(100 * self.tomadas / concluidas, 1)

    def como_dicionario(self) -> dict:
        return {
            "tomadas": self.tomadas,
            "perdidas": self.perdidas,
            "aguardando": self.aguardando,
            "adesao_percentual": self.adesao_percentual,
        }


def calcular_relatorio(doses: Iterable, agora: datetime) -> dict:
    """
    Recebe as doses do período (qualquer objeto com status, medicamento,
    horario_previsto e horario_tomada) e devolve os números do relatório.
    """
    total = Contagem()
    por_medicamento: dict[str, Contagem] = defaultdict(Contagem)
    por_dia: dict[date, Contagem] = defaultdict(Contagem)
    atrasos: list[float] = []
    perdidas = []

    for dose in doses:
        if dose.horario_previsto > agora and dose.status != "TOMADA":
            continue  # dose do futuro ainda não tomada: fora da conta

        total.somar(dose.status)
        por_medicamento[dose.medicamento].somar(dose.status)
        por_dia[dose.horario_previsto.date()].somar(dose.status)

        if dose.status == "TOMADA" and dose.horario_tomada is not None:
            # Tomou antes da hora conta como 0 de atraso (não "atraso negativo").
            atraso = (dose.horario_tomada - dose.horario_previsto).total_seconds() / 60
            atrasos.append(max(0.0, atraso))
        elif dose.status == "PERDIDA":
            perdidas.append(
                {"horario_previsto": dose.horario_previsto, "medicamento": dose.medicamento}
            )

    return {
        **total.como_dicionario(),
        "atraso_medio_minutos": round(sum(atrasos) / len(atrasos)) if atrasos else None,
        "por_medicamento": [
            {"medicamento": nome, **c.como_dicionario()}
            for nome, c in sorted(por_medicamento.items())
        ],
        "por_dia": [
            {"dia": dia, **c.como_dicionario()} for dia, c in sorted(por_dia.items())
        ],
        "doses_perdidas": sorted(perdidas, key=lambda p: p["horario_previsto"], reverse=True),
    }
