const { HttpError } = require("./errors");

function invalid(field, message) { throw new HttpError(400, message, field); }
function text(value, field, max, required = true) {
  if (value === undefined || value === null || value === "") {
    if (required) invalid(field, `El campo ${field} es obligatorio.`);
    return null;
  }
  if (typeof value !== "string") invalid(field, `El campo ${field} debe ser texto.`);
  const result = value.trim();
  if (!result) {
    if (required) invalid(field, `El campo ${field} no puede contener solamente espacios.`);
    return null;
  }
  if ([...result].length > max || /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/u.test(result)) {
    invalid(field, `El campo ${field} admite hasta ${max} caracteres y no admite caracteres de control.`);
  }
  return result;
}
function integer(value, field, min = 1, max = 2147483647, optional = false) {
  if (optional && (value === undefined || value === null || value === "")) return null;
  // Accept canonical decimal strings from existing HTML selectors, never booleans/arrays/exponents.
  if (typeof value === "string" && /^(0|[1-9]\d*)$/.test(value)) value = Number(value);
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value < min || value > max) {
    invalid(field, `El campo ${field} debe ser un entero entre ${min} y ${max}.`);
  }
  return value;
}
function money(value, field) {
  if (value === undefined || value === null || value === "") return null;
  if (!(["string", "number"].includes(typeof value)) || !/^\d{1,8}(\.\d{1,2})?$/.test(String(value))) {
    invalid(field, `El campo ${field} debe ser un importe positivo con hasta dos decimales.`);
  }
  return Number(value);
}
function email(value) {
  const result = text(value, "correo", 150).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/u.test(result)) invalid("correo", "El correo electrónico no tiene un formato válido.");
  return result;
}
function password(value, field = "password", creating = true) {
  if (typeof value !== "string" || value.length < (creating ? 8 : 1) || value.length > 128 || !value.trim()) {
    invalid(field, `La contraseña debe contener entre ${creating ? 8 : 1} y 128 caracteres.`);
  }
  return value; // Passwords must never be trimmed or normalized.
}
function date(value, field, optional = false) {
  if (optional && (value === undefined || value === null || value === "")) return null;
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) invalid(field, `El campo ${field} debe ser una fecha YYYY-MM-DD.`);
  const [year, month, day] = value.split("-").map(Number);
  const parsed = new Date(`${value}T12:00:00Z`);
  if (year < 1000 || year > 9999 || !Number.isFinite(parsed.getTime()) || parsed.getUTCFullYear() !== year || parsed.getUTCMonth() + 1 !== month || parsed.getUTCDate() !== day) {
    invalid(field, `El campo ${field} contiene una fecha inexistente.`);
  }
  return value;
}
function today() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Mexico_City", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
}
function time(value, field) {
  if (typeof value !== "string" || !/^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/.test(value)) invalid(field, `El campo ${field} debe contener una hora válida.`);
  return value.length === 5 ? `${value}:00` : value;
}
function choice(value, field, values, optional = false) {
  if (optional && (value === undefined || value === null || value === "")) return null;
  if (!values.includes(value)) invalid(field, `El valor de ${field} no está permitido.`);
  return value;
}
function shape(body, fields) {
  if (!body || typeof body !== "object" || Array.isArray(body)) invalid("body", "La solicitud debe contener un objeto JSON.");
  for (const key of Object.keys(body)) if (!fields.includes(key)) invalid(key, `El campo ${key} no se puede enviar en esta operación.`);
}
const civil = ["Soltero", "Casado", "Divorciado", "Viudo"];
const genders = ["Masculino", "Femenino", "Otro"];
const shifts = ["Completa", "Media"];
const projectStates = ["Pendiente", "Aprobado", "Rechazado", "En curso", "Finalizado"];
const taskStates = ["Pendiente", "En curso", "Completado"];
const days = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];
const personFields = ["nombre", "apellido", "telefono", "fecha_nacimiento", "correo", "ingresos", "dependientes_eco", "rfc", "curp", "estado_civil", "genero", "colonia", "cp", "calle", "jornada", "no_control"];
function person(body, catalogs = {}) {
  const result = {};
  for (const field of ["nombre", "apellido"]) {
    result[field] = text(body[field], field, 100).replace(/\s+/gu, " ");
    if (!/^[\p{L}\p{M}]+(?:[\s'’\-][\p{L}\p{M}]+)*$/u.test(result[field])) invalid(field, `El campo ${field} admite letras, espacios, apóstrofes y guiones.`);
  }
  result.correo = email(body.correo);
  result.telefono = text(body.telefono, "telefono", 20, false);
  if (result.telefono && (!/^\+?[\d ()-]+$/.test(result.telefono) || result.telefono.replace(/\D/g, "").length < 10)) invalid("telefono", "El teléfono debe contener entre 10 y 20 caracteres y no admite letras.");
  result.fecha_nacimiento = date(body.fecha_nacimiento, "fecha_nacimiento", true);
  if (result.fecha_nacimiento && result.fecha_nacimiento > today()) invalid("fecha_nacimiento", "La fecha de nacimiento no puede ser futura.");
  result.ingresos = money(body.ingresos, "ingresos");
  result.dependientes_eco = integer(body.dependientes_eco, "dependientes_eco", 0, 2147483647, true);
  for (const [field, max] of [["rfc", 13], ["curp", 18], ["colonia", 100], ["cp", 10], ["calle", 150], ["no_control", 20]]) result[field] = text(body[field], field, max, false);
  for (const field of ["rfc", "curp"]) if (result[field]) result[field] = result[field].toUpperCase();
  if (result.rfc && !/^[A-ZÑ&]{3,4}\d{6}[A-Z0-9]{3}$/.test(result.rfc)) invalid("rfc", "El RFC no tiene un formato válido.");
  if (result.curp && !/^[A-Z][AEIOUX][A-Z]{2}\d{6}[HM][A-Z]{5}[A-Z0-9]\d$/.test(result.curp)) invalid("curp", "La CURP no tiene un formato válido.");
  for (const field of ["rfc", "curp"]) {
    if (!result[field]) continue;
    const digits = field === "rfc" ? result[field].slice(-9, -3) : result[field].slice(4, 10);
    const year = Number(digits.slice(0, 2));
    const century = year <= Number(today().slice(2, 4)) ? 2000 : 1900;
    date(`${century + year}-${digits.slice(2, 4)}-${digits.slice(4, 6)}`, field);
  }
  if (result.cp && !/^\d{5}$/.test(result.cp)) invalid("cp", "El código postal debe contener cinco dígitos.");
  result.estado_civil = choice(body.estado_civil, "estado_civil", catalogs.estado_civil || civil, true);
  result.genero = choice(body.genero, "genero", catalogs.genero || genders, true);
  result.jornada = choice(body.jornada, "jornada", catalogs.jornada || shifts, true);
  return result;
}
module.exports = { invalid, text, integer, money, email, password, date, today, time, choice, shape, person, personFields, civil, genders, shifts, projectStates, taskStates, days };
