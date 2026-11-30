from base64 import b64decode
from binascii import Error as Base64Error
from io import BytesIO
import math
import re
import warnings
from uuid import UUID

from fastapi import APIRouter, Depends, File, UploadFile
from PIL import Image, UnidentifiedImageError
from pypdf import PdfReader
from pypdf.errors import PdfReadError
from sqlalchemy import select
from sqlalchemy.orm import Session, defer

from app.access import department, has_department_access
from app.auth.security import get_current_user
from app.database import get_db
from app.document_validation import MAX_DOCUMENT_BYTES, validate_filename
from app.models import PlantillaCertificado, Usuario
from app.modules.compartido.documents import download_response
from app.modules.compartido.services import fail, require_admin, record
from app.schemas.certificates import CertificateTemplateInput

router = APIRouter(prefix="/portal/certificates", tags=["Certificados"])
_HEX_COLOR = re.compile(r"^#[0-9a-fA-F]{6}$")
_IMAGE_DATA = re.compile(r"^data:image/(png|jpeg);base64,([A-Za-z0-9+/=]+)$")


def template_view(row):
    return {
        "id": str(row.id),
        "nombre": row.nombre,
        "departamento": row.departamento,
        "configuracion": row.configuracion,
        "referencia_nombre": row.referencia_nombre,
        "referencia_mime": row.referencia_mime,
    }


def validate_config(config):
    if not isinstance(config, dict):
        fail("La configuración de la plantilla no es válida.", 422)
    orientation = config.get("orientacion", "horizontal")
    if orientation not in ("horizontal", "vertical"):
        fail("Selecciona una orientación válida.", 422)
    elements = config.get("elements", [])
    if not isinstance(elements, list) or len(elements) > 60:
        fail("La plantilla admite hasta 60 elementos.", 422)
    canvas_width, canvas_height = (594, 420) if orientation == "horizontal" else (420, 594)
    for element in elements:
        if not isinstance(element, dict) or element.get("type") not in ("text", "image"):
            fail("La plantilla contiene un elemento no válido.", 422)
        coordinates = [element.get(key, default) for key, default in (
            ("x", 0), ("y", 0), ("width", 100), ("height", 30),
        )]
        if any(isinstance(value, bool) or not isinstance(value, (int, float)) or not math.isfinite(value) for value in coordinates):
            fail("Las posiciones de la plantilla deben ser números válidos.", 422)
        x, y, width, height = coordinates
        if x < 0 or y < 0 or width <= 0 or height <= 0 or x + width > canvas_width or y + height > canvas_height:
            fail("Un elemento queda fuera del área del certificado.", 422)
        if element["type"] == "text":
            if not isinstance(element.get("text"), str) or len(element["text"]) > 1200:
                fail("El texto de la plantilla no es válido.", 422)
            font_size = element.get("fontSize", 12)
            if isinstance(font_size, bool) or not isinstance(font_size, (int, float)) or not math.isfinite(font_size) or not 6 <= font_size <= 72:
                fail("El tamaño de letra debe estar entre 6 y 72 puntos.", 422)
            if element.get("align", "center") not in ("left", "center", "right"):
                fail("La alineación del texto no es válida.", 422)
            if not _HEX_COLOR.fullmatch(str(element.get("color", "#2b2b2e"))):
                fail("El color del texto no es válido.", 422)
        else:
            match = _IMAGE_DATA.fullmatch(str(element.get("src", "")))
            if not match:
                fail("Las imágenes de los elementos deben estar incrustadas en PNG o JPG.", 422)
            try:
                image_bytes = b64decode(match.group(2), validate=True)
            except (ValueError, Base64Error):
                fail("No se pudo leer una imagen de la plantilla.", 422)
            if not image_bytes or len(image_bytes) > 2 * 1024 * 1024:
                fail("Cada imagen de la plantilla debe pesar hasta 2 MB.", 422)
            validate_image(image_bytes, match.group(1))
    return {"orientacion": orientation, "elements": elements}


def validate_image(content, expected_format=None):
    try:
        with warnings.catch_warnings():
            warnings.simplefilter("error", Image.DecompressionBombWarning)
            with Image.open(BytesIO(content)) as image:
                expected = {"png": "PNG", "jpeg": "JPEG"}.get(expected_format)
                if image.format not in (("PNG", "JPEG") if expected is None else (expected,)):
                    raise ValueError()
                if image.width * image.height > 25_000_000 or getattr(image, "n_frames", 1) != 1:
                    raise ValueError()
                image.verify()
    except (ValueError, OSError, UnidentifiedImageError, Image.DecompressionBombError, Image.DecompressionBombWarning):
        fail("Adjunta una imagen PNG o JPG válida de hasta 25 megapíxeles.", 422)


def validate_reference(name, content):
    validate_filename(name)
    extension = name.lower().rsplit(".", 1)[-1]
    if not content or len(content) > MAX_DOCUMENT_BYTES:
        fail("El archivo de referencia debe pesar hasta 5 MB.", 422)
    if extension in ("png", "jpg", "jpeg"):
        expected = "png" if extension == "png" else "jpeg"
        validate_image(content, expected)
        return "image/png" if expected == "png" else "image/jpeg"
    if extension != "pdf" or not content.startswith(b"%PDF-"):
        fail("Usa una imagen PNG/JPG o un PDF de una sola página.", 422)
    try:
        reader = PdfReader(BytesIO(content), strict=True)
        if reader.is_encrypted or len(reader.pages) != 1:
            fail("El PDF de referencia debe tener una sola página y no estar protegido.", 422)
        box = reader.pages[0].mediabox
        if not (200 <= float(box.width) <= 3000 and 200 <= float(box.height) <= 3000):
            fail("Las dimensiones de la página PDF no son válidas.", 422)
    except (ValueError, OSError, EOFError, PdfReadError):
        fail("El PDF de referencia no se pudo leer.", 422)
    return "application/pdf"


def accessible_template(db, user, key):
    template = record(db, PlantillaCertificado, key)
    if not has_department_access(db, user, template.departamento):
        fail("No tienes acceso a esta plantilla.", 404)
    return template


@router.get("/templates")
def list_templates(db: Session = Depends(get_db), user: Usuario = Depends(get_current_user)):
    require_admin(user)
    query = select(PlantillaCertificado).options(defer(PlantillaCertificado.referencia_contenido))
    current_department = department(db, user)
    if current_department != "institucional":
        query = query.where(PlantillaCertificado.departamento == current_department)
    return [template_view(row) for row in db.scalars(query.order_by(PlantillaCertificado.nombre))]


@router.put("/templates/{key}")
def save_template(key: UUID, payload: CertificateTemplateInput, db: Session = Depends(get_db),
                  user: Usuario = Depends(get_current_user)):
    require_admin(user)
    config = validate_config(payload.configuracion)
    if not has_department_access(db, user, payload.departamento):
        fail("No puedes guardar plantillas para este departamento.", 403)
    row = db.scalar(select(PlantillaCertificado).where(PlantillaCertificado.id == key).with_for_update())
    if row:
        if row.departamento != payload.departamento:
            fail("No puedes mover una plantilla entre departamentos.", 409)
        row.nombre, row.configuracion = payload.nombre, config
    else:
        row = PlantillaCertificado(
            id=key, nombre=payload.nombre, departamento=payload.departamento,
            configuracion=config, creado_por=user.id,
        )
        db.add(row)
    db.commit()
    return template_view(row)


@router.post("/templates/{key}/reference")
def upload_reference(key: UUID, file: UploadFile = File(...),
                     db: Session = Depends(get_db), user: Usuario = Depends(get_current_user)):
    require_admin(user)
    template = accessible_template(db, user, key)
    try:
        content = file.file.read(MAX_DOCUMENT_BYTES + 1)
    finally:
        file.file.close()
    media_type = validate_reference(file.filename or "", content)
    template.referencia_nombre = file.filename
    template.referencia_mime = media_type
    template.referencia_contenido = content
    db.commit()
    return template_view(template)


@router.get("/templates/{key}/reference")
def download_reference(key: UUID, db: Session = Depends(get_db),
                       user: Usuario = Depends(get_current_user)):
    require_admin(user)
    template = db.scalar(
        select(PlantillaCertificado)
        .options(defer(PlantillaCertificado.referencia_contenido))
        .where(PlantillaCertificado.id == key)
    )
    if not template or not has_department_access(db, user, template.departamento):
        fail("Plantilla no encontrada.", 404)
    full_template = record(db, PlantillaCertificado, key)
    if not full_template.referencia_contenido:
        fail("Esta plantilla aún no tiene archivo de referencia.", 404)
    return download_response(
        full_template.referencia_contenido,
        full_template.referencia_mime,
        full_template.referencia_nombre,
    )


@router.delete("/templates/{key}/reference")
def delete_reference(key: UUID, db: Session = Depends(get_db),
                     user: Usuario = Depends(get_current_user)):
    require_admin(user)
    template = accessible_template(db, user, key)
    template.referencia_nombre = None
    template.referencia_mime = None
    template.referencia_contenido = None
    db.commit()
    return {"deleted": True}
