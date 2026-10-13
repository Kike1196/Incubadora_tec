const writes = require("../lib/tutoring");
const { sendError } = require("../lib/errors");
const { query } = require("../config/database");

const obtenerTutores = async (req, res) => {
    try {
        const sql = `
            SELECT
                u.id_usuario,
                CONCAT(p.nombre, ' ', p.apellido) AS nombre_completo
            FROM usuarios u
            JOIN persona p ON u.id_persona = p.id_persona
            JOIN rol r ON u.id_rol = r.id_rol
            WHERE r.nombre_rol = 'Coordinador';
        `;
        const data = await query(sql);
        res.json(data);
    } catch (error) {

        sendError(res, error);
    }
};

// Obtener disponibilidad (ahora devuelve hora_inicio y hora_fin)
const obtenerDisponibilidad = async (req, res) => {
    try {
        const sql = `
            SELECT id_disponibilidad, id_usuario, dia, hora_inicio, hora_fin
            FROM disponibilidad_tuto;
        `;
        const data = await query(sql);
        res.json(data);
    } catch (error) {

        sendError(res, error);
    }
};

// Insertar disponibilidad (valida formato y solapamientos)
const insertarDisponibilidad = writes.insertarDisponibilidad;

// ACTUALIZAR disponibilidad (valida solapamientos excluyendo el propio registro si id_disponibilidad se envía)
const actualizarDisponibilidad = writes.actualizarDisponibilidad;

// ELIMINAR disponibilidad
const eliminarDisponibilidad = writes.eliminarDisponibilidad;

const obtenerEmprendedores = async (req, res) => {
    try {
        const sql = `
            SELECT
                u.id_usuario,
                CONCAT(p.nombre, ' ', p.apellido) AS nombre_completo
            FROM usuarios u
            JOIN persona p ON u.id_persona = p.id_persona
            JOIN rol r ON u.id_rol = r.id_rol
            WHERE r.nombre_rol = 'Emprendedor';
        `;
        const data = await query(sql);
        res.json(data);
    } catch (error) {

        sendError(res, error);
    }
};

const obtenerProyectos = async (req, res) => {
    try {
        const { id_emprendedor } = req.params;
        const sql = `
            SELECT id_proyecto, nombre_proyecto
            FROM proyecto
            WHERE id_usuario = ?
        `;
        const data = await query(sql, [id_emprendedor]);
        res.json(data);
    } catch (error) {

        sendError(res, error);
    }
};

/* =========================
   REGISTRAR TUTORÍA (ahora con rango)
   NOTA: se valida solapamiento con otras tutorías del mismo tutor en la misma fecha.
========================= */
const registrarTutoria = writes.registrarTutoria;

/* =========================
    ACTUALIZAR TUTORÍA (validación de solapamiento excluyendo la propia)
========================= */
const actualizarTutoria = writes.actualizarTutoria;

/* =========================
    ELIMINAR TUTORÍA
========================= */
const eliminarTutoria = writes.eliminarTutoria;

/* =========================
    OBTENER TODAS LAS TUTORÍAS (incluye rango)
========================= */
const obtenerTodasTutorias = async (req, res) => {
    try {
        const sql = `
            SELECT
                t.id_tutoria,
                t.id_usuario,
                t.id_tutor,
                t.id_proyecto,
                t.fecha,
                t.hora_inicio,
                t.hora_fin,
                CONCAT(pe.nombre, ' ', pe.apellido) AS nombre_emprendedor,
                p.nombre_proyecto
            FROM tutoria t
            JOIN usuarios u ON t.id_usuario = u.id_usuario
            JOIN persona pe ON u.id_persona = pe.id_persona
            JOIN proyecto p ON t.id_proyecto = p.id_proyecto
            ORDER BY t.fecha DESC, t.hora_inicio DESC;
        `;
        const data = await query(sql);
        res.json(data);
    } catch (error) {

        sendError(res, error);
    }
};

const obtenerTutoriasPorUsuario = async (req, res) => {
    try {
        const { id_usuario } = req.params;

        if (!id_usuario) {
            return res.status(400).json({ mensaje: "Falta el ID del usuario" });
        }

        const sql = `
            SELECT
                t.id_tutoria,
                t.id_usuario,
                t.id_tutor,
                t.id_proyecto,
                t.fecha,
                t.hora_inicio,
                t.hora_fin,
                CONCAT(pe.nombre, ' ', pe.apellido) AS nombre_emprendedor,
                CONCAT(pt.nombre, ' ', pt.apellido) AS nombre_tutor,
                p.nombre_proyecto
            FROM tutoria t
            JOIN usuarios u ON t.id_usuario = u.id_usuario
            JOIN persona pe ON u.id_persona = pe.id_persona
            JOIN usuarios tu ON t.id_tutor = tu.id_usuario
            JOIN persona pt ON tu.id_persona = pt.id_persona
            JOIN proyecto p ON t.id_proyecto = p.id_proyecto
            WHERE t.id_usuario = ?
            ORDER BY t.fecha DESC, t.hora_inicio DESC;
        `;

        const data = await query(sql, [id_usuario]);
        res.json(data);

    } catch (error) {

        sendError(res, error);
    }
};

// Exportar todo
module.exports = {
    obtenerTutores,
    obtenerDisponibilidad,
    insertarDisponibilidad,
    actualizarDisponibilidad,
    eliminarDisponibilidad,
    obtenerEmprendedores,
    obtenerProyectos,
    registrarTutoria,
    actualizarTutoria,
    eliminarTutoria,
    obtenerTodasTutorias,
    obtenerTutoriasPorUsuario
};
