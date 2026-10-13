const v = require("./validation");
const { handler, HttpError } = require("./errors");
const { transaction } = require("./transaction");
const { sameUser } = require("./auth");
async function lockTutors(execute, ids) {
  for (const id of [...new Set(ids)].sort((a, b) => a - b)) {
    const rows = await execute("SELECT u.id_usuario, r.nombre_rol FROM usuarios u JOIN rol r ON r.id_rol = u.id_rol WHERE u.id_usuario = ? FOR UPDATE", [id]);
    if (!rows.length || rows[0].nombre_rol !== "Coordinador") v.invalid("id_tutor", "Selecciona un coordinador existente.");
  }
}
function range(body) {
  const start = v.time(body.hora_inicio, "hora_inicio");
  const end = v.time(body.hora_fin, "hora_fin");
  if (end <= start) v.invalid("hora_fin", "La hora final debe ser posterior a la inicial.");
  return [start, end];
}
async function availabilityTarget(execute, body) {
  if (body.id_disponibilidad) {
    const id = v.integer(body.id_disponibilidad, "id_disponibilidad");
    const rows = await execute("SELECT * FROM disponibilidad_tuto WHERE id_disponibilidad = ? FOR UPDATE", [id]);
    if (!rows.length) throw new HttpError(404, "Disponibilidad no encontrada.");
    if (Number(rows[0].id_usuario) !== body.id_usuario || rows[0].dia !== body.dia) throw new HttpError(409, "La disponibilidad no coincide con el tutor y el día.");
    return rows[0];
  }
  // Legacy UI identifies by tutor/day. Never silently update or delete multiple ranges.
  const rows = await execute("SELECT * FROM disponibilidad_tuto WHERE id_usuario = ? AND dia = ? FOR UPDATE", [body.id_usuario, body.dia]);
  if (!rows.length) throw new HttpError(404, "Disponibilidad no encontrada.");
  if (rows.length !== 1) throw new HttpError(409, "Selecciona un rango específico de disponibilidad.");
  return rows[0];
}
function availability(operation) {
  return handler(async (req, res) => {
    v.shape(req.body, ["id_disponibilidad", "id_usuario", "dia", "hora_inicio", "hora_fin"]);
    const body = { ...req.body, id_usuario: v.integer(req.body.id_usuario, "id_usuario"), dia: v.choice(req.body.dia, "dia", v.days) };
    const hours = operation === "DELETE" ? [] : range(body);
    await transaction(async execute => {
      await lockTutors(execute, [body.id_usuario]);
      const current = operation === "POST" ? null : await availabilityTarget(execute, body);
      if (operation !== "DELETE") {
        const overlap = await execute("SELECT id_disponibilidad FROM disponibilidad_tuto WHERE id_usuario = ? AND dia = ? AND id_disponibilidad <> ? AND hora_inicio < ? AND hora_fin > ? FOR UPDATE", [body.id_usuario, body.dia, current?.id_disponibilidad || 0, hours[1], hours[0]]);
        if (overlap.length) throw new HttpError(409, "El rango se solapa con otra disponibilidad.");
      }
      if (operation === "POST") await execute("INSERT INTO disponibilidad_tuto (id_usuario, dia, hora_inicio, hora_fin) VALUES (?, ?, ?, ?)", [body.id_usuario, body.dia, ...hours]);
      if (operation === "PUT") await execute("UPDATE disponibilidad_tuto SET hora_inicio = ?, hora_fin = ? WHERE id_disponibilidad = ?", [...hours, current.id_disponibilidad]);
      if (operation === "DELETE") await execute("DELETE FROM disponibilidad_tuto WHERE id_disponibilidad = ?", [current.id_disponibilidad]);
    });
    res.status(operation === "POST" ? 201 : 200).json({ success: true, mensaje: operation === "DELETE" ? "Disponibilidad eliminada." : "Disponibilidad guardada." });
  });
}
function tutoring(operation) {
  return handler(async (req, res) => {
    v.shape(req.body, operation === "DELETE" ? ["id_tutoria"] : ["id_tutoria", "id_usuario", "id_tutor", "id_proyecto", "fecha", "hora_inicio", "hora_fin"]);
    const body = req.body;
    const id = operation === "POST" ? null : v.integer(body.id_tutoria, "id_tutoria");
    let hours;
    if (operation !== "DELETE") {
      body.id_usuario = sameUser(req, body.id_usuario);
      body.id_tutor = v.integer(body.id_tutor, "id_tutor");
      body.id_proyecto = v.integer(body.id_proyecto, "id_proyecto");
      body.fecha = v.date(body.fecha, "fecha");
      hours = range(body);
      if (body.fecha < v.today()) v.invalid("fecha", "No puedes programar una tutoría en una fecha pasada.");
    }
    await transaction(async execute => {
      let current;
      if (id) {
        const rows = await execute("SELECT * FROM tutoria WHERE id_tutoria = ?", [id]);
        if (!rows.length) throw new HttpError(404, "Tutoría no encontrada.");
        current = rows[0];
        sameUser(req, current.id_usuario);
      }
      await lockTutors(execute, [current?.id_tutor, body.id_tutor].filter(Boolean));
      if (id) {
        const rows = await execute("SELECT * FROM tutoria WHERE id_tutoria = ? FOR UPDATE", [id]);
        if (!rows.length) throw new HttpError(404, "Tutoría no encontrada.");
        sameUser(req, rows[0].id_usuario);
        if (Number(rows[0].id_tutor) !== Number(current.id_tutor)) throw new HttpError(409, "La tutoría cambió. Recarga la lista.");
      }
      if (operation === "DELETE") {
        await execute("DELETE FROM tutoria WHERE id_tutoria = ?", [id]);
        return;
      }
      const projects = await execute("SELECT id_usuario FROM proyecto WHERE id_proyecto = ?", [body.id_proyecto]);
      if (!projects.length) throw new HttpError(404, "Proyecto no encontrado.");
      if (Number(projects[0].id_usuario) !== body.id_usuario) v.invalid("id_proyecto", "El proyecto no pertenece al emprendedor seleccionado.");
      const people = await execute("SELECT r.nombre_rol FROM usuarios u JOIN rol r ON r.id_rol = u.id_rol WHERE u.id_usuario = ? FOR UPDATE", [body.id_usuario]);
      if (!people.length || people[0].nombre_rol !== "Emprendedor") v.invalid("id_usuario", "Selecciona un emprendedor existente.");
      const day = v.days[new Date(`${body.fecha}T12:00:00Z`).getUTCDay()];
      const available = await execute("SELECT id_disponibilidad FROM disponibilidad_tuto WHERE id_usuario = ? AND dia = ? AND hora_inicio <= ? AND hora_fin >= ? FOR UPDATE", [body.id_tutor, day, ...hours]);
      if (!available.length) throw new HttpError(409, "El tutor no tiene disponibilidad en ese rango.");
      const overlap = await execute("SELECT id_tutoria FROM tutoria WHERE (id_tutor = ? OR id_usuario = ?) AND fecha = ? AND id_tutoria <> ? AND hora_inicio < ? AND hora_fin > ? FOR UPDATE", [body.id_tutor, body.id_usuario, body.fecha, id || 0, hours[1], hours[0]]);
      if (overlap.length) throw new HttpError(409, "El tutor o el emprendedor ya tiene una tutoría en ese horario.");
      const values = [body.id_usuario, body.id_tutor, body.id_proyecto, body.fecha, ...hours];
      if (operation === "POST") await execute("INSERT INTO tutoria (id_usuario, id_tutor, id_proyecto, fecha, hora_inicio, hora_fin) VALUES (?, ?, ?, ?, ?, ?)", values);
      else await execute("UPDATE tutoria SET id_usuario=?, id_tutor=?, id_proyecto=?, fecha=?, hora_inicio=?, hora_fin=? WHERE id_tutoria=?", [...values, id]);
    });
    res.status(operation === "POST" ? 201 : 200).json({ success: true, mensaje: operation === "DELETE" ? "Tutoría cancelada." : "Tutoría guardada correctamente." });
  });
}
module.exports = {
  insertarDisponibilidad: availability("POST"), actualizarDisponibilidad: availability("PUT"), eliminarDisponibilidad: availability("DELETE"),
  registrarTutoria: tutoring("POST"), actualizarTutoria: tutoring("PUT"), eliminarTutoria: tutoring("DELETE")
};
