"""
Rotas de medicamentos e estoque (RF03).

Os endereços seguem a ideia de "pastas":
    /idosos/5/medicamentos   -> os medicamentos do idoso 5
    /medicamentos/12         -> o medicamento 12 especificamente
"""

from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.banco import obter_sessao
from app.esquemas import MedicamentoAtualizar, MedicamentoCriar, MedicamentoResposta
from app.modelos import Medicamento, Usuario
from app.permissoes import obter_idoso_permitido
from app.seguranca import obter_usuario_atual

router = APIRouter(tags=["Medicamentos"])


def _obter_medicamento_permitido(
    sessao: Session, usuario: Usuario, id_medicamento: int
) -> Medicamento:
    """Busca o medicamento e confere se você pode acessar o idoso dono dele."""
    medicamento = sessao.get(Medicamento, id_medicamento)
    if medicamento is None:
        raise HTTPException(status_code=404, detail="Medicamento não encontrado.")
    # Reaproveita a regra de permissão do idoso. Se não puder, dá 404 também.
    try:
        obter_idoso_permitido(sessao, usuario, medicamento.id_idoso)
    except HTTPException:
        raise HTTPException(status_code=404, detail="Medicamento não encontrado.")
    return medicamento


@router.get(
    "/idosos/{id_idoso}/medicamentos", response_model=list[MedicamentoResposta]
)
def listar_medicamentos(
    id_idoso: int,
    usuario: Usuario = Depends(obter_usuario_atual),
    sessao: Session = Depends(obter_sessao),
):
    """Lista os medicamentos do idoso, em ordem alfabética."""
    idoso = obter_idoso_permitido(sessao, usuario, id_idoso)
    return idoso.medicamentos


@router.post(
    "/idosos/{id_idoso}/medicamentos",
    response_model=MedicamentoResposta,
    status_code=201,
)
def cadastrar_medicamento(
    id_idoso: int,
    dados: MedicamentoCriar,
    usuario: Usuario = Depends(obter_usuario_atual),
    sessao: Session = Depends(obter_sessao),
):
    """Cadastra um medicamento na "farmacinha" do idoso."""
    idoso = obter_idoso_permitido(sessao, usuario, id_idoso)

    # **dados.model_dump() "desempacota" o dicionário:
    # vira Medicamento(nome=..., principio_ativo=..., ...)
    medicamento = Medicamento(id_idoso=idoso.id_usuario, **dados.model_dump())
    sessao.add(medicamento)
    sessao.commit()
    return medicamento


@router.patch("/medicamentos/{id_medicamento}", response_model=MedicamentoResposta)
def atualizar_medicamento(
    id_medicamento: int,
    dados: MedicamentoAtualizar,
    usuario: Usuario = Depends(obter_usuario_atual),
    sessao: Session = Depends(obter_sessao),
):
    """
    Altera um medicamento. Só muda os campos enviados.
    Exemplo de uso: comprou uma caixa nova, envie só {"estoque_atual": 60}.
    """
    medicamento = _obter_medicamento_permitido(sessao, usuario, id_medicamento)

    # exclude_unset=True = só os campos que vieram no pedido.
    for campo, valor in dados.model_dump(exclude_unset=True).items():
        if valor is None and campo in ("nome", "estoque_atual", "estoque_minimo"):
            raise HTTPException(
                status_code=422, detail=f"O campo '{campo}' não pode ficar vazio."
            )
        setattr(medicamento, campo, valor)  # = medicamento.<campo> = valor

    sessao.commit()
    return medicamento


@router.delete("/medicamentos/{id_medicamento}", status_code=204)
def remover_medicamento(
    id_medicamento: int,
    usuario: Usuario = Depends(obter_usuario_atual),
    sessao: Session = Depends(obter_sessao),
):
    """Remove um medicamento que não está em nenhuma prescrição."""
    medicamento = _obter_medicamento_permitido(sessao, usuario, id_medicamento)

    try:
        sessao.delete(medicamento)
        sessao.commit()
    except IntegrityError:
        # O banco recusou porque alguma prescrição usa este medicamento.
        # Apagar o remédio apagaria o histórico do tratamento, então não deixamos.
        sessao.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Este medicamento faz parte de uma prescrição e não pode ser removido.",
        )
    return Response(status_code=204)
