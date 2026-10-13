const writes = require("../lib/event-writes");
const { sendError } = require("../lib/errors");
const { query } = require("../config/database");

// ==========================================
//  1. GESTIÓN DE EVENTOS (CRUD)
// ==========================================

exports.crearEvento = writes.crearEvento;

exports.actualizarEvento = writes.actualizarEvento;

exports.eliminarEvento = writes.eliminarEvento;

exports.obtenerEventos = async (req, res) => {
  try {
    const sql = `
      SELECT e.*, CONCAT_WS(' ', p.nombre, p.apellido) AS nombre_encargado, t.nombre_tipo_eve AS nombre_tipo,
      (SELECT COUNT(*) FROM persona_has_eventos phe WHERE phe.id_evento = e.id_evento) AS inscritos
      FROM eventos e
      LEFT JOIN usuarios u ON e.id_usuario = u.id_usuario
      LEFT JOIN persona p ON u.id_persona = p.id_persona
      LEFT JOIN tipos_eventos t ON e.id_tipos_eve = t.id_tipos_eve
      ORDER BY e.fecha_evento DESC
    `;
    const eventos = await query(sql);
    res.json(eventos);
  } catch (e) {  sendError(res, e); }
};

exports.buscarEventoPorNombre = async (req, res) => {
  try {
    const { nombre } = req.query;
    const sql = `SELECT e.* FROM eventos e WHERE e.nombre_evento LIKE ? ORDER BY e.fecha_evento DESC`;
    const eventos = await query(sql, [`%${nombre}%`]);
    res.json(eventos);
  } catch (e) {  sendError(res, e); }
};

exports.obtenerEventoPorId = async (req, res) => {
  try {
    const { id } = req.params;
    const eventos = await query("SELECT * FROM eventos WHERE id_evento = ?", [id]);
    if (!eventos.length) return res.status(404).json({ success: false });
    res.json(eventos[0]);
  } catch (e) {  sendError(res, e); }
};

exports.obtenerCoordinadores = async (req, res) => {
  try {
    const sql = `SELECT u.id_usuario, p.id_persona, CONCAT_WS(' ', p.nombre, p.apellido) AS nombre FROM usuarios u LEFT JOIN persona p ON u.id_persona = p.id_persona JOIN rol r ON r.id_rol = u.id_rol WHERE r.nombre_rol = 'Coordinador' ORDER BY p.nombre`;
    const coordinadores = await query(sql);
    res.json(coordinadores);
  } catch (e) {  sendError(res, e); }
};

// ==========================================
//  2. INSCRIPCIONES
// ==========================================

exports.inscribirPersonaAEvento = writes.inscribirPersonaAEvento;

exports.obtenerEventosPorPersona = async (req, res) => {
    const { id_persona } = req.params;
    try {
        const sql = `SELECT e.id_evento, e.nombre_evento, e.fecha_evento, e.descripcion, t.nombre_tipo_eve FROM persona_has_eventos phe JOIN eventos e ON phe.id_evento = e.id_evento LEFT JOIN tipos_eventos t ON e.id_tipos_eve = t.id_tipos_eve WHERE phe.id_persona = ? ORDER BY e.fecha_evento DESC`;
        const misEventos = await query(sql, [id_persona]);
        res.json(misEventos);
    } catch (e) {  sendError(res, e); }
};

// --- 3. LISTA DE ALUMNOS (Para esta pantalla) ---
exports.obtenerInscritosPorEvento = async (req, res) => {
    const { id_evento } = req.params;
    try {
        const sql = `
            SELECT p.id_persona, p.nombre, p.apellido, p.correo, p.no_control
            FROM persona_has_eventos phe
            INNER JOIN persona p ON phe.id_persona = p.id_persona
            WHERE phe.id_evento = ?
            ORDER BY p.apellido ASC, p.nombre ASC
        `;
        const inscritos = await query(sql, [id_evento]);
        res.json(inscritos);
    } catch (e) {  sendError(res, e); }
};

exports.cancelarInscripcionAEvento = writes.cancelarInscripcionAEvento;