const { isStaff } = require("../lib/auth");
const { sendError } = require("../lib/errors");
// backend/controllers/seguimientoController.js
const { pool } = require("../config/database");

// 🔹 Obtener proyectos según el rol del usuario
const obtenerProyectos = async (req, res) => {
  try {
    const { id_usuario, id_rol } = req.user; // viene desde el frontend

    let sql = `
      SELECT
        p.id_proyecto,
        p.nombre_proyecto,
        p.descripcion,
        p.estatus,
        p.progreso,
        per.nombre AS responsable,
        per.apellido AS responsable_apellido
      FROM proyecto p
      INNER JOIN usuarios u ON p.id_usuario = u.id_usuario
      INNER JOIN persona per ON u.id_persona = per.id_persona
    `;

    // 👇 Si el rol es emprendedor (2), solo muestra sus proyectos
    if (!isStaff(req)) {
      sql += " WHERE p.id_usuario = ?";
    }

    sql += " ORDER BY p.id_proyecto DESC";

    const [rows] =
      !isStaff(req)
        ? await pool.query(sql, [id_usuario])
        : await pool.query(sql);

    res.json(rows);
  } catch (error) {

    sendError(res, error);
  }
};


// 🔹 Obtener tareas de un proyecto
const obtenerTareasPorProyecto = async (req, res) => {
  try {
    const { id_proyecto } = req.params;
    const [rows] = await pool.query(
      `SELECT id_tarea, nombre_tarea, descripcion_tarea, estatus
       FROM tarea
       WHERE id_proyecto = ?`,
      [id_proyecto]
    );
    res.json(rows);
  } catch (error) {

    sendError(res, error);
  }
};

// 🔹 Crear nueva tarea
const crearTarea = async (req, res) => {
  try {
    const { id_proyecto, nombre_tarea, descripcion_tarea, estatus } = req.body;

    if (!id_proyecto || !nombre_tarea) {
      return res.status(400).json({ mensaje: "Faltan datos obligatorios" });
    }

    const [result] = await pool.query(
      `INSERT INTO tarea (id_proyecto, nombre_tarea, descripcion_tarea, estatus)
       VALUES (?, ?, ?, ?)`,
      [id_proyecto, nombre_tarea, descripcion_tarea || "", estatus || "Pendiente"]
    );

    res.json({
      id_tarea: result.insertId,
      mensaje: "Tarea creada correctamente",
    });
  } catch (error) {

    sendError(res, error);
  }
};

// 🔹 Editar tarea existente
const editarTarea = async (req, res) => {
  try {
    const { id_tarea, nombre_tarea, descripcion_tarea, estatus } = req.body;

    if (!id_tarea) {
      return res.status(400).json({ mensaje: "Falta el id_tarea" });
    }

    await pool.query(
      `UPDATE tarea
       SET nombre_tarea = ?, descripcion_tarea = ?, estatus = ?
       WHERE id_tarea = ?`,
      [nombre_tarea, descripcion_tarea, estatus, id_tarea]
    );

    res.json({ mensaje: "Tarea actualizada correctamente" });
  } catch (error) {

    sendError(res, error);
  }
};

// 🔹 Eliminar tarea
const eliminarTarea = async (req, res) => {
  const { id_tarea } = req.params;


  try {
    const id = Number(id_tarea);
    const [result] = await pool.query("DELETE FROM tarea WHERE id_tarea = ?", [id]);


    if (result.affectedRows > 0) {
      res.json({ success: true, mensaje: "Tarea eliminada correctamente" });
    } else {
      res.status(404).json({ success: false, mensaje: "No se encontró ninguna tarea con ese ID" });
    }
  } catch (error) {

    sendError(res, error);
  }
};

module.exports = {
  obtenerProyectos,
  obtenerTareasPorProyecto,
  crearTarea,
  editarTarea,
  eliminarTarea,
};
