const v = require("./validation");
const { handler, HttpError } = require("./errors");
const { transaction } = require("./transaction");
const { sameUser } = require("./auth");
function eventWrite(operation) {
  return handler(async (req, res) => {
    const id = operation === "POST" ? null : v.integer(req.params.id, "id_evento");
    const body = req.body;
    await transaction(async execute => {
      if (id) {
        const rows = await execute("SELECT id_evento FROM eventos WHERE id_evento = ? FOR UPDATE", [id]);
        if (!rows.length) throw new HttpError(404, "Evento no encontrado.");
      }
      if (operation === "DELETE") {
        const enrolled = await execute("SELECT id_persona FROM persona_has_eventos WHERE id_evento = ?", [id]);
        if (enrolled.length) throw new HttpError(409, "El evento tiene personas inscritas. Cancela las inscripciones antes de eliminarlo.");
        await execute("DELETE FROM eventos WHERE id_evento = ?", [id]);
        return;
      }
      const duplicate = await execute("SELECT id_evento FROM eventos WHERE LOWER(TRIM(nombre_evento)) = LOWER(?) AND id_evento <> ?", [body.nombre_evento, id || 0]);
      if (duplicate.length) throw new HttpError(409, "Ya existe un evento con ese nombre.");
      if (id) {
        const totals = await execute("SELECT COUNT(*) AS total FROM persona_has_eventos WHERE id_evento = ?", [id]);
        if (Number(totals[0].total) > body.cupo) throw new HttpError(409, "El cupo no puede ser menor que el número de personas inscritas.");
      }
      const values = [body.id_usuario, body.id_tipos_eve, body.nombre_evento, body.fecha_evento, body.cupo, body.descripcion];
      if (id) await execute("UPDATE eventos SET id_usuario=?, id_tipos_eve=?, nombre_evento=?, fecha_evento=?, cupo=?, descripcion=? WHERE id_evento=?", [...values, id]);
      else await execute("INSERT INTO eventos (id_usuario, id_tipos_eve, nombre_evento, fecha_evento, cupo, descripcion) VALUES (?, ?, ?, ?, ?, ?)", values);
    });
    res.status(operation === "POST" ? 201 : 200).json({ success: true, message: operation === "DELETE" ? "Evento eliminado." : "Evento guardado correctamente." });
  });
}
const inscribirPersonaAEvento = handler(async (req, res) => {
  const id = v.integer(req.body.id_evento, "id_evento");
  const person = sameUser(req, req.body.id_persona, true);
  await transaction(async execute => {
    const events = await execute("SELECT cupo, DATE_FORMAT(fecha_evento, '%Y-%m-%d') AS fecha FROM eventos WHERE id_evento = ? FOR UPDATE", [id]);
    if (!events.length) throw new HttpError(404, "Evento no encontrado.");
    if (events[0].fecha < v.today()) throw new HttpError(409, "No puedes inscribirte en un evento que ya pasó.");
    const duplicate = await execute("SELECT id_persona FROM persona_has_eventos WHERE id_evento = ? AND id_persona = ?", [id, person]);
    if (duplicate.length) throw new HttpError(409, "Ya estás inscrito en este evento.");
    const totals = await execute("SELECT COUNT(*) AS total FROM persona_has_eventos WHERE id_evento = ?", [id]);
    if (Number(totals[0].total) >= Number(events[0].cupo)) throw new HttpError(409, "El evento ya no tiene lugares disponibles.");
    await execute("INSERT INTO persona_has_eventos (id_evento, id_persona) VALUES (?, ?)", [id, person]);
  });
  res.status(201).json({ success: true, message: "Inscripción registrada." });
});
const cancelarInscripcionAEvento = handler(async (req, res) => {
  const id = v.integer(req.body.id_evento, "id_evento");
  const person = sameUser(req, req.body.id_persona, true);
  await transaction(async execute => {
    const events = await execute("SELECT id_evento FROM eventos WHERE id_evento = ? FOR UPDATE", [id]);
    if (!events.length) throw new HttpError(404, "Evento no encontrado.");
    const result = await execute("DELETE FROM persona_has_eventos WHERE id_evento = ? AND id_persona = ?", [id, person]);
    if (!result.affectedRows) throw new HttpError(404, "No existe esa inscripción.");
  });
  res.json({ success: true, message: "Inscripción cancelada." });
});
module.exports = { crearEvento: eventWrite("POST"), actualizarEvento: eventWrite("PUT"), eliminarEvento: eventWrite("DELETE"), inscribirPersonaAEvento, cancelarInscripcionAEvento };
