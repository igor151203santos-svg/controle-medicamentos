"""
Rotas de idosos e do vínculo com cuidadores (RF02).
"""

from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.banco import obter_sessao
from app.esquemas import IdosoCriar, IdosoDetalhe, IdosoResposta, VincularCuidador
from app.modelos import Cuidador, Idoso, Usuario
from app.permissoes import exigir_cuidador, obter_idoso_permitido
from app.rotas.usuarios import novo_usuario
from app.seguranca import obter_usuario_atual

router = APIRouter(prefix="/idosos", tags=["Idosos e cuidadores"])


@router.get("", response_model=list[IdosoResposta])
def listar_meus_idosos(usuario: Usuario = Depends(obter_usuario_atual)):
    """
    Lista os idosos que você pode acessar:
    - idoso: só você mesmo;
    - cuidador: os idosos que você acompanha;
    - profissional: por enquanto nenhum (virá das prescrições).
    """
    if usuario.idoso is not None:
        return [usuario.idoso]
    if usuario.cuidador is not None:
        return usuario.cuidador.idosos
    return []


@router.post("", response_model=IdosoResposta, status_code=201)
def cuidador_cadastra_idoso(
    dados: IdosoCriar,
    usuario: Usuario = Depends(obter_usuario_atual),
    sessao: Session = Depends(obter_sessao),
):
    """
    O cuidador cria a conta de um idoso, e o vínculo entre os dois já
    é feito automaticamente (caso de uso "Cadastrar idoso" da modelagem).
    """
    cuidador = exigir_cuidador(usuario)

    novo = novo_usuario(sessao, dados)
    novo.idoso = Idoso(
        data_nascimento=dados.data_nascimento,
        condicoes_saude=dados.condicoes_saude,
    )
    # Adicionar na lista é o que grava uma linha em cuidador_idoso.
    novo.idoso.cuidadores.append(cuidador)

    sessao.add(novo)
    sessao.commit()
    return novo.idoso


@router.get("/{id_idoso}", response_model=IdosoDetalhe)
def ver_idoso(
    id_idoso: int,
    usuario: Usuario = Depends(obter_usuario_atual),
    sessao: Session = Depends(obter_sessao),
):
    """Mostra os dados do idoso e quem cuida dele."""
    return obter_idoso_permitido(sessao, usuario, id_idoso)


@router.post("/{id_idoso}/cuidadores", response_model=IdosoDetalhe)
def vincular_cuidador(
    id_idoso: int,
    dados: VincularCuidador,
    usuario: Usuario = Depends(obter_usuario_atual),
    sessao: Session = Depends(obter_sessao),
):
    """
    Adiciona um cuidador a este idoso, pelo e-mail da conta dele (RF02).

    Pode ser feito pelo próprio idoso ou por um cuidador que já o acompanha
    (ex.: a filha adiciona o irmão como segundo cuidador).
    """
    idoso = obter_idoso_permitido(sessao, usuario, id_idoso)

    email = dados.email.strip().lower()
    cuidador = sessao.scalars(
        select(Cuidador).join(Cuidador.usuario).where(Usuario.email == email)
    ).first()
    if cuidador is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Não existe conta de cuidador com este e-mail.",
        )

    if cuidador in idoso.cuidadores:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Este cuidador já acompanha este idoso.",
        )

    idoso.cuidadores.append(cuidador)
    sessao.commit()
    return idoso


@router.delete("/{id_idoso}/cuidadores/{id_cuidador}", status_code=204)
def desvincular_cuidador(
    id_idoso: int,
    id_cuidador: int,
    usuario: Usuario = Depends(obter_usuario_atual),
    sessao: Session = Depends(obter_sessao),
):
    """
    Remove o vínculo entre o cuidador e o idoso.
    Só apaga a ligação: as duas contas continuam existindo.
    """
    idoso = obter_idoso_permitido(sessao, usuario, id_idoso)

    cuidador = next((c for c in idoso.cuidadores if c.id_usuario == id_cuidador), None)
    if cuidador is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Este cuidador não acompanha este idoso.",
        )

    idoso.cuidadores.remove(cuidador)
    sessao.commit()
    # 204 = "No Content": deu certo e não há nada para devolver.
    return Response(status_code=204)
