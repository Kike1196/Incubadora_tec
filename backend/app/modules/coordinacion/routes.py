from fastapi import APIRouter, Depends
from app.auth.security import require_role
from app.auth.security import get_current_user
from app.models.usuario import RolUsuario
from app.models import Proyecto, Usuario, Evento, EquipoInnovaTec
from app.access import department
from app.database import get_db
from sqlalchemy import select, func
from sqlalchemy.orm import Session

router = APIRouter(
    prefix="/admin",
    tags=["admin"],
    dependencies=[Depends(require_role(RolUsuario.admin))],
)



@router.get("/dashboard")
def dashboard_resumen(db: Session = Depends(get_db), user: Usuario = Depends(get_current_user)):
    current_department = department(db, user)
    projects = select(func.count()).select_from(Proyecto)
    events = select(func.count()).select_from(Evento).where(Evento.estatus == "Activo")
    if current_department == "incubadora":
        projects = projects.where(~Proyecto.id.in_(
            select(EquipoInnovaTec.proyecto_id).where(EquipoInnovaTec.proyecto_id.is_not(None))
        ))
        events = events.where(Evento.departamento == "incubadora")
    elif current_department == "innovatec":
        projects = projects.where(Proyecto.id.in_(
            select(EquipoInnovaTec.proyecto_id).where(EquipoInnovaTec.proyecto_id.is_not(None))
        ))
        events = events.where(Evento.departamento == "innovatec")
    return {
        "proyectos": db.scalar(projects),
        "emprendedores": db.scalar(select(func.count()).select_from(Usuario).where(Usuario.rol == RolUsuario.estudiante)),
        "eventos_activos": db.scalar(events),
        "progreso_promedio": float(db.scalar(select(func.avg(Proyecto.progreso))) or 0),
    }
