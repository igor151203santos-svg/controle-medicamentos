"""
Rotas das ações sobre a dose: "Já tomei" (RF07) e "Lembrar em 10 minutos".
"""

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from app import tempo
from app.banco import obter_sessao
from app.ciclo_dose import RegraDaDose, adiar_dose, confirmar_dose
from app.esquemas import DoseConfirmada, DoseResposta
from app.modelos import Dose, Usuario
from app.permissoes import pode_acessar_idoso
from app.seguranca import obter_usuario_atual

router = APIRouter(prefix="/doses", tags=["Doses"])


def obter_dose_para_acao(sessao: Session, usuario: Usuario, id_dose: int) -> Dose:
    """
    Quem confirma ou adia a dose: o próprio idoso ou um cuidador dele.
    O profissional acompanha, mas não marca dose como tomada.
    """
    dose = sessao.get(Dose, id_dose)
    if dose is None or not pode_acessar_idoso(usuario, dose.idoso):
        raise HTTPException(status_code=404, detail="Dose não encontrada.")
    if usuario.profissional is not None:
        raise HTTPException(
            status_code=403,
            detail="Só o idoso ou um cuidador dele pode confirmar ou adiar doses.",
        )
    return dose


@router.post("/{id_dose}/tomar", response_model=DoseConfirmada)
def tomar_dose(
    id_dose: int,
    usuario: Usuario = Depends(obter_usuario_atual),
    sessao: Session = Depends(obter_sessao),
):
    """Botão "Já tomei": marca a dose como TOMADA e desconta do estoque."""
    dose = obter_dose_para_acao(sessao, usuario, id_dose)
    try:
        confirmar_dose(sessao, dose, tempo.agora())
    except RegraDaDose as erro:
        # 409 = "conflito": o pedido não combina com a situação atual da dose.
        raise HTTPException(status_code=409, detail=str(erro))
    sessao.commit()

    medicamento = dose.prescricao.medicamento
    return DoseConfirmada(
        **DoseResposta.model_validate(dose).model_dump(),
        estoque_atual=medicamento.estoque_atual,
        estoque_baixo=medicamento.estoque_baixo,
    )


@router.post("/{id_dose}/adiar", response_model=DoseResposta)
def adiar(
    id_dose: int,
    minutos: int = Query(10, ge=1, le=60, description="Daqui a quantos minutos lembrar."),
    usuario: Usuario = Depends(obter_usuario_atual),
    sessao: Session = Depends(obter_sessao),
):
    """Botão "Lembrar em 10 minutos"."""
    dose = obter_dose_para_acao(sessao, usuario, id_dose)
    try:
        adiar_dose(sessao, dose, tempo.agora(), minutos)
    except RegraDaDose as erro:
        raise HTTPException(status_code=409, detail=str(erro))
    sessao.commit()
    return dose
