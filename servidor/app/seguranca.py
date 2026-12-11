"""
Segurança: hash de senhas e tokens de login (RNF04).

HASH DE SENHA
    Nunca guardamos a senha em si. Guardamos um "hash": uma espécie de
    impressão digital da senha, que não dá para desfazer. No login,
    calculamos o hash do que a pessoa digitou e comparamos.
    Se alguém roubar o banco, não consegue ver as senhas.

TOKEN (JWT)
    Depois do login, o servidor entrega um token: um texto assinado com
    a chave secreta do .env, dizendo "este é o usuário 5, válido até tal dia".
    O app manda esse token em todo pedido, e o servidor confere a assinatura.
    Ninguém consegue falsificar um token sem conhecer a chave secreta.
"""

from datetime import datetime, timedelta, timezone

import jwt
from fastapi import Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer
from pwdlib import PasswordHash
from sqlalchemy.orm import Session

from app.banco import obter_sessao
from app.config import config
from app.modelos import Usuario

ALGORITMO = "HS256"

# Usa o algoritmo recomendado (Argon2).
_hasher = PasswordHash.recommended()

# Diz ao FastAPI que o token vem no cabeçalho "Authorization: Bearer <token>"
# e que ele é obtido em /auth/login. Isso também cria o botão
# "Authorize" na página /docs.
_esquema_oauth2 = OAuth2PasswordBearer(tokenUrl="/auth/login")


# ---------------------------------------------------------------------
# Senhas
# ---------------------------------------------------------------------
def gerar_hash_senha(senha: str) -> str:
    return _hasher.hash(senha)


def verificar_senha(senha: str, senha_hash: str) -> bool:
    return _hasher.verify(senha, senha_hash)


# ---------------------------------------------------------------------
# Tokens
# ---------------------------------------------------------------------
def criar_token(id_usuario: int) -> str:
    expira_em = datetime.now(timezone.utc) + timedelta(
        minutes=config.jwt_expira_minutos
    )
    conteudo = {
        "sub": str(id_usuario),  # "sub" (subject) = de quem é o token
        "exp": expira_em,  # "exp" (expiration) = quando o token vence
    }
    return jwt.encode(conteudo, config.jwt_segredo, algorithm=ALGORITMO)


def obter_usuario_atual(
    token: str = Depends(_esquema_oauth2),
    sessao: Session = Depends(obter_sessao),
) -> Usuario:
    """
    Descobre quem está fazendo o pedido a partir do token.

    Qualquer rota que tiver "usuario: Usuario = Depends(obter_usuario_atual)"
    passa a exigir login. Se o token for inválido, a rota nem roda.
    """
    erro_credenciais = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Login inválido ou expirado. Entre novamente.",
        headers={"WWW-Authenticate": "Bearer"},
    )

    try:
        conteudo = jwt.decode(token, config.jwt_segredo, algorithms=[ALGORITMO])
        id_usuario = int(conteudo["sub"])
    except (jwt.InvalidTokenError, KeyError, ValueError):
        raise erro_credenciais

    usuario = sessao.get(Usuario, id_usuario)
    if usuario is None:
        raise erro_credenciais
    return usuario
