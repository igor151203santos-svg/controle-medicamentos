"""
Esquemas: o "formato" dos dados que entram e saem da API.

Diferença para os modelos (modelos.py):
- Modelo  = como o dado fica guardado no BANCO (tem senha_hash, por exemplo).
- Esquema = como o dado viaja entre o APP e o SERVIDOR.

Repare que o esquema de entrada recebe "senha", e o de resposta nunca
devolve a senha nem o hash. Isso é proposital: o que sai da API é público.

O Pydantic confere os dados sozinho. Se o app mandar um e-mail inválido
ou uma senha curta, o FastAPI responde com erro 422 sem nem chamar a rota.
"""

from datetime import date
from typing import Optional

from pydantic import BaseModel, ConfigDict, EmailStr, Field


# ---------------------------------------------------------------------
# Entrada: cadastro
# ---------------------------------------------------------------------
class UsuarioCriar(BaseModel):
    """Campos comuns a todo cadastro (a tabela usuario)."""

    nome: str = Field(min_length=2, max_length=120, examples=["Maria Silva"])
    email: EmailStr = Field(examples=["maria@email.com"])
    senha: str = Field(min_length=8, max_length=72, examples=["senhaForte123"])


class IdosoCriar(UsuarioCriar):
    # "class IdosoCriar(UsuarioCriar)" = herança: ganha nome, email e senha.
    data_nascimento: date = Field(examples=["1950-03-15"])
    condicoes_saude: Optional[str] = Field(
        default=None, max_length=500, examples=["Hipertensão, diabetes tipo 2"]
    )


class CuidadorCriar(UsuarioCriar):
    parentesco: Optional[str] = Field(default=None, max_length=50, examples=["Filha"])
    telefone: Optional[str] = Field(
        default=None, max_length=20, examples=["(11) 91234-5678"]
    )


class ProfissionalCriar(UsuarioCriar):
    registro_profissional: str = Field(
        min_length=3, max_length=30, examples=["CRM-SP 123456"]
    )
    especialidade: Optional[str] = Field(
        default=None, max_length=80, examples=["Geriatria"]
    )


# ---------------------------------------------------------------------
# Saída
# ---------------------------------------------------------------------
class UsuarioResposta(BaseModel):
    """O que a API devolve sobre um usuário (sem senha!)."""

    # from_attributes=True deixa o Pydantic ler direto de um objeto Usuario.
    model_config = ConfigDict(from_attributes=True)

    id_usuario: int
    nome: str
    email: str
    tipo: str


class Token(BaseModel):
    """Resposta do login: o "crachá digital"."""

    access_token: str
    token_type: str = "bearer"
