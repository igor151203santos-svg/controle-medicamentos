"""
Modelos: as tabelas do banco representadas como classes Python.

Compare com o diagrama de classes da sua modelagem (seção 4.2):
Usuario é a classe "mãe", e Idoso, Cuidador e ProfissionalSaude
são os tipos de usuário. No banco, cada tipo tem sua própria tabela,
ligada à tabela usuario pelo mesmo id.

Já mapeamos: usuários, vínculo cuidador-idoso e medicamento.
Ainda faltam prescricao, dose e alerta (próximos passos).
"""

from datetime import date, datetime
from typing import Optional

from sqlalchemy import Column, ForeignKey, Identity, String, Table, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.banco import Base

# ---------------------------------------------------------------------
# Tabela de ligação cuidador <-> idoso (muitos-para-muitos, RF02)
#
# Ela não vira uma classe porque só tem as duas chaves e nenhum dado
# próprio. O SQLAlchemy usa essa tabela "por baixo dos panos" para
# preencher idoso.cuidadores e cuidador.idosos.
# ---------------------------------------------------------------------
cuidador_idoso = Table(
    "cuidador_idoso",
    Base.metadata,
    Column("id_cuidador", ForeignKey("cuidador.id_usuario"), primary_key=True),
    Column("id_idoso", ForeignKey("idoso.id_usuario"), primary_key=True),
)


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

    # "secondary" diz qual tabela de ligação usar para o muitos-para-muitos.
    cuidadores: Mapped[list["Cuidador"]] = relationship(
        secondary=cuidador_idoso, back_populates="idosos"
    )
    medicamentos: Mapped[list["Medicamento"]] = relationship(
        back_populates="idoso", order_by="Medicamento.nome"
    )

    # Atalhos: nome e e-mail ficam na tabela usuario, mas é cômodo
    # escrever idoso.nome em vez de idoso.usuario.nome.
    @property
    def nome(self) -> str:
        return self.usuario.nome

    @property
    def email(self) -> str:
        return self.usuario.email


class Cuidador(Base):
    __tablename__ = "cuidador"

    id_usuario: Mapped[int] = mapped_column(
        ForeignKey("usuario.id_usuario"), primary_key=True
    )
    parentesco: Mapped[Optional[str]] = mapped_column(String(50))
    telefone: Mapped[Optional[str]] = mapped_column(String(20))

    usuario: Mapped[Usuario] = relationship(back_populates="cuidador")

    idosos: Mapped[list[Idoso]] = relationship(
        secondary=cuidador_idoso, back_populates="cuidadores"
    )

    @property
    def nome(self) -> str:
        return self.usuario.nome

    @property
    def email(self) -> str:
        return self.usuario.email


class ProfissionalSaude(Base):
    __tablename__ = "profissional_saude"

    id_usuario: Mapped[int] = mapped_column(
        ForeignKey("usuario.id_usuario"), primary_key=True
    )
    registro_profissional: Mapped[str] = mapped_column(String(30), unique=True)
    especialidade: Mapped[Optional[str]] = mapped_column(String(80))

    usuario: Mapped[Usuario] = relationship(back_populates="profissional")


class Medicamento(Base):
    """Um medicamento que está na casa de um idoso (AJUSTE 1)."""

    __tablename__ = "medicamento"

    id_medicamento: Mapped[int] = mapped_column(
        Identity(always=True), primary_key=True
    )
    id_idoso: Mapped[int] = mapped_column(ForeignKey("idoso.id_usuario"))
    nome: Mapped[str] = mapped_column(String(120))
    principio_ativo: Mapped[Optional[str]] = mapped_column(String(120))
    concentracao: Mapped[Optional[str]] = mapped_column(String(50))
    estoque_atual: Mapped[int] = mapped_column(default=0)
    estoque_minimo: Mapped[int] = mapped_column(default=0)

    idoso: Mapped[Idoso] = relationship(back_populates="medicamentos")

    @property
    def estoque_baixo(self) -> bool:
        """
        True quando o estoque chegou no mínimo ou abaixo dele (RF09).
        Usamos <= para bater com o protótipo: mínimo 5 e restam 5 = alerta.
        """
        return self.estoque_atual <= self.estoque_minimo
