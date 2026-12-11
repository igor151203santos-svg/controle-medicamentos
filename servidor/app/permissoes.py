"""
Permissões: quem pode ver e mexer nos dados de qual idoso (RNF04).

Quem ACESSA os dados do idoso (ver, cadastrar medicamento etc.):
- o próprio IDOSO;
- os CUIDADORES que o acompanham (tabela cuidador_idoso);
- os PROFISSIONAIS autorizados por ele (tabela profissional_idoso).

Quem GERENCIA os vínculos (adicionar/remover cuidador ou profissional):
- só o IDOSO e os CUIDADORES dele. O profissional não decide quem
  acompanha o paciente.

Quem CADASTRA PRESCRIÇÃO:
- CUIDADORES e PROFISSIONAIS com acesso (como no protótipo da tela
  "Nova prescrição"). O idoso só consulta a agenda e confirma as doses.

Todas as rotas passam por aqui: se uma regra mudar, muda num lugar só.
"""

from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.modelos import Idoso, Usuario


def pode_acessar_idoso(usuario: Usuario, idoso: Idoso) -> bool:
    if usuario.id_usuario == idoso.id_usuario:
        return True
    if usuario.cuidador is not None and idoso in usuario.cuidador.idosos:
        return True
    if usuario.profissional is not None and idoso in usuario.profissional.idosos:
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


def obter_idoso_gerenciavel(sessao: Session, usuario: Usuario, id_idoso: int) -> Idoso:
    """Como obter_idoso_permitido, mas só para quem gerencia os vínculos."""
    idoso = obter_idoso_permitido(sessao, usuario, id_idoso)
    if usuario.profissional is not None:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Só o idoso ou um cuidador dele pode alterar quem o acompanha.",
        )
    return idoso


def exigir_pode_prescrever(usuario: Usuario) -> None:
    """Idoso não cadastra prescrição; cuidador e profissional sim."""
    if usuario.idoso is not None:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Prescrições são cadastradas pelo cuidador ou pelo profissional de saúde.",
        )


def exigir_cuidador(usuario: Usuario):
    """Para rotas que só um cuidador pode usar."""
    if usuario.cuidador is None:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Apenas cuidadores podem fazer isso.",
        )
    return usuario.cuidador
