"""Capabilities are checked from the database on every request, never from JWT claims."""
from sqlalchemy import select, func
from sqlalchemy.orm import Session
from app.models import PerfilAcceso, ExpedienteIncubadora, RolUsuario, Usuario
from app.modules.compartido.services import admin, fail, record, serialized


def profile(db, user):
    row = db.get(PerfilAcceso, user.id)
    return row.perfil if row else 'sin_perfil'


def department(db, user):
    if not admin(user):
        return None
    row = db.get(PerfilAcceso, user.id)
    if row:
        return row.departamento
    return 'incubadora'


def manages_access(db, user):
    if not admin(user):
        return False
    if profile(db, user) == 'administrador':
        return True
    if db.scalar(select(func.count()).select_from(PerfilAcceso).where(PerfilAcceso.perfil == 'administrador')):
        return False
    from app.models import Usuario
    first_admin = db.scalar(
        select(Usuario.id).where(Usuario.rol == RolUsuario.admin)
        .order_by(Usuario.creado_en, Usuario.id).limit(1)
    )
    return first_admin == user.id


def require_manager(db, user):
    if not manages_access(db, user):
        fail('Esta operación requiere el perfil Administrador.', 403)


def has_department_access(db, user, department_name):
    return department(db, user) in (department_name, 'institucional')


def has_project_access(db, user, project_id):
    if not admin(user):
        return True
    current_department = department(db, user)
    if current_department == 'institucional':
        return True
    from app.models import EquipoInnovaTec
    linked_innovatec = db.scalar(
        select(EquipoInnovaTec.id).where(EquipoInnovaTec.proyecto_id == project_id).limit(1)
    ) is not None
    return linked_innovatec == (current_department == 'innovatec')


def require_department(department_name):
    from fastapi import Depends
    from app.auth.security import get_current_user
    from app.database import get_db

    def check_department(db: Session = Depends(get_db), user: Usuario = Depends(get_current_user)):
        if admin(user) and not has_department_access(db, user, department_name):
            fail('No tienes acceso a este departamento.', 403)
        return user

    return check_department


def identity(db, user):
    return {**serialized(user), 'perfil': profile(db, user), 'departamento': department(db, user),
            'gestiona_accesos': manages_access(db, user)}


def assigned(db, user, project_id):
    return profile(db, user) == 'asesor' and db.scalar(select(ExpedienteIncubadora.proyecto_id).where(ExpedienteIncubadora.proyecto_id == project_id, ExpedienteIncubadora.asesor_id == user.id)) is not None


def advisor_project(db, user, key):
    # Lock the same project as reassignment before checking the current assignment.
    from app.models import Proyecto
    project = record(db, Proyecto, key, lock=True)
    if not admin(user) and not assigned(db, user, key):
        fail('No tienes acceso a este expediente asignado.', 403)
    return project
