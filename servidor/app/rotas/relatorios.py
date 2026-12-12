"""
Rota do relatório de adesão (RF10): o cuidador e o médico acompanham
se o idoso está seguindo o tratamento.
"""

from datetime import date, datetime, time, timedelta
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import select
from sqlalchemy.orm import Session

from app import tempo
from app.banco import obter_sessao
from app.esquemas import RelatorioAdesao
from app.modelos import Dose, Prescricao, Usuario
from app.permissoes import obter_idoso_permitido
from app.relatorio import calcular_relatorio
from app.seguranca import obter_usuario_atual

router = APIRouter(tags=["Relatórios"])

MAXIMO_DE_DIAS = 366


@router.get("/idosos/{id_idoso}/relatorio", response_model=RelatorioAdesao)
def relatorio_de_adesao(
    id_idoso: int,
    inicio: Optional[date] = Query(None, description="Padrão: 6 dias antes do fim (uma semana)."),
    fim: Optional[date] = Query(None, description="Padrão: hoje."),
    usuario: Usuario = Depends(obter_usuario_atual),
    sessao: Session = Depends(obter_sessao),
):
    """Quantas doses foram tomadas e perdidas no período, no total, por remédio e por dia."""
    idoso = obter_idoso_permitido(sessao, usuario, id_idoso)

    fim = fim or tempo.hoje()
    inicio = inicio or fim - timedelta(days=6)
    if inicio > fim:
        raise HTTPException(status_code=422, detail="O início não pode ser depois do fim.")
    if (fim - inicio).days >= MAXIMO_DE_DIAS:
        raise HTTPException(status_code=422, detail="O período pode ter no máximo 1 ano.")

    doses = sessao.scalars(
        select(Dose)
        .join(Dose.prescricao)
        .where(
            Prescricao.id_idoso == idoso.id_usuario,
            Dose.horario_previsto >= datetime.combine(inicio, time.min),
            Dose.horario_previsto < datetime.combine(fim + timedelta(days=1), time.min),
        )
    ).all()

    return {
        "id_idoso": idoso.id_usuario,
        "nome_idoso": idoso.nome,
        "inicio": inicio,
        "fim": fim,
        **calcular_relatorio(doses, tempo.agora()),
    }
