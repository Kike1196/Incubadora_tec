const v = require("./validation");
const { HttpError } = require("./errors");
const { query } = require("../config/database");
const { transaction } = require("./transaction");
const { hashPassword } = require("./passwords");
async function accountData(body, registration, creating) {
  v.shape(body, [...v.personFields, ...(registration ? ["password", "especialidad"] : ["contrasena", "id_rol", "id_especialidad"])]);
  const catalogs = {};
  if (!registration) {
    for (const [field, defaults] of [["estado_civil", v.civil], ["genero", v.genders], ["jornada", v.shifts]]) {
      const rows = await query(`SELECT DISTINCT ${field} AS value FROM persona WHERE ${field} IS NOT NULL AND ${field} <> ''`);
      catalogs[field] = [...new Set([...defaults, ...rows.map(row => row.value)])];
    }
  }
  const data = v.person(body, catalogs);
  if (registration) {
    for (const field of ["telefono", "fecha_nacimiento", "rfc", "curp", "estado_civil", "genero", "colonia", "cp", "calle", "no_control"]) v.text(body[field], field, 150);
    v.integer(body.dependientes_eco, "dependientes_eco", 0);
    if (data.ingresos === null) v.invalid("ingresos", "Los ingresos son obligatorios.");
    if (data.ingresos > 1000000) v.invalid("ingresos", "El registro admite ingresos de hasta 1,000,000.");
    if (data.fecha_nacimiento < "1950-01-01") v.invalid("fecha_nacimiento", "Selecciona una fecha de nacimiento a partir de 1950.");
    if (!/^\d{8,10}$/.test(data.no_control)) v.invalid("no_control", "El número de control debe contener entre 8 y 10 dígitos.");
  }
  data.id_especialidad = v.integer(registration ? body.especialidad : body.id_especialidad, "id_especialidad", 1, 2147483647, !registration);
  if (data.id_especialidad && !(await query("SELECT id_especialidad FROM especialidad WHERE id_especialidad = ?", [data.id_especialidad])).length) v.invalid("id_especialidad", "La especialidad seleccionada no existe.");
  if (registration) {
    const roles = await query("SELECT id_rol FROM rol WHERE nombre_rol = 'Emprendedor'");
    if (roles.length !== 1) throw new HttpError(500, "No se pudo completar el registro.");
    data.id_rol = roles[0].id_rol;
  } else {
    data.id_rol = v.integer(body.id_rol, "id_rol");
    if (!(await query("SELECT id_rol FROM rol WHERE id_rol = ?", [data.id_rol])).length) v.invalid("id_rol", "El rol seleccionado no existe.");
  }
  const field = registration ? "password" : "contrasena";
  if (creating || (body[field] !== undefined && body[field] !== "" && body[field] !== null)) data.contrasena = await hashPassword(v.password(body[field], field));
  return data;
}
async function saveAccount(data, id, actor) {
  return transaction(async execute => {
    if (id && !(await execute("SELECT id_persona FROM persona WHERE id_persona = ? FOR UPDATE", [id])).length) throw new HttpError(404, "Usuario no encontrado.");
    if (actor && actor.nombre_rol !== "Administrador") {
      const roles = await execute("SELECT nombre_rol FROM rol WHERE id_rol = ?", [data.id_rol]);
      const current = id ? await execute("SELECT r.nombre_rol FROM usuarios u JOIN rol r ON r.id_rol = u.id_rol WHERE u.id_persona = ?", [id]) : [];
      if (roles[0].nombre_rol === "Administrador" || current[0]?.nombre_rol === "Administrador") throw new HttpError(403, "Solo un administrador puede gestionar cuentas administradoras.");
    }
    const duplicate = await execute("SELECT id_persona FROM persona WHERE LOWER(TRIM(correo)) = ? AND id_persona <> ?", [data.correo, id || 0]);
    if (duplicate.length) throw new HttpError(409, "El correo ya está registrado.", "correo");
    const fields = ["id_especialidad", "id_rol", ...v.personFields];
    const values = fields.map(field => data[field]);
    if (id) {
      await execute(`UPDATE persona SET ${fields.map(field => `${field}=?`).join(",")} WHERE id_persona=?`, [...values, id]);
      await execute(`UPDATE usuarios SET id_rol=?, id_especialidad=?${data.contrasena ? ", contrasena=?" : ""} WHERE id_persona=?`, [data.id_rol, data.id_especialidad, ...(data.contrasena ? [data.contrasena] : []), id]);
      await execute("DELETE FROM sesiones WHERE id_usuario IN (SELECT id_usuario FROM usuarios WHERE id_persona = ?)", [id]);
    } else {
      id = (await execute(`INSERT INTO persona (${fields.join(",")}) VALUES (${fields.map(() => "?").join(",")})`, values)).insertId;
      await execute("INSERT INTO usuarios (id_persona, id_rol, id_especialidad, contrasena) VALUES (?, ?, ?, ?)", [id, data.id_rol, data.id_especialidad, data.contrasena]);
    }
    return id;
  });
}
module.exports = { accountData, saveAccount };
