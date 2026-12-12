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

from datetime import date, datetime, time
from typing import Optional

from pydantic import BaseModel, ConfigDict, EmailStr, Field, model_validator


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


# ---------------------------------------------------------------------
# Idosos e vínculo com cuidadores (RF02)
# ---------------------------------------------------------------------
class CuidadorResumo(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id_usuario: int
    nome: str
    email: str
    parentesco: Optional[str]
    telefone: Optional[str]


class IdosoResposta(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id_usuario: int
    nome: str
    email: str
    data_nascimento: date
    condicoes_saude: Optional[str]


class ProfissionalResumo(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id_usuario: int
    nome: str
    email: str
    registro_profissional: str
    especialidade: Optional[str]


class IdosoDetalhe(IdosoResposta):
    """Idoso com a lista de quem o acompanha."""

    cuidadores: list[CuidadorResumo]
    profissionais: list[ProfissionalResumo]


class VincularPorEmail(BaseModel):
    email: EmailStr = Field(
        description="E-mail da conta (a pessoa precisa já ter se cadastrado).",
        examples=["filha@email.com"],
    )


# ---------------------------------------------------------------------
# Medicamentos (RF03)
# ---------------------------------------------------------------------
class MedicamentoCriar(BaseModel):
    nome: str = Field(min_length=2, max_length=120, examples=["Losartana"])
    principio_ativo: Optional[str] = Field(
        default=None, max_length=120, examples=["Losartana potássica"]
    )
    concentracao: Optional[str] = Field(default=None, max_length=50, examples=["50 mg"])
    # ge=0 = "greater or equal" (maior ou igual) a zero: nada de estoque negativo.
    estoque_atual: int = Field(default=0, ge=0, examples=[30])
    estoque_minimo: int = Field(default=0, ge=0, examples=[5])


class MedicamentoAtualizar(BaseModel):
    """Tudo opcional: só muda o que for enviado (ex.: só o estoque)."""

    nome: Optional[str] = Field(default=None, min_length=2, max_length=120)
    principio_ativo: Optional[str] = Field(default=None, max_length=120)
    concentracao: Optional[str] = Field(default=None, max_length=50)
    estoque_atual: Optional[int] = Field(default=None, ge=0, examples=[60])
    estoque_minimo: Optional[int] = Field(default=None, ge=0)


class MedicamentoResposta(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id_medicamento: int
    id_idoso: int
    nome: str
    principio_ativo: Optional[str]
    concentracao: Optional[str]
    estoque_atual: int
    estoque_minimo: int
    estoque_baixo: bool


# ---------------------------------------------------------------------
# Prescrições (RF04) e doses (RF05)
# ---------------------------------------------------------------------
class PrescricaoCriar(BaseModel):
    id_medicamento: int = Field(description="Um medicamento já cadastrado para este idoso.")
    dosagem: str = Field(
        min_length=1, max_length=50, examples=["1 comprimido, com água"],
        description="Texto mostrado na tela do idoso.",
    )
    quantidade_por_dose: int = Field(
        default=1, ge=1, le=20, description="Quanto sai do estoque a cada dose."
    )
    # ge=1, le=168: de 1 em 1 hora até 1 vez por semana.
    frequencia_horas: int = Field(ge=1, le=168, examples=[12])
    tolerancia_minutos: int = Field(
        default=60, ge=5, le=720,
        description="Tempo para confirmar antes de a dose virar PERDIDA.",
    )
    data_inicio: date = Field(examples=["2026-12-11"])
    horario_inicio: time = Field(default=time(8, 0), examples=["08:00"])
    data_fim: Optional[date] = Field(
        default=None, examples=["2027-02-23"],
        description="Deixe vazio para uso contínuo.",
    )

    # Validação que envolve DOIS campos juntos: roda depois dos campos.
    @model_validator(mode="after")
    def conferir_periodo(self):
        if self.data_fim is not None and self.data_fim < self.data_inicio:
            raise ValueError("A data de término não pode ser antes da data de início.")
        return self


class MedicamentoResumo(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id_medicamento: int
    nome: str
    concentracao: Optional[str]


class PrescricaoResposta(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id_prescricao: int
    id_idoso: int
    id_profissional: Optional[int]
    id_criado_por: int
    medicamento: MedicamentoResumo
    dosagem: str
    quantidade_por_dose: int
    frequencia_horas: int
    tolerancia_minutos: int
    data_inicio: date
    horario_inicio: time
    data_fim: Optional[date]


class PrescricaoCriada(PrescricaoResposta):
    doses_geradas: int


class DoseResposta(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id_dose: int
    id_prescricao: int
    medicamento: str
    dosagem: str
    horario_previsto: datetime
    horario_tomada: Optional[datetime]
    adiada_ate: Optional[datetime]
    status: str


class DoseConfirmada(DoseResposta):
    """Resposta do "Já tomei": a dose e como ficou o estoque."""

    estoque_atual: int
    estoque_baixo: bool


# ---------------------------------------------------------------------
# Alertas
# ---------------------------------------------------------------------
class AlertaResposta(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id_alerta: int
    id_dose: int
    id_idoso: int
    nome_idoso: str
    tipo: str
    mensagem: str
    data_envio: datetime
    lido: bool


# ---------------------------------------------------------------------
# Relatório de adesão (RF10)
# ---------------------------------------------------------------------
class ContagemAdesao(BaseModel):
    tomadas: int
    perdidas: int
    aguardando: int  # pendentes ainda dentro do prazo
    adesao_percentual: Optional[float]  # vazio se nenhuma dose foi concluída


class AdesaoPorMedicamento(ContagemAdesao):
    medicamento: str


class AdesaoPorDia(ContagemAdesao):
    dia: date


class DosePerdidaResumo(BaseModel):
    horario_previsto: datetime
    medicamento: str


class RelatorioAdesao(ContagemAdesao):
    id_idoso: int
    nome_idoso: str
    inicio: date
    fim: date
    atraso_medio_minutos: Optional[int]
    por_medicamento: list[AdesaoPorMedicamento]
    por_dia: list[AdesaoPorDia]
    doses_perdidas: list[DosePerdidaResumo]
