"""
Rotas de idosos e dos vínculos com cuidadores (RF02) e profissionais.
"""

from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.banco import obter_sessao
from app.esquemas import IdosoCriar, IdosoDetalhe, IdosoResposta, VincularPorEmail
from app.modelos import Cuidador, Idoso, ProfissionalSaude, Usuario
from app.permissoes import (
    exigir_cuidador,
    obter_idoso_gerenciavel,
    obter_idoso_permitido,
)
from app.rotas.usuarios import novo_usuario
from app.seguranca import obter_usuario_atual

router = APIRouter(prefix="/idosos", tags=["Idosos e vínculos"])


@router.get("", response_model=list[IdosoResposta])
def listar_meus_idosos(usuario: Usuario = Depends(obter_usuario_atual)):
    """
    Lista os idosos que você pode acessar:
    - idoso: só você mesmo;
    - cuidador: os idosos que você acompanha;
    - profissional: os idosos que autorizaram você.
    """
    if usuario.idoso is not None:
        return [usuario.idoso]
    if usuario.cuidador is not None:
        return usuario.cuidador.idosos
    if usuario.profissional is not None:
        return usuario.profissional.idosos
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
    """Mostra os dados do idoso e quem o acompanha."""
    return obter_idoso_permitido(sessao, usuario, id_idoso)


# ---------------------------------------------------------------------
# Vínculo com cuidadores (RF02)
# ---------------------------------------------------------------------
@router.post("/{id_idoso}/cuidadores", response_model=IdosoDetalhe)
def vincular_cuidador(
    id_idoso: int,
    dados: VincularPorEmail,
    usuario: Usuario = Depends(obter_usuario_atual),
    sessao: Session = Depends(obter_sessao),
):
    """
    Adiciona um cuidador a este idoso, pelo e-mail da conta dele (RF02).
    Pode ser feito pelo próprio idoso ou por um cuidador que já o acompanha.
    """
    idoso = obter_idoso_gerenciavel(sessao, usuario, id_idoso)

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
    idoso = obter_idoso_gerenciavel(sessao, usuario, id_idoso)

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


# ---------------------------------------------------------------------
# Vínculo com profissionais de saúde (AJUSTE 7)
# ---------------------------------------------------------------------
@router.post("/{id_idoso}/profissionais", response_model=IdosoDetalhe)
def autorizar_profissional(
    id_idoso: int,
    dados: VincularPorEmail,
    usuario: Usuario = Depends(obter_usuario_atual),
    sessao: Session = Depends(obter_sessao),
):
    """
    Autoriza um profissional de saúde a acompanhar este idoso
    (ver os dados e cadastrar prescrições). Feito pelo idoso ou cuidador.
    """
    idoso = obter_idoso_gerenciavel(sessao, usuario, id_idoso)

    email = dados.email.strip().lower()
    profissional = sessao.scalars(
        select(ProfissionalSaude)
        .join(ProfissionalSaude.usuario)
        .where(Usuario.email == email)
    ).first()
    if profissional is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Não existe conta de profissional de saúde com este e-mail.",
        )
    if profissional in idoso.profissionais:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Este profissional já acompanha este idoso.",
        )

    idoso.profissionais.append(profissional)
    sessao.commit()
    return idoso


@router.delete("/{id_idoso}/profissionais/{id_profissional}", status_code=204)
def remover_profissional(
    id_idoso: int,
    id_profissional: int,
    usuario: Usuario = Depends(obter_usuario_atual),
    sessao: Session = Depends(obter_sessao),
):
    """
    Retira a autorização do profissional. As prescrições que ele já fez
    continuam valendo (fazem parte do tratamento).
    """
    idoso = obter_idoso_gerenciavel(sessao, usuario, id_idoso)

    profissional = next(
        (p for p in idoso.profissionais if p.id_usuario == id_profissional), None
    )
    if profissional is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Este profissional não acompanha este idoso.",
        )

    idoso.profissionais.remove(profissional)
    sessao.commit()
    return Response(status_code=204)
