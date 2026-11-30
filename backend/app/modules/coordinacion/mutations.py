
from sqlalchemy import select, func
from app.auth.security import hash_password
from app.models import (
    Usuario,
    RolUsuario,
    Proyecto,
    IntegranteProyecto,
    TipoEvento,
    Inscripcion,
    Horario,
    Tutoria,
    IntegranteInnovaTec,
    PerfilAcceso,
    PlantillaCertificado,
)
from app.modules.compartido.services import today, has_started, fail, require_admin, record


def save_users(db, user, key, values, row, payload, new, collection):
    require_admin(user)
    from app.access import department, profile, require_manager
    requested_department = values.pop("departamento", None)
    if values["rol"] == "admin" or row and row.rol == RolUsuario.admin:
        require_manager(db, user)
    if values["rol"] != "admin" and requested_department is not None and not (row and row.rol == RolUsuario.admin):
        fail("Solo las cuentas coordinadoras tienen un departamento asignado.", 422)
    if row and profile(db, row) == 'asesor' and values['rol'] == 'admin':
        fail('Revoca primero el perfil Asesor antes de cambiar el rol a Coordinador.', 409)
    if row and row.rol == RolUsuario.docente and values['rol'] != 'docente' and db.scalar(select(IntegranteInnovaTec.id).where(IntegranteInnovaTec.usuario_id == key).limit(1)):
        fail('Desvincula primero al docente de sus equipos InnovaTec.', 409)
    if row and profile(db, row) == 'administrador':
        require_manager(db, user)
        if values['rol'] != 'admin':
            fail('Revoca primero el perfil Administrador conservando otro administrador activo.', 409)
    if key == user.id and values["rol"] != "admin":
        fail("No puedes quitarte tu propio acceso de coordinador.")
    if row and values["rol"] != "estudiante" and (db.scalar(select(Proyecto.id).where(Proyecto.usuario_id == key).limit(1)) or db.scalar(select(IntegranteProyecto.usuario_id).where(IntegranteProyecto.usuario_id == key).limit(1))):
        fail("El usuario tiene proyectos asociados; conserva su rol de emprendedor.")
    if row and row.rol == RolUsuario.admin and values["rol"] != "admin":
        pending = db.scalar(select(Tutoria.id).join(Horario, Tutoria.slot == Horario.id).where(
            Horario.coordinador == key, Tutoria.estatus == "Confirmada").limit(1))
        if pending:
            fail("Resuelve o cancela las tutorías pendientes antes de cambiar el rol del coordinador.", 409)
        access_row = db.get(PerfilAcceso, key)
        if access_row:
            access_row.perfil = "sin_perfil"
            access_row.departamento = "incubadora"
            access_row.version += 1
    password = values.pop("password")
    if new and not password:
        fail("Indica una contraseña inicial de al menos 8 caracteres.")
    values["correo"] = values["correo"].lower()
    if db.scalar(select(Usuario.id).where(func.lower(func.trim(Usuario.correo)) == values["correo"], Usuario.id != key).limit(1)):
        fail("Ese correo ya está registrado.", 409)
    if row and (password or values["rol"] != row.rol.value):
        values["auth_version"] = row.auth_version + 1
    values["rol"] = RolUsuario(values["rol"])
    if password:
        values["password_hash"] = hash_password(password)
    if new and row is None:
        row = Usuario(id=key, **values)
        db.add(row)
        db.flush()
    if values["rol"] == RolUsuario.admin:
        access_row = db.get(PerfilAcceso, key)
        previous_department = department(db, row) if row else None
        target_department = requested_department or (department(db, row) if row else "incubadora")
        if access_row and access_row.perfil == "administrador" and target_department != "institucional":
            fail("El Administrador institucional conserva acceso a ambos departamentos.", 422)
        if target_department == "institucional" and (not access_row or access_row.perfil != "administrador"):
            fail("Asigna primero el perfil Administrador desde Perfiles complementarios.", 422)
        if access_row:
            if access_row.departamento != target_department:
                access_row.departamento = target_department
                access_row.version += 1
        else:
            db.add(PerfilAcceso(usuario_id=key, perfil="sin_perfil", departamento=target_department, version=0, historial=[]))
        if not new and requested_department and previous_department != requested_department:
            values["auth_version"] = row.auth_version + 1

    return row, values


def save_events(db, user, key, values, row, payload, new, collection):
    require_admin(user)
    from app.access import department, has_department_access
    requested_department = values.get("departamento")
    if row:
        if not has_department_access(db, user, row.departamento):
            fail("No tienes acceso a este evento.", 403)
        if department(db, user) != "institucional" and requested_department is not None and requested_department != row.departamento:
            fail("No puedes cambiar el departamento del evento.", 403)
        values["departamento"] = row.departamento
    else:
        owner_department = department(db, user)
        if owner_department == "institucional":
            values["departamento"] = requested_department or "incubadora"
        elif requested_department is None:
            values["departamento"] = owner_department
        elif requested_department != owner_department:
            fail("Solo puedes crear eventos para tu departamento.", 403)
    if values["departamento"] not in ("incubadora", "innovatec"):
        fail("Selecciona un departamento válido para el evento.", 422)
    if not db.get(TipoEvento, values["tipo"]):
        fail("Selecciona un tipo de evento del catálogo.")
    if values.get("emite_certificado"):
        template_id = values.get("plantilla_certificado_id")
        if template_id:
            template = db.get(PlantillaCertificado, template_id)
            if not template or template.departamento != values["departamento"]:
                fail("Selecciona una plantilla de certificado del mismo departamento.", 422)
    else:
        values["plantilla_certificado_id"] = None
    if values["precio"] > 0:
        values["cuenta_pago"] = values["cuenta_pago"].strip()
        values["titular_pago"] = values["titular_pago"].strip()
        values["banco_pago"] = values["banco_pago"].strip()
        if not values["cuenta_pago"]:
            fail("Indica el número de cuenta o CLABE para el pago del evento.")
    else:
        values["cuenta_pago"] = ""
        values["titular_pago"] = ""
        values["banco_pago"] = ""
    count = db.scalar(select(func.count()).select_from(Inscripcion).where(Inscripcion.event == key, Inscripcion.estatus == "Confirmada"))
    if values["cupo"] < count:
        fail("El cupo no puede ser menor que las inscripciones confirmadas.")
    if row and count and values["precio"] != row.precio:
        fail("No se puede cambiar el precio con inscripciones confirmadas.")

    return row, values


def save_slots(db, user, key, values, row, payload, new, collection):
    require_admin(user)
    from app.access import has_department_access
    if not has_department_access(db, user, "incubadora"):
        fail("No tienes acceso a este departamento.", 403)
    # Serializar la comprobación de solapamientos por coordinador.
    record(db, Usuario, user.id, lock=True)
    if row and row.coordinador != user.id:
        fail("Solo puedes modificar tus propios horarios.", 403)
    if has_started(values["fecha"], values["inicio"]) or values["fin"] <= values["inicio"]:
        fail("Elige una fecha vigente y una hora final posterior al inicio.")
    overlap = db.scalar(select(Horario.id).where(Horario.id != key, Horario.coordinador == user.id, Horario.fecha == values["fecha"], Horario.inicio < values["fin"], Horario.fin > values["inicio"]).limit(1))
    if overlap:
        fail("El horario se superpone con otro bloque.", 409)
    if row and db.scalar(select(Tutoria.id).where(Tutoria.slot == key).limit(1)):
        fail("Este horario ya tiene tutorías; conserva su historial.")
    values["coordinador"] = user.id

    return row, values
