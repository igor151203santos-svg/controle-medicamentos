"""
Rotas dos alertas do usuário logado (painel do cuidador, lembretes do idoso).
"""

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import select, update
from sqlalchemy.orm import Session

from app.banco import obter_sessao
from app.esquemas import AlertaResposta
from app.modelos import Alerta, Usuario
from app.seguranca import obter_usuario_atual

router = APIRouter(prefix="/alertas", tags=["Alertas"])


@router.get("", response_model=list[AlertaResposta])
def meus_alertas(
    somente_nao_lidos: bool = Query(False),
    usuario: Usuario = Depends(obter_usuario_atual),
    sessao: Session = Depends(obter_sessao),
):
    """Os alertas que chegaram para você, dos mais novos para os mais antigos."""
    consulta = select(Alerta).where(Alerta.id_usuario_destino == usuario.id_usuario)
    if somente_nao_lidos:
        consulta = consulta.where(Alerta.lido.is_(False))
    return sessao.scalars(
        consulta.order_by(Alerta.data_envio.desc(), Alerta.id_alerta.desc()).limit(100)
    ).all()


@router.post("/{id_alerta}/lido", response_model=AlertaResposta)
def marcar_como_lido(
    id_alerta: int,
    usuario: Usuario = Depends(obter_usuario_atual),
    sessao: Session = Depends(obter_sessao),
):
    alerta = sessao.get(Alerta, id_alerta)
    # Alerta de outra pessoa = "não encontrado" (mesma ideia do 404 dos idosos).
    if alerta is None or alerta.id_usuario_destino != usuario.id_usuario:
        raise HTTPException(status_code=404, detail="Alerta não encontrado.")
    alerta.lido = True
    sessao.commit()
    return alerta


@router.post("/lidos", status_code=204)
def marcar_todos_como_lidos(
    usuario: Usuario = Depends(obter_usuario_atual),
    sessao: Session = Depends(obter_sessao),
):
    """Botão "Marcar todos como lidos"."""
    sessao.execute(
        update(Alerta)
        .where(Alerta.id_usuario_destino == usuario.id_usuario, Alerta.lido.is_(False))
        .values(lido=True)
    )
    sessao.commit()
