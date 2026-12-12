"""
O ciclo de vida de uma dose (RF06 a RF09).

    PENDENTE --("Já tomei")--------------------------> TOMADA
       |                                                 (desconta o estoque)
       |--("Lembrar em 10 min")--> continua PENDENTE
       |
       '--(passou do prazo de tolerância)-------------> PERDIDA
                                                         (avisa os cuidadores)

Este arquivo só tem REGRAS. Ele não sabe nada de HTTP (rotas, códigos
200/404...). Quem chama é que decide o que fazer: as rotas (quando o
usuário aperta um botão) e o agendador (o "relógio" que roda sozinho).

Todas as funções recebem "agora" como parâmetro em vez de olhar o
relógio. Assim os testes conseguem "viajar no tempo": basta passar
outro horário.

Nenhuma função aqui faz commit. Quem chama confirma tudo de uma vez.
"""

from datetime import datetime, timedelta

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.agenda import gerar_doses
from app.config import config
from app.modelos import Alerta, Dose, Idoso, Prescricao


class RegraDaDose(Exception):
    """Erro de regra (ex.: confirmar uma dose que já foi tomada)."""


# ---------------------------------------------------------------------
# Ajudantes
# ---------------------------------------------------------------------
def destinos_dos_avisos(idoso: Idoso) -> list[int]:
    """
    Quem recebe os avisos importantes (dose perdida, estoque baixo):
    os cuidadores. Se o idoso não tiver cuidador, ele mesmo recebe.
    """
    ids = [c.id_usuario for c in idoso.cuidadores]
    return ids or [idoso.id_usuario]


def criar_alertas(
    sessao: Session, dose: Dose, tipo: str, mensagem: str, destinos: list[int], agora: datetime
) -> None:
    for id_usuario in destinos:
        sessao.add(
            Alerta(
                id_dose=dose.id_dose,
                id_usuario_destino=id_usuario,
                tipo=tipo,
                mensagem=mensagem[:255],  # a coluna aceita no máximo 255 letras
                data_envio=agora,
            )
        )


def _hora(momento: datetime) -> str:
    return momento.strftime("%H:%M de %d/%m")


# ---------------------------------------------------------------------
# Ações do usuário
# ---------------------------------------------------------------------
def confirmar_dose(sessao: Session, dose: Dose, agora: datetime) -> None:
    """Botão "Já tomei" (RF07). Também desconta o estoque (RF09)."""
    if dose.status == "TOMADA":
        raise RegraDaDose("Esta dose já foi confirmada.")
    if dose.status == "PERDIDA":
        raise RegraDaDose("O prazo desta dose já passou e ela foi marcada como perdida.")

    # Não dá para confirmar a dose de amanhã hoje (evita toque sem querer).
    abre_em = dose.horario_previsto - timedelta(minutes=config.antecedencia_confirmacao_minutos)
    if agora < abre_em:
        raise RegraDaDose(
            f"Ainda é cedo: esta dose pode ser confirmada a partir das {_hora(abre_em)}."
        )

    dose.status = "TOMADA"
    dose.horario_tomada = agora
    dose.adiada_ate = None

    # Desconta do estoque. max(0, ...) evita estoque negativo se o
    # cadastro estiver desatualizado.
    medicamento = dose.prescricao.medicamento
    antes = medicamento.estoque_atual
    depois = max(0, antes - dose.prescricao.quantidade_por_dose)
    medicamento.estoque_atual = depois

    # Avisa só quando o estoque CRUZA a linha (para não repetir o mesmo
    # aviso a cada dose): quando fica baixo e quando acaba de vez.
    nome = dose.medicamento
    idoso = medicamento.idoso
    mensagem = None
    if depois == 0 and antes > 0:
        mensagem = f"O estoque de {nome} de {idoso.nome} acabou. Compre mais."
    elif depois <= medicamento.estoque_minimo < antes:
        mensagem = (
            f"Estoque baixo: {nome} de {idoso.nome}. Restam {depois} "
            f"(mínimo {medicamento.estoque_minimo})."
        )
    if mensagem:
        criar_alertas(sessao, dose, "ESTOQUE_BAIXO", mensagem, destinos_dos_avisos(idoso), agora)


def adiar_dose(sessao: Session, dose: Dose, agora: datetime, minutos: int = 10) -> None:
    """
    Botão "Lembrar em 10 minutos". O lembrete toca de novo depois,
    mas nunca depois do prazo de tolerância (senão daria para adiar para sempre).
    """
    if dose.status != "PENDENTE":
        raise RegraDaDose("Só dá para adiar uma dose pendente.")
    if agora < dose.horario_previsto:
        raise RegraDaDose("Ainda não chegou a hora desta dose.")
    if agora >= dose.prazo_final:
        raise RegraDaDose("O prazo de tolerância desta dose já acabou.")

    dose.adiada_ate = min(agora + timedelta(minutes=minutos), dose.prazo_final)


# ---------------------------------------------------------------------
# Tarefas do agendador (rodam sozinhas, de minuto em minuto)
# ---------------------------------------------------------------------
def marcar_doses_perdidas(sessao: Session, agora: datetime) -> int:
    """
    Doses pendentes que passaram do prazo viram PERDIDA (RF08),
    e os cuidadores recebem um aviso. Devolve quantas foram marcadas.
    """
    candidatas = sessao.scalars(
        select(Dose).where(Dose.status == "PENDENTE", Dose.horario_previsto < agora)
    ).all()

    perdidas = [d for d in candidatas if d.prazo_final < agora]
    for dose in perdidas:
        dose.status = "PERDIDA"
        dose.adiada_ate = None
        idoso = dose.idoso
        mensagem = (
            f"{idoso.nome} não confirmou a dose de {dose.medicamento} "
            f"das {_hora(dose.horario_previsto)}."
        )
        criar_alertas(sessao, dose, "DOSE_PERDIDA", mensagem, destinos_dos_avisos(idoso), agora)
    return len(perdidas)


def enviar_lembretes(sessao: Session, agora: datetime) -> int:
    """
    Cria o LEMBRETE para o idoso quando chega a hora da dose (RF06),
    e de novo quando chega a hora do adiamento. Devolve quantos criou.

    (Por enquanto o lembrete fica guardado no banco e o app consulta.
    A notificação no celular entra quando fizermos o app.)
    """
    pendentes = sessao.scalars(
        select(Dose).where(Dose.status == "PENDENTE", Dose.horario_previsto <= agora)
    ).all()
    if not pendentes:
        return 0

    # Último lembrete já enviado para cada dose: {id_dose: data_envio}
    ultimos: dict[int, datetime] = {}
    for id_dose, data_envio in sessao.execute(
        select(Alerta.id_dose, Alerta.data_envio).where(
            Alerta.tipo == "LEMBRETE",
            Alerta.id_dose.in_([d.id_dose for d in pendentes]),
        )
    ):
        ultimos[id_dose] = max(data_envio, ultimos.get(id_dose, data_envio))

    criados = 0
    for dose in pendentes:
        # Se foi adiada, o momento de lembrar é o fim do adiamento.
        momento = dose.adiada_ate or dose.horario_previsto
        if momento > agora:
            continue  # adiada e ainda não chegou a hora
        ultimo = ultimos.get(dose.id_dose)
        if ultimo is not None and ultimo >= momento:
            continue  # já lembramos deste momento

        p = dose.prescricao
        mensagem = f"Hora de tomar {dose.medicamento}: {p.dosagem}."
        criar_alertas(sessao, dose, "LEMBRETE", mensagem, [dose.idoso.id_usuario], agora)
        criados += 1
    return criados


def estender_agendas(sessao: Session, agora: datetime) -> int:
    """
    Mantém sempre os próximos dias de doses gerados (ver agenda.py).
    Sem isso, um remédio de uso contínuo pararia de ter doses após 7 dias.
    """
    hoje = agora.date()
    prescricoes = sessao.scalars(
        select(Prescricao).where(
            (Prescricao.data_fim.is_(None)) | (Prescricao.data_fim >= hoje)
        )
    ).all()
    return sum(gerar_doses(sessao, p, agora) for p in prescricoes)


def executar_ciclo(sessao: Session, agora: datetime) -> dict[str, int]:
    """Uma "volta" do agendador. A ordem importa: primeiro as perdidas,
    para não mandar lembrete de uma dose que acabou de expirar."""
    resultado = {
        "doses_perdidas": marcar_doses_perdidas(sessao, agora),
        "lembretes": enviar_lembretes(sessao, agora),
        "doses_geradas": estender_agendas(sessao, agora),
    }
    sessao.commit()
    return resultado
