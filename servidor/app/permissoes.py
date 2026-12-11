"""
Permissões: quem pode ver e mexer nos dados de qual idoso (RNF04).

Regra atual:
- O IDOSO acessa os próprios dados.
- O CUIDADOR acessa os idosos que ele acompanha (tabela cuidador_idoso).
- O PROFISSIONAL ainda não acessa ninguém. O acesso dele vai vir das
  prescrições, no próximo passo.

Todas as rotas que mexem com dados de um idoso passam por aqui.
Assim a regra fica num lugar só: se ela mudar, muda aqui e vale para tudo.
"""

from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.modelos import Idoso, Usuario


def pode_acessar_idoso(usuario: Usuario, idoso: Idoso) -> bool:
    # É o próprio idoso?
    if usuario.id_usuario == idoso.id_usuario:
        return True
    # É um cuidador que acompanha este idoso?
    if usuario.cuidador is not None and idoso in usuario.cuidador.idosos:
        return True
    return False


def obter_idoso_permitido(sessao: Session, usuario: Usuario, id_idoso: int) -> Idoso:
    """
    Busca o idoso e confere se o usuário logado pode acessá-lo.

    Repare que devolvemos o MESMO erro 404 ("não encontrado") tanto se o
    idoso não existe quanto se existe mas você não tem permissão.
    Se respondêssemos 403 ("proibido"), um curioso descobriria quais
    ids de idosos existem só testando números. Com 404, ele não descobre nada.
    """
    idoso = sessao.get(Idoso, id_idoso)
    if idoso is None or not pode_acessar_idoso(usuario, idoso):
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Idoso não encontrado.",
        )
    return idoso


def exigir_cuidador(usuario: Usuario):
    """Para rotas que só um cuidador pode usar."""
    if usuario.cuidador is None:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Apenas cuidadores podem fazer isso.",
        )
    return usuario.cuidador
