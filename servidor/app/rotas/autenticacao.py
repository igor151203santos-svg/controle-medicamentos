"""
Rotas de autenticação: o login.
"""

from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import OAuth2PasswordRequestForm
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.banco import obter_sessao
from app.esquemas import Token
from app.modelos import Usuario
from app.seguranca import criar_token, verificar_senha

# Um "router" agrupa rotas. O prefix é colocado na frente de todas elas.
router = APIRouter(prefix="/auth", tags=["Autenticação"])


@router.post("/login", response_model=Token)
def login(
    formulario: OAuth2PasswordRequestForm = Depends(),
    sessao: Session = Depends(obter_sessao),
):
    """
    Entra no sistema com e-mail e senha e recebe um token.

    Atenção: no formulário, o campo do e-mail se chama "username".
    É o nome que o padrão OAuth2 exige.
    """
    email = formulario.username.strip().lower()
    usuario = sessao.scalars(select(Usuario).where(Usuario.email == email)).first()

    # A mensagem é a mesma para "e-mail não existe" e "senha errada".
    # Assim, quem estiver tentando invadir não descobre quais e-mails existem.
    if usuario is None or not verificar_senha(formulario.password, usuario.senha_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="E-mail ou senha incorretos.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    return Token(access_token=criar_token(usuario.id_usuario))
