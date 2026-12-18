"""
Roteiro de demonstração: cria contas fictícias com remédios e uma semana de
histórico que sempre termina "hoje". Usado no servidor publicado (portfólio):
com DEMO_RESETAR_AO_INICIAR=true, roda toda vez que o servidor liga.

Apaga e recria SOMENTE as contas de demonstração, pelo e-mail exato.
"""

import random
from datetime import date, datetime, time, timedelta

from sqlalchemy import text
from sqlalchemy.orm import Session

from app.agenda import gerar_doses
from app.banco import SessaoLocal
from app.ciclo_dose import marcar_doses_perdidas
from app.modelos import Cuidador, Dose, Idoso, Medicamento, Prescricao, Usuario
from app.seguranca import gerar_hash_senha
from app import tempo

APELIDOS = ("ana", "rosa", "joao")
# Logins públicos no README (contas fictícias): rosa@email.com / rosa1234 etc.
EMAILS_DEMO = [f"{a}@email.com" for a in APELIDOS]
# Contas da versão anterior da demonstração: apagadas para não sobrarem.
EMAILS_ANTIGOS = [f"{a}@emailteste-claude.com" for a in APELIDOS]


def apagar_demo(sessao: Session) -> None:
    """Apaga as contas de demonstração (e só elas) e tudo o que depende delas."""
    filtro = {"emails": EMAILS_DEMO + EMAILS_ANTIGOS}
    # Prescrições não apagam em cascata junto com o idoso, então vão primeiro.
    sessao.execute(text(
        "DELETE FROM prescricao WHERE id_idoso IN (SELECT id_usuario FROM usuario WHERE email = ANY(:emails))"
    ), filtro)
    sessao.execute(text("DELETE FROM usuario WHERE email = ANY(:emails)"), filtro)
    sessao.expunge_all()  # esquece objetos antigos que estavam na memória


def resetar_demo(sessao: Session, agora: datetime) -> dict:
    """Apaga e recria a demonstração. Não faz commit (quem chama decide)."""
    apagar_demo(sessao)
    sorteio = random.Random(7)  # mesmo "sorteio" sempre: demonstração previsível
    hoje = agora.date()

    def pessoa(nome, apelido):  # e-mail apelido@email.com, senha apelido1234
        return Usuario(nome=nome, email=f"{apelido}@email.com", senha_hash=gerar_hash_senha(f"{apelido}1234"))

    ana_u = pessoa("Ana Demonstração", "ana")
    ana = Cuidador(usuario=ana_u, parentesco="Filha")
    rosa = Idoso(usuario=pessoa("Rosa Demonstração", "rosa"), data_nascimento=date(1945, 5, 10),
                 condicoes_saude="Hipertensão, diabetes tipo 2")
    joao = Idoso(usuario=pessoa("João Demonstração", "joao"), data_nascimento=date(1938, 7, 21),
                 condicoes_saude="Hipertensão")
    rosa.cuidadores.append(ana)
    joao.cuidadores.append(ana)
    sessao.add_all([ana, rosa, joao])
    sessao.flush()

    def hora_relativa(minutos):  # horário de hoje perto de "agora", múltiplo de 5 min
        t = agora + timedelta(minutes=minutos)
        return t.replace(minute=t.minute - t.minute % 5, second=0, microsecond=0).time()

    def receitar(idoso, nome, conc, dosagem, estoque, minimo, horario, chance_esquecer):
        med = Medicamento(idoso=idoso, nome=nome, concentracao=conc, estoque_atual=estoque, estoque_minimo=minimo)
        p = Prescricao(id_idoso=idoso.id_usuario, id_criado_por=ana_u.id_usuario, medicamento=med,
                       dosagem=dosagem, frequencia_horas=24, tolerancia_minutos=60,
                       data_inicio=hoje - timedelta(days=6), horario_inicio=horario, data_fim=None)
        sessao.add(p)
        sessao.flush()
        # Últimos 6 dias: a maioria tomada (com algum atraso), algumas esquecidas.
        for n in range(6, 0, -1):
            previsto = datetime.combine(hoje - timedelta(days=n), horario)
            d = Dose(prescricao=p, horario_previsto=previsto)
            if sorteio.random() < chance_esquecer:
                d.status = "PERDIDA"
            else:
                d.status = "TOMADA"
                d.horario_tomada = previsto + timedelta(minutes=sorteio.randint(0, 40))
            sessao.add(d)
        # Hoje: se o horário já passou, a dose existe (a agenda só cria as futuras).
        previsto_hoje = datetime.combine(hoje, horario)
        if previsto_hoje <= agora:
            sessao.add(Dose(prescricao=p, horario_previsto=previsto_hoje))
        sessao.flush()
        gerar_doses(sessao, p, agora)
        return p

    # Rosa: um dia "vivo" em volta do horário atual.
    p_losartana = receitar(rosa, "Losartana", "50 mg", "1 comprimido", 30, 5, hora_relativa(-180), 0.15)
    receitar(rosa, "Sinvastatina", "20 mg", "1 comprimido", 20, 5, hora_relativa(-150), 0.2)
    receitar(rosa, "Metformina", "850 mg", "1 comprimido, após o almoço", 6, 5, hora_relativa(-10), 0.25)
    receitar(rosa, "Vitamina D", "2000 UI", "1 cápsula", 40, 5, hora_relativa(35), 0.1)
    receitar(rosa, "Omeprazol", "20 mg", "1 cápsula, em jejum", 25, 5, hora_relativa(240), 0.15)
    # João: esquece mais e o Captopril está acabando.
    receitar(joao, "Captopril", "25 mg", "1 comprimido", 3, 5, hora_relativa(-120), 0.4)
    receitar(joao, "AAS", "100 mg", "1 comprimido, após o almoço", 28, 5, time(21, 0), 0.3)

    # A Losartana de hoje já foi tomada (assim a tela mostra uma dose verde).
    sessao.flush()
    for d in p_losartana.doses:
        if d.horario_previsto.date() == hoje and d.horario_previsto <= agora:
            d.status, d.horario_tomada = "TOMADA", d.horario_previsto + timedelta(minutes=7)

    sessao.flush()
    perdidas = marcar_doses_perdidas(sessao, agora)  # também cria os avisos para a Ana
    sessao.flush()
    return {"usuarios": 3, "perdidas_hoje": perdidas}


def resetar_demo_no_banco() -> dict:
    """Abre uma sessão, recria a demonstração e salva. Chamado ao ligar o servidor."""
    with SessaoLocal() as sessao:
        resultado = resetar_demo(sessao, tempo.agora())
        sessao.commit()
        return resultado
