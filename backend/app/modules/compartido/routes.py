from app.access import identity, department, has_department_access
import re
from app.modules.compartido.registration_word import build_registration_word, WORD_MIME
import base64
from datetime import date, datetime, timezone
from typing import Literal
from uuid import UUID
from fastapi import APIRouter, Depends, File, Form, Response, UploadFile
from pydantic import ValidationError
from pydantic import Field
from sqlalchemy import select, func, or_
from sqlalchemy.orm import Session, defer
from app.auth.security import get_current_user
from app.config import settings
from app.document_storage import read_bytes
from app.document_validation import MAX_DOCUMENT_BYTES, validate_annex, validate_filename
from app.modules.compartido.documents import download_response
from app.database import get_db
from app.models import (
    Usuario,
    RolUsuario,
    Proyecto,
    IntegranteProyecto,
    Documento,
    HistorialEstatus,
    TipoEvento,
    Evento,
    Inscripcion,
    Pago,
    Horario,
    Tutoria,
    Solicitud,
    Innovacion,
    RegistroInicial,
    EquipoInnovaTec,
    PlantillaCertificado,
)
from app.schemas.portal import RegistrationInput, AttendanceInput
from app.schemas.validation import RequestInput
from app.schemas.validation import validation_errors
from app.modules.compartido.services import (
    today,
    has_started,
    fail,
    admin,
    require_admin,
    record,
    project_access,
    serialized,
    MODELS,
    SCHEMAS,
    ROLES,
)
from app.modules.compartido.mutations import save_initial_registrations
from app.modules.coordinacion.mutations import save_users
from app.modules.estudiantes.mutations import save_projects
from app.modules.estudiantes.mutations import save_milestones
from app.modules.coordinacion.mutations import save_events
from app.modules.coordinacion.mutations import save_slots
from app.modules.compartido.mutations import save_appointments
from app.modules.externos.mutations import save_requests
from app.modules.compartido.mutations import save_innovation

SAVE_HANDLERS = {
    'initialRegistrations': save_initial_registrations,
    'users': save_users,
    'projects': save_projects,
    'milestones': save_milestones,
    'tasks': save_milestones,
    'events': save_events,
    'slots': save_slots,
    'appointments': save_appointments,
    'requests': save_requests,
    'innovation': save_innovation,
}

router = APIRouter(prefix="/portal", tags=["portal"])


@router.get("/state")
def state(db: Session = Depends(get_db), user: Usuario = Depends(get_current_user)):
    user_department = department(db, user) if admin(user) else None
    projects_query = select(Proyecto)
    if not admin(user):
        projects_query = projects_query.where(or_(Proyecto.usuario_id == user.id,
            Proyecto.id.in_(select(IntegranteProyecto.proyecto_id).where(IntegranteProyecto.usuario_id == user.id))))
        if user.rol != RolUsuario.estudiante:
            projects_query = projects_query.where(False)
    elif user_department == 'innovatec':
        projects_query = projects_query.where(Proyecto.id.in_(
            select(EquipoInnovaTec.proyecto_id).where(EquipoInnovaTec.proyecto_id.is_not(None))
        ))
    projects = db.scalars(projects_query.order_by(Proyecto.creado_en)).all()
    pids = [p.id for p in projects]
    members = db.scalars(select(IntegranteProyecto).where(IntegranteProyecto.proyecto_id.in_(pids))).all()
    documents = db.scalars(select(Documento).options(defer(Documento.contenido)).where(Documento.proyecto_id.in_(pids))).all()
    # Solo incluir metadatos; los archivos se descargan con autorización independiente.
    file_ids = set(db.scalars(select(Documento.id).where(Documento.proyecto_id.in_(pids), or_(Documento.contenido.is_not(None), Documento.clave_archivo.startswith("expedientes/")))).all())
    users_query = select(Usuario)
    visible = {user.id, *(p.usuario_id for p in projects), *(m.usuario_id for m in members)}
    if not admin(user):
        users_query = users_query.where(or_(Usuario.id.in_(visible), Usuario.rol == RolUsuario.admin))
    users = []
    for person in db.scalars(users_query.order_by(Usuario.nombre)):
        item = serialized(person)
        if not admin(user) and person.id != user.id:
            item.pop("correo", None)
        if admin(user):
            from app.access import profile
            item['perfil'] = profile(db, person)
            item['departamento'] = department(db, person) if person.rol == RolUsuario.admin else None
        users.append(item)
    result = {"users": users, "projects": [], "roles": ROLES,
              "eventTypes": list(db.scalars(select(TipoEvento.nombre).order_by(TipoEvento.nombre))),
              "members": [serialized(m) for m in members],
              "documents": [{**{k: v for k, v in serialized(d).items() if k not in ("bucket", "clave_archivo")}, "available": d.id in file_ids} for d in documents],
              "history": [serialized(h) for h in db.scalars(select(HistorialEstatus).where(HistorialEstatus.proyecto_id.in_(pids)).order_by(HistorialEstatus.creado_en))]}
    for p in projects:
        files = [d for d in documents if d.proyecto_id == p.id and d.id in file_ids and d.vigente]
        result["projects"].append({**serialized(p), "owner": str(p.usuario_id),
            "fecha": (p.creado_en.date() if p.creado_en else today()).isoformat(),
            "file": {"id": str(files[0].id), "name": files[0].nombre} if files else None})
    for collection, model in MODELS.items():
        if collection in ("users", "projects"):
            continue
        query = select(model)
        if collection == "payments":
            query = query.options(defer(Pago.comprobante_contenido))
        if admin(user) and user_department in ('incubadora', 'innovatec'):
            if collection == 'events':
                query = query.where(Evento.departamento == user_department)
            elif collection in ('registrations', 'payments'):
                query = query.join(Evento, Evento.id == model.event).where(Evento.departamento == user_department)
            elif collection in ('slots', 'appointments') and user_department != 'incubadora':
                query = query.where(False)
            elif collection == 'innovation' and user_department != 'innovatec':
                query = query.where(False)
            elif collection in ('initialRegistrations', 'requests') and user_department != 'incubadora':
                query = query.where(False)
        if collection in ("milestones", "tasks"):
            query = query.where(model.project.in_(pids))
        elif collection in ("registrations", "payments", "appointments", "requests", "innovation", "initialRegistrations") and not admin(user):
            query = query.where(model.user == user.id)
        result[collection] = [serialized(row) for row in db.scalars(query)]
    from app.modules.compartido.editorial_media import galleries
    event_images = galleries(db, 'event', [e['id'] for e in result['events']])
    for item in result['events']:
        item['imagenes'] = event_images.get(item['id'], [])
    counts = dict(db.execute(select(Inscripcion.event, func.count()).where(Inscripcion.estatus == "Confirmada").group_by(Inscripcion.event)).all())
    for event in result["events"]:
        # occupied() en React añade las inscripciones visibles del usuario.
        visible_count = sum(r["event"] == event["id"] and r["estatus"] == "Confirmada" for r in result["registrations"])
        event["ocupados"] = counts.get(UUID(event["id"]), 0) - visible_count
    booked = set(db.scalars(select(Tutoria.slot).where(Tutoria.estatus == "Confirmada")))
    for slot in result["slots"]:
        slot["reservado"] = UUID(slot["id"]) in booked
    result["initialRegistrations"] = [{**r, "archivos": {key: {"name": item["name"]} for key, item in r["archivos"].items()}} for r in result["initialRegistrations"]]
    team_links = {p: (t, v) for p, t, v in db.execute(select(EquipoInnovaTec.innovacion_id, EquipoInnovaTec.id, EquipoInnovaTec.version).where(EquipoInnovaTec.innovacion_id.in_([UUID(r['id']) for r in result['innovation']])))}
    result["innovation"] = [{**r["datos"], "id": r["id"], "user": r["user"], "equipo_id": str(team_links[UUID(r['id'])][0]) if UUID(r['id']) in team_links else None, "equipo_version": team_links[UUID(r['id'])][1] if UUID(r['id']) in team_links else None} for r in result["innovation"]]
    manual_payments = db.scalar(select(func.count()).select_from(Evento).where(Evento.precio > 0, Evento.cuenta_pago.is_not(None), func.length(func.btrim(Evento.cuenta_pago)) > 0))
    return {"data": result, "user": identity(db, user),
            "paymentsMode": "deposito" if manual_payments or settings.payment_account_number else "prueba" if settings.demo_payments_enabled else "deshabilitado",
            "paymentAccount": {"numero": settings.payment_account_number, "titular": settings.payment_account_holder, "banco": settings.payment_bank_name}}



@router.put("/{collection}/{key}")
def save(collection: str, key: UUID, payload: dict,
         db: Session = Depends(get_db), user: Usuario = Depends(get_current_user)):
    if collection not in SCHEMAS:
        fail("Esta colección no se puede modificar.", 404)
    if admin(user):
        if collection in ('projects', 'initialRegistrations', 'requests') and not has_department_access(db, user, 'incubadora'):
            fail('No tienes acceso a este departamento.', 403)
        if collection == 'innovation' and not has_department_access(db, user, 'innovatec'):
            fail('No tienes acceso a este departamento.', 403)
    if collection == 'users':
        list(db.scalars(select(Usuario).where(Usuario.rol == RolUsuario.admin).order_by(Usuario.id).with_for_update()))
    try:
        values = SCHEMAS[collection].model_validate(payload).model_dump()
    except ValidationError as error:
        fail(validation_errors(error.errors()), 422)
    row = db.scalar(select(MODELS[collection]).where(MODELS[collection].id == key).with_for_update())
    new = row is None

    row, values = SAVE_HANDLERS[collection](db, user, key, values, row, payload, new, collection)

    if row is None:
        row = MODELS[collection](id=key)
        db.add(row)
    for name, value in values.items():
        setattr(row, name, value)
    db.commit()
    return {"id": str(key)}



@router.post("/events/{key}/register")
def register(key: UUID, payload: RegistrationInput, db: Session = Depends(get_db), user: Usuario = Depends(get_current_user)):
    event = record(db, Evento, key, lock=True)
    if event.estatus != "Activo" or has_started(event.fecha, event.hora):
        fail("Las inscripciones están cerradas.")
    if db.scalar(select(Inscripcion.id).where(Inscripcion.event == key, Inscripcion.user == user.id)):
        fail("Ya tienes una inscripción en este evento.", 409)
    count = db.scalar(select(func.count()).select_from(Inscripcion).where(Inscripcion.event == key, Inscripcion.estatus == "Confirmada"))
    if count >= event.cupo:
        fail("El evento ya no tiene cupo.", 409)
    if event.precio > 0:
        manual_account = (event.cuenta_pago or "").strip() or settings.payment_account_number
        if manual_account:
            previous = db.scalar(select(Pago).where(Pago.event == key, Pago.user == user.id, Pago.modo == "deposito",
                Pago.estatus.in_(("Pendiente de comprobante", "Rechazado"))).with_for_update())
            if previous:
                return {"confirmed": False, "requires_receipt": True, "payment_id": str(previous.id)}
            if db.scalar(select(Pago.id).where(Pago.event == key, Pago.user == user.id, Pago.modo == "deposito", Pago.estatus == "En revisión")):
                fail("Ya enviaste un comprobante para este evento. Espera la revisión de coordinación.", 409)
            payment = Pago(event=key, user=user.id, importe=event.precio, fecha=today(), estatus="Pendiente de comprobante", modo="deposito")
            db.add(payment)
            db.commit()
            return {"confirmed": False, "requires_receipt": True, "payment_id": str(payment.id)}
        if not settings.demo_payments_enabled:
            fail("Los pagos aún no están habilitados.", 409)
        if payload.resultado not in ("Pagado", "Rechazado"):
            fail("Confirma el resultado del pago de prueba.")
        db.add(Pago(event=key, user=user.id, importe=event.precio, fecha=today(), estatus=payload.resultado, modo="prueba"))
        if payload.resultado == "Rechazado":
            db.commit()
            return {"confirmed": False}
    db.add(Inscripcion(event=key, user=user.id, estatus="Confirmada"))
    db.commit()
    return {"confirmed": True}


@router.post("/payments/{key}/receipt", status_code=201)
def upload_payment_receipt(key: UUID, file: UploadFile = File(...), fecha_deposito: date = Form(...),
                           db: Session = Depends(get_db), user: Usuario = Depends(get_current_user)):
    payment = record(db, Pago, key, lock=True)
    if payment.user != user.id:
        fail("No tienes acceso a este pago.", 403)
    if payment.modo != "deposito" or payment.estatus not in ("Pendiente de comprobante", "Rechazado"):
        fail("Este pago no admite un comprobante nuevo.", 409)
    if fecha_deposito > today():
        fail("La fecha del depósito no puede ser futura.", 422)
    try:
        content = file.file.read(MAX_DOCUMENT_BYTES + 1)
    finally:
        file.file.close()
    validate_filename(file.filename)
    extension = file.filename.lower().rsplit(".", 1)[-1]
    validate_annex(extension, content)
    payment.comprobante_nombre = file.filename
    payment.comprobante_tipo = "image/png" if extension == "png" else "image/jpeg"
    payment.comprobante_contenido = content
    payment.fecha_deposito = fecha_deposito
    payment.estatus = "En revisión"
    payment.observaciones = ""
    db.commit()
    return {"id": str(payment.id), "estatus": payment.estatus}


@router.get("/payments/{key}/receipt")
def download_payment_receipt(key: UUID, db: Session = Depends(get_db), user: Usuario = Depends(get_current_user)):
    payment = record(db, Pago, key)
    if payment.user != user.id and not admin(user):
        fail("No tienes acceso a este comprobante.", 403)
    event = record(db, Evento, payment.event)
    if admin(user) and not has_department_access(db, user, event.departamento):
        fail("No tienes acceso a este departamento.", 403)
    if not payment.comprobante_contenido:
        fail("Este pago aún no tiene comprobante.", 404)
    return Response(content=read_bytes("postgres-local", str(payment.id), payment.comprobante_contenido),
                    media_type=payment.comprobante_tipo,
                    headers={"Content-Disposition": "inline", "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff"})


class PaymentReviewInput(RequestInput):
    estatus: Literal["Pagado", "Rechazado"]
    estatus_anterior: Literal["En revisión"]
    observaciones: str = Field(default="", max_length=1000)


@router.post("/payments/{key}/review")
def review_payment(key: UUID, payload: PaymentReviewInput, db: Session = Depends(get_db),
                   user: Usuario = Depends(get_current_user)):
    from app.modules.compartido.services import require_admin
    require_admin(user)
    payment = record(db, Pago, key)
    event = record(db, Evento, payment.event, lock=True)
    if not has_department_access(db, user, event.departamento):
        fail("No tienes acceso a este departamento.", 403)
    payment = record(db, Pago, key, lock=True)
    if payment.estatus != payload.estatus_anterior or not payment.comprobante_contenido:
        fail("El pago cambió o no tiene comprobante. Actualiza la pantalla.", 409)
    comment = payload.observaciones.strip()
    if payload.estatus == "Rechazado" and not comment:
        fail("Indica el motivo del rechazo.", 422)
    if payload.estatus == "Pagado":
        count = db.scalar(select(func.count()).select_from(Inscripcion).where(Inscripcion.event == event.id, Inscripcion.estatus == "Confirmada"))
        if count >= event.cupo:
            fail("El evento ya no tiene lugares disponibles; resuelve este pago manualmente.", 409)
        if not db.scalar(select(Inscripcion.id).where(Inscripcion.event == payment.event, Inscripcion.user == payment.user)):
            db.add(Inscripcion(event=payment.event, user=payment.user, estatus="Confirmada"))
    payment.estatus = payload.estatus
    payment.observaciones = comment
    payment.revisado_por_id = user.id
    payment.revisado_en = datetime.now(timezone.utc)
    db.commit()
    return {"id": str(payment.id), "estatus": payment.estatus}



@router.delete("/{collection}/{key}")
def delete(collection: str, key: UUID, db: Session = Depends(get_db), user: Usuario = Depends(get_current_user)):
    if collection not in ("users", "slots", "registrations"):
        fail("Esta colección no permite eliminar registros.", 404)
    if collection == "users":
        list(db.scalars(select(Usuario).where(Usuario.rol == RolUsuario.admin).order_by(Usuario.id).with_for_update()))
    row = record(db, MODELS[collection], key, lock=True)
    if collection == "users":
        require_admin(user)
        if row.rol == RolUsuario.admin:
            from app.access import require_manager
            require_manager(db, user)
        if row.id == user.id:
            fail("No puedes eliminar tu propia cuenta.")
        references = [(Proyecto, Proyecto.usuario_id), (IntegranteProyecto, IntegranteProyecto.usuario_id),
                      (Documento, Documento.subido_por_id), (HistorialEstatus, HistorialEstatus.cambiado_por_id),
                      (Inscripcion, Inscripcion.user), (Pago, Pago.user), (Horario, Horario.coordinador),
                      (Tutoria, Tutoria.user), (Solicitud, Solicitud.user), (Innovacion, Innovacion.user),
                      (RegistroInicial, RegistroInicial.user)]
        from app.models import IntegranteInnovaTec
        references.append((IntegranteInnovaTec, IntegranteInnovaTec.usuario_id))
        references.append((Inscripcion, Inscripcion.asistencia_por))
        if any(db.scalar(select(func.count()).select_from(model).where(column == key)) for model, column in references):
            fail("El usuario tiene registros asociados; conserva su cuenta e historial.", 409)
    elif collection == "slots":
        require_admin(user)
        if row.coordinador != user.id:
            fail("Solo puedes eliminar tus horarios.", 403)
        if db.scalar(select(Tutoria.id).where(Tutoria.slot == key).limit(1)):
            fail("El horario tiene tutorías asociadas.", 409)
    else:
        if not admin(user) and row.user != user.id:
            fail("No puedes cancelar esta inscripción.", 403)
        if row.asistio:
            fail("La inscripción tiene asistencia confirmada; conserva su constancia. Coordinación puede corregir la asistencia.", 409)
        event = record(db, Evento, row.event, lock=True)
        if admin(user) and not has_department_access(db, user, event.departamento):
            fail("No tienes acceso a este departamento.", 403)
        paid = db.scalars(select(Pago).where(Pago.event == row.event, Pago.user == row.user, Pago.estatus == "Pagado")).all()
        if any(payment.modo != "prueba" for payment in paid):
            fail("Se requiere resolver el reembolso antes de cancelar.", 409)
        for payment in paid:
            payment.estatus = "Reembolsado"
    db.delete(row)
    db.commit()
    return {"deleted": True}


@router.post("/registrations/{key}/attendance")
def attendance(key: UUID, payload: AttendanceInput, db: Session = Depends(get_db), user: Usuario = Depends(get_current_user)):
    require_admin(user)
    row = record(db, Inscripcion, key, lock=True)
    event = record(db, Evento, row.event, lock=True)
    if not has_department_access(db, user, event.departamento):
        fail("No tienes acceso a este departamento.", 403)
    if row.estatus != "Confirmada" or not has_started(event.fecha, event.hora):
        fail("La asistencia se confirma después de iniciar el evento y requiere una inscripción confirmada.", 409)
    row.asistio = payload.asistio
    row.asistencia_por = user.id
    row.asistencia_fecha = datetime.now(timezone.utc)
    db.commit()
    return {"id": str(row.id), "asistio": row.asistio}


@router.get("/registrations/{key}/certificate")
def event_certificate(key: UUID, db: Session = Depends(get_db), user: Usuario = Depends(get_current_user)):
    row = record(db, Inscripcion, key)
    if not admin(user) and row.user != user.id:
        fail("No tienes acceso a esta constancia.", 403)
    event = record(db, Evento, row.event)
    if admin(user) and not has_department_access(db, user, event.departamento):
        fail("No tienes acceso a este departamento.", 403)
    if row.estatus != "Confirmada" or not row.asistio or not has_started(event.fecha, event.hora):
        fail("La constancia requiere asistencia confirmada por coordinación.", 409)
    if not event.emite_certificado:
        fail("Este evento no emite certificados.", 404)
    from app.modules.compartido.event_certificates import build_event_certificate
    participant = record(db, Usuario, row.user)
    template = db.get(PlantillaCertificado, event.plantilla_certificado_id) if event.plantilla_certificado_id else None
    return download_response(build_event_certificate(row, event, participant, template), "application/pdf", f"constancia-{row.id}.pdf")



@router.get("/documents/{key}/download")
def document(key: UUID, db: Session = Depends(get_db), user: Usuario = Depends(get_current_user)):
    doc = record(db, Documento, key)
    project_access(db, user, doc.proyecto_id)
    if doc.contenido is None and not doc.clave_archivo.startswith("expedientes/"):
        fail("Este registro de ejemplo no tiene archivo adjunto.", 404)
    return download_response(read_bytes(doc.bucket, doc.clave_archivo, doc.contenido), doc.tipo, doc.nombre)



@router.get("/initial-registrations/{key}/files/{file_key}")
def registration_file(key: UUID, file_key: str, db: Session = Depends(get_db), user: Usuario = Depends(get_current_user)):
    row = record(db, RegistroInicial, key)
    if admin(user) and not has_department_access(db, user, 'incubadora'):
        fail("No tienes acceso a este departamento.", 403)
    if row.user != user.id and not admin(user):
        fail("No tienes acceso al registro.", 403)
    item = row.archivos.get(file_key)
    if not item:
        fail("Anexo no encontrado.", 404)
    content = base64.b64decode(item["data"]) if "data" in item else read_bytes(item["bucket"], item["key"])
    return download_response(content, item["tipo"], item["name"])


@router.get("/initial-registrations/{key}/download")
def download_registration(key: UUID, db: Session = Depends(get_db), user: Usuario = Depends(get_current_user)):
    row = record(db, RegistroInicial, key)
    if admin(user) and not has_department_access(db, user, 'incubadora'):
        fail("No tienes acceso a este departamento.", 403)
    if row.user != user.id and not admin(user):
        fail("No tienes acceso al registro.", 403)
    if row.estatus != "Aprobado":
        fail("Coordinación debe aprobar el registro antes de descargar el formato Word.", 409)
    folio = re.sub(r"[^A-Za-z0-9_-]", "_", row.datos.get("identificacion.folio", ""))[:100] or str(key)
    return Response(build_registration_word(row), media_type=WORD_MIME, headers={
        "Content-Disposition": f'attachment; filename="registro-{folio}.docx"',
        "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff",
    })
