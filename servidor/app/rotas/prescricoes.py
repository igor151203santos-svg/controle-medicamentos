"""
Rotas de prescrições (RF04) e da agenda de doses (RF05, consulta do RF07).
"""

from datetime import date, datetime, time, timedelta
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import select
from sqlalchemy.orm import Session

from app import tempo
from app.agenda import gerar_doses
from app.banco import obter_sessao
from app.esquemas import DoseResposta, PrescricaoCriada, PrescricaoCriar, PrescricaoResposta
from app.modelos import Dose, Medicamento, Prescricao, Usuario
from app.permissoes import exigir_pode_prescrever, obter_idoso_permitido
from app.seguranca import obter_usuario_atual

router = APIRouter(tags=["Prescrições e agenda"])


@router.post(
    "/idosos/{id_idoso}/prescricoes", response_model=PrescricaoCriada, status_code=201
)
def cadastrar_prescricao(
    id_idoso: int,
    dados: PrescricaoCriar,
    usuario: Usuario = Depends(obter_usuario_atual),
    sessao: Session = Depends(obter_sessao),
):
    """
    Cadastra a prescrição e já gera a agenda de doses dos próximos dias
    (caso de uso "Cadastrar prescrição" «include» "Gerar agenda de doses").
    """
    idoso = obter_idoso_permitido(sessao, usuario, id_idoso)
    exigir_pode_prescrever(usuario)

    # O medicamento tem que ser deste idoso (AJUSTE 1: cada um tem o seu estoque).
    medicamento = sessao.get(Medicamento, dados.id_medicamento)
    if medicamento is None or medicamento.id_idoso != idoso.id_usuario:
        raise HTTPException(
            status_code=422,
            detail="Medicamento não encontrado entre os medicamentos deste idoso.",
        )

    prescricao = Prescricao(
        id_idoso=idoso.id_usuario,
        # Se quem cadastra é um profissional, ele fica registrado como o prescritor.
        id_profissional=usuario.id_usuario if usuario.profissional else None,
        id_criado_por=usuario.id_usuario,
        **dados.model_dump(),
    )
    sessao.add(prescricao)
    # flush() manda o INSERT para o banco SEM confirmar ainda, só para
    # recebermos o id_prescricao, que as doses precisam.
    sessao.flush()

    quantidade = gerar_doses(sessao, prescricao, tempo.agora())
    sessao.commit()  # prescrição + doses confirmadas juntas (tudo ou nada)

    # Monta a resposta: os campos da prescrição + quantas doses foram geradas.
    resposta = PrescricaoResposta.model_validate(prescricao).model_dump()
    return PrescricaoCriada(**resposta, doses_geradas=quantidade)


@router.get("/idosos/{id_idoso}/prescricoes", response_model=list[PrescricaoResposta])
def listar_prescricoes(
    id_idoso: int,
    somente_ativas: bool = Query(True, description="Esconder as que já terminaram."),
    usuario: Usuario = Depends(obter_usuario_atual),
    sessao: Session = Depends(obter_sessao),
):
    """Lista as prescrições do idoso, das mais recentes para as mais antigas."""
    idoso = obter_idoso_permitido(sessao, usuario, id_idoso)

    prescricoes = sessao.scalars(
        select(Prescricao)
        .where(Prescricao.id_idoso == idoso.id_usuario)
        .order_by(Prescricao.data_inicio.desc(), Prescricao.id_prescricao.desc())
    ).all()

    if somente_ativas:
        hoje = tempo.hoje()
        prescricoes = [p for p in prescricoes if p.ativa_em(hoje)]
    return prescricoes


@router.get("/idosos/{id_idoso}/doses", response_model=list[DoseResposta])
def agenda_do_dia(
    id_idoso: int,
    dia: Optional[date] = Query(None, description="Padrão: hoje."),
    usuario: Usuario = Depends(obter_usuario_atual),
    sessao: Session = Depends(obter_sessao),
):
    """
    A agenda de doses de um dia, em ordem de horário (RF07, consulta).
    É o que alimenta "Doses de hoje" no painel do cuidador e a tela do idoso.
    """
    idoso = obter_idoso_permitido(sessao, usuario, id_idoso)
    dia = dia or tempo.hoje()

    inicio_do_dia = datetime.combine(dia, time.min)
    inicio_do_dia_seguinte = inicio_do_dia + timedelta(days=1)

    return sessao.scalars(
        select(Dose)
        .join(Dose.prescricao)
        .where(
            Prescricao.id_idoso == idoso.id_usuario,
            Dose.horario_previsto >= inicio_do_dia,
            Dose.horario_previsto < inicio_do_dia_seguinte,
        )
        .order_by(Dose.horario_previsto)
    ).all()
