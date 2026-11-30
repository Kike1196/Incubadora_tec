"""Validación del registro simplificado y de los formatos históricos."""
import base64
import binascii
import json
import re
from datetime import date, time
from decimal import Decimal, InvalidOperation
from pathlib import Path
from fastapi import HTTPException
from app.document_validation import validate_filename, validate_annex
from app.schemas.validation import valid_text

SPEC = json.loads(Path(__file__).with_name("registration_fields.json").read_text(encoding="utf-8"))
CATEGORIES = ("convencionales", "discapacitados", "indigenas", "mujeres", "hombres", "total")
SIMPLIFIED_FORMAT = SPEC["simplified_form"]["format"]
SIMPLIFIED_FIELDS = {
    field["key"]: field
    for section in SPEC["simplified_form"]["sections"]
    for field in section["fields"]
}


def invalid(message):
    raise HTTPException(422, message)


def participants(data):
    try:
        count = int(data.get("identificacion.numero_solicitantes") or "1")
    except ValueError:
        invalid("Indica un número entero de solicitantes.")
    if not 1 <= count <= 20:
        invalid("El número de solicitantes debe estar entre 1 y 20.")
    return ["principal"] + [f"socio_{i}" for i in range(1, count)]


def fields(data, administrative=False):
    if not administrative and data.get("registro.formato") == SIMPLIFIED_FORMAT:
        yield "registro.formato", dict(label="Formato de registro", type="select", required=False,
                                        options=[SIMPLIFIED_FORMAT])
        yield from SIMPLIFIED_FIELDS.items()
    for section in SPEC["sections"]:
        if section["admin"] != administrative:
            continue
        prefixes = participants(data)[1:] if section["id"] == "socio" else [section["id"]]
        for prefix in prefixes:
            for field in section["fields"]:
                yield f"{prefix}.{field['key']}", field
    if not administrative:
        for row in ("actuales", "generar", "total"):
            for col in CATEGORIES:
                yield f"empleos.{row}.{col}", dict(label=f"Empleos {row}: {col}", type="number", required=True)
    else:
        control = next(section for section in SPEC['sections'] if section['id'] == 'control')
        for block in range(1, 7):
            for field in control['fields']:
                if field['key'] != 'comentarios':
                    yield f"control.bloque_{block}.{field['key']}", field
        for person in participants(data):
            for doc in SPEC["documents"]:
                yield f"revision.{person}.{doc['key']}", dict(label="Revisó: " + doc["label"], type="text", required=False)
            yield f"revision.{person}.formulario", dict(label="Revisó: formulario de registro", type="text", required=False)


def validate_data(data, complete=False, administrative=False, participant_data=None):
    simplified = not administrative and data.get("registro.formato") == SIMPLIFIED_FORMAT
    allowed = dict(fields(participant_data if participant_data is not None else data, administrative))
    if any(key not in allowed for key in data):
        invalid("El formato contiene campos no reconocidos.")
    clean = {}
    for key, field in allowed.items():
        value = data.get(key, "").strip()
        try:
            valid_text(value)
        except ValueError:
            invalid(f"Caracteres no válidos: {field['label']}.")
        if len(value) > field.get("maxLength", 5000 if field["type"] == "textarea" else 300):
            invalid(f"Texto demasiado largo: {field['label']}.")
        is_simplified_field = key == "registro.formato" or key in SIMPLIFIED_FIELDS
        if complete and field.get("required") and not value and (simplified == is_simplified_field):
            invalid(f"Completa: {field['label']}.")
        if value:
            kind = field["type"]
            if kind == "select" and value not in field["options"]:
                invalid(f"Selecciona una opción válida: {field['label']}.")
            if kind == "checkboxes":
                try:
                    choices = json.loads(value)
                except (TypeError, json.JSONDecodeError):
                    invalid(f"Selecciona opciones válidas: {field['label']}.")
                if not isinstance(choices, list) or any(choice not in field["options"] for choice in choices) or len(choices) != len(set(choices)):
                    invalid(f"Selecciona opciones válidas: {field['label']}.")
            if kind == "email" and not re.fullmatch(r"[^\s@]+@[^\s@]+\.[^\s@]+", value):
                invalid(f"Correo no válido: {field['label']}.")
            if kind in ("date", "time"):
                try:
                    parsed = (date if kind == "date" else time).fromisoformat(value)
                    if kind == "date" and (len(value) != 10 or key.endswith(".nacimiento") and parsed > date.today()):
                        raise ValueError()
                    if kind == "time" and (parsed.tzinfo or parsed.second or parsed.microsecond):
                        raise ValueError()
                except ValueError:
                    invalid(f"Fecha u hora no válida: {field['label']}.")
            if kind == "number":
                try:
                    number = Decimal(value)
                    if not number.is_finite() or number < 0 or number > 1_000_000_000:
                        raise ValueError()
                    if "ingreso" not in key and number != number.to_integral_value():
                        raise ValueError()
                    if "ingreso" in key and number != number.quantize(Decimal("0.01")):
                        raise ValueError()
                except (InvalidOperation, ValueError):
                    invalid(f"Cantidad no válida: {field['label']}.")
            if key == "empresa.nombre" and len(value) > 160:
                invalid("El nombre del proyecto admite hasta 160 caracteres.")
            if key.endswith(".especialidad") and len(value) > 160:
                invalid("La especialidad admite hasta 160 caracteres.")
            if kind == "tel" and not re.fullmatch(r"[0-9+ ()-]{10,20}", value):
                prefix = key.split(".")[0]
                owner = ("Solicitante principal" if prefix == "principal" else
                         f"Socio {prefix.removeprefix('socio_')}" if prefix.startswith("socio_") else
                         next((section["title"] for section in SPEC["sections"] if section["id"] == prefix), "Datos del participante"))
                invalid(f"{owner} — {field['label']}: usa entre 10 y 20 caracteres: números, espacios, +, paréntesis o guiones. Ejemplo: 8441234567. Si no tienes este teléfono, deja el campo vacío.")
            if key.endswith(".cp") and not re.fullmatch(r"\d{5}", value):
                invalid("El código postal debe contener cinco dígitos.")
        clean[key] = value
    if complete and not administrative and simplified:
        team = clean.get("participante.equipo", "")
        members = clean.get("participante.integrantes", "")
        if team == "Sí" and (not members or Decimal(members) < 1):
            invalid("Indica el número de integrantes que participan en tu equipo.")
        if team == "No" and members:
            invalid("Deja vacío el número de integrantes si participas sin equipo.")
        if clean.get("proyecto.giro") == "Otro" and clean.get("proyecto.giro_otro"):
            clean["proyecto.giro_otro"] = clean["proyecto.giro_otro"].strip()
    elif complete and not administrative:
        for col in CATEGORIES:
            if Decimal(clean[f"empleos.total.{col}"]) != Decimal(clean[f"empleos.actuales.{col}"]) + Decimal(clean[f"empleos.generar.{col}"]):
                invalid("El total de puestos debe corresponder a actuales más puestos por generar.")
        for person in participants(clean):
            total = clean.get(f"{person}.dependientes_total", "")
            if total and Decimal(total) != Decimal(clean.get(f"{person}.dependientes_consanguineos") or "0") + Decimal(clean.get(f"{person}.dependientes_otros") or "0"):
                invalid("El total de dependientes debe corresponder a consanguíneos más otros.")
            if clean.get(f"{person}.discapacidad") == "Sí" and not clean.get(f"{person}.especifique"):
                invalid("Especifica la capacidad diferente del solicitante correspondiente.")
        if len(participants(clean)) > 1 and clean.get("descripcion.motivacion_socio") not in ("Necesidad", "Oportunidad", "Ambas"):
            invalid("Completa la motivación del socio.")
    return {key: clean[key] for key in data} if administrative or simplified else clean


def merge_files(data, existing, changes, complete=False):
    if data.get("registro.formato") == SIMPLIFIED_FORMAT:
        if changes:
            invalid("El registro simplificado no admite anexos.")
        return dict(existing)
    allowed = {f"{person}.{doc['key']}" for person in participants(data) for doc in SPEC["documents"]}
    result = {key: value for key, value in existing.items() if key in allowed}
    for key, item in changes.items():
        if key not in allowed:
            invalid("Anexo no reconocido.")
        if item is None:
            result.pop(key, None)
            continue
        name, raw = item.get("name"), item.get("data")
        validate_filename(name)
        if not isinstance(name, str) or not 1 <= len(name) <= 240 or not isinstance(raw, str) or len(raw) > 3_000_000:
            invalid("Anexo no válido. Máximo 2 MB por archivo.")
        try:
            content = base64.b64decode(raw.split(",")[-1], validate=True)
        except (ValueError, binascii.Error):
            invalid("No se pudo leer el anexo.")
        extension = name.lower().rsplit(".", 1)[-1]
        types = {"pdf": (b"%PDF-", "application/pdf"), "png": (b"\x89PNG\r\n\x1a\n", "image/png"), "jpg": (b"\xff\xd8\xff", "image/jpeg"), "jpeg": (b"\xff\xd8\xff", "image/jpeg")}
        if extension not in types or not content.startswith(types[extension][0]) or not 0 < len(content) <= 2 * 1024 * 1024:
            invalid("Adjunta un PDF, PNG o JPG válido de hasta 2 MB.")
        validate_annex(extension, content)
        result[key] = dict(name=name, data=base64.b64encode(content).decode(), tipo=types[extension][1], size=len(content))
    if sum(item.get("size", len(item.get("data", "")) * 3 // 4) for item in result.values()) > 20 * 1024 * 1024:
        invalid("Los anexos del registro no deben superar 20 MB en conjunto.")
    if complete and allowed - result.keys():
        invalid("Adjunta los requisitos de ingreso del responsable y de cada socio.")
    return result
