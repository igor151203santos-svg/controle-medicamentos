"""
Rotas de usuários: cadastro dos 3 tipos (RF01) e "quem sou eu".
"""

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.banco import obter_sessao
from app.esquemas import (
    CuidadorCriar,
    IdosoCriar,
    ProfissionalCriar,
    UsuarioCriar,
    UsuarioResposta,
)
from app.modelos import Cuidador, Idoso, ProfissionalSaude, Usuario
from app.seguranca import gerar_hash_senha, obter_usuario_atual

router = APIRouter(prefix="/usuarios", tags=["Usuários"])


def novo_usuario(sessao: Session, dados: UsuarioCriar) -> Usuario:
    """
    Parte comum dos 3 cadastros: confere o e-mail e cria o Usuario.
    Também é usada em rotas/idosos.py, quando o cuidador cadastra um idoso.
    """
    email = dados.email.strip().lower()

    ja_existe = sessao.scalars(select(Usuario).where(Usuario.email == email)).first()
    if ja_existe:
        # 409 = "Conflict": o recurso já existe.
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Já existe uma conta com este e-mail.",
        )

    return Usuario(
        nome=dados.nome.strip(),
        email=email,
        senha_hash=gerar_hash_senha(dados.senha),  # guarda o hash, nunca a senha
    )


# status_code=201 = "Created": algo novo foi criado.
@router.post("/idosos", response_model=UsuarioResposta, status_code=201)
def cadastrar_idoso(dados: IdosoCriar, sessao: Session = Depends(obter_sessao)):
    """Cria a conta de um idoso."""
    usuario = novo_usuario(sessao, dados)
    # Ligamos os dados de idoso ao usuário. Ao salvar, o SQLAlchemy grava
    # primeiro na tabela usuario, pega o id gerado e usa na tabela idoso.
    usuario.idoso = Idoso(
        data_nascimento=dados.data_nascimento,
        condicoes_saude=dados.condicoes_saude,
    )
    sessao.add(usuario)
    sessao.commit()  # confirma no banco
    return usuario


@router.post("/cuidadores", response_model=UsuarioResposta, status_code=201)
def cadastrar_cuidador(dados: CuidadorCriar, sessao: Session = Depends(obter_sessao)):
    """Cria a conta de um cuidador."""
    usuario = novo_usuario(sessao, dados)
    usuario.cuidador = Cuidador(parentesco=dados.parentesco, telefone=dados.telefone)
    sessao.add(usuario)
    sessao.commit()
    return usuario


@router.post("/profissionais", response_model=UsuarioResposta, status_code=201)
def cadastrar_profissional(
    dados: ProfissionalCriar, sessao: Session = Depends(obter_sessao)
):
    """Cria a conta de um profissional de saúde."""
    registro = dados.registro_profissional.strip().upper()

    ja_existe = sessao.scalars(
        select(ProfissionalSaude).where(
            ProfissionalSaude.registro_profissional == registro
        )
    ).first()
    if ja_existe:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Já existe um profissional com este registro.",
        )

    usuario = novo_usuario(sessao, dados)
    usuario.profissional = ProfissionalSaude(
        registro_profissional=registro, especialidade=dados.especialidade
    )
    sessao.add(usuario)
    sessao.commit()
    return usuario


@router.get("/eu", response_model=UsuarioResposta)
def quem_sou_eu(usuario: Usuario = Depends(obter_usuario_atual)):
    """Mostra os dados de quem está logado. Exige login (token)."""
    return usuario
