"""
Modelos: as tabelas do banco representadas como classes Python.

Compare com o diagrama de classes da sua modelagem (seção 4.2):
Usuario é a classe "mãe", e Idoso, Cuidador e ProfissionalSaude
são os tipos de usuário. No banco, cada tipo tem sua própria tabela,
ligada à tabela usuario pelo mesmo id.

Por enquanto só mapeamos as tabelas de usuários. As outras
(medicamento, prescricao, dose, alerta) entram nos próximos passos.
"""

from datetime import date, datetime
from typing import Optional

from sqlalchemy import ForeignKey, Identity, String, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.banco import Base


class Usuario(Base):
    __tablename__ = "usuario"

    # Mapped[int] = "esta coluna guarda um número inteiro".
    # Identity(always=True) = o banco gera o id sozinho (1, 2, 3...).
    id_usuario: Mapped[int] = mapped_column(Identity(always=True), primary_key=True)
    nome: Mapped[str] = mapped_column(String(120))
    email: Mapped[str] = mapped_column(String(150), unique=True)
    senha_hash: Mapped[str] = mapped_column(String(255))
    data_cadastro: Mapped[datetime] = mapped_column(server_default=func.now())

    # relationship = "atalho" para os dados da tabela do tipo de usuário.
    # Optional porque cada usuário tem só UM tipo; os outros ficam vazios (None).
    idoso: Mapped[Optional["Idoso"]] = relationship(back_populates="usuario")
    cuidador: Mapped[Optional["Cuidador"]] = relationship(back_populates="usuario")
    profissional: Mapped[Optional["ProfissionalSaude"]] = relationship(
        back_populates="usuario"
    )

    @property
    def tipo(self) -> str:
        """Descobre o tipo do usuário olhando qual tabela tem os dados dele."""
        if self.idoso is not None:
            return "idoso"
        if self.cuidador is not None:
            return "cuidador"
        if self.profissional is not None:
            return "profissional"
        return "desconhecido"


class Idoso(Base):
    __tablename__ = "idoso"

    # O id do idoso é o mesmo id da tabela usuario (chave primária E estrangeira).
    id_usuario: Mapped[int] = mapped_column(
        ForeignKey("usuario.id_usuario"), primary_key=True
    )
    data_nascimento: Mapped[date]
    condicoes_saude: Mapped[Optional[str]] = mapped_column(String(500))

    usuario: Mapped[Usuario] = relationship(back_populates="idoso")


class Cuidador(Base):
    __tablename__ = "cuidador"

    id_usuario: Mapped[int] = mapped_column(
        ForeignKey("usuario.id_usuario"), primary_key=True
    )
    parentesco: Mapped[Optional[str]] = mapped_column(String(50))
    telefone: Mapped[Optional[str]] = mapped_column(String(20))

    usuario: Mapped[Usuario] = relationship(back_populates="cuidador")


class ProfissionalSaude(Base):
    __tablename__ = "profissional_saude"

    id_usuario: Mapped[int] = mapped_column(
        ForeignKey("usuario.id_usuario"), primary_key=True
    )
    registro_profissional: Mapped[str] = mapped_column(String(30), unique=True)
    especialidade: Mapped[Optional[str]] = mapped_column(String(80))

    usuario: Mapped[Usuario] = relationship(back_populates="profissional")
