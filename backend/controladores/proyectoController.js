const v = require("../lib/validation");
const { handler, HttpError, sendError } = require("../lib/errors");
const { transaction } = require("../lib/transaction");
const { isStaff } = require("../lib/auth");
const uploads = require("../lib/uploads");
const { query } = require("../config/database");

// ============================================================
// OBTENER TODOS LOS PROYECTOS
// ============================================================
const obtenerProyectos = async (req, res) => {
  try {
    const rows = await query("SELECT id_proyecto, id_usuario, nombre_proyecto, descripcion, fecha_inicio, estatus, progreso FROM proyecto" + (isStaff(req) ? "" : " WHERE id_usuario = ? OR id_proyecto IN (SELECT id_proyecto FROM persona_has_proyecto WHERE id_persona = ?)"), isStaff(req) ? [] : [req.user.id_usuario, req.user.id_persona]);
    res.json(rows);
  } catch (error) {

    sendError(res, error);
  }
};

// ============================================================
// CREAR NUEVO PROYECTO
// ============================================================
const crearProyecto = handler(async (req, res) => {
  v.shape(req.body, ["id_usuario", "nombre_proyecto", "descripcion", "archivoBase64", "socios"]);
  if (req.body.id_usuario !== undefined && v.integer(req.body.id_usuario, "id_usuario") !== Number(req.user.id_usuario)) throw new HttpError(403, "No puedes crear proyectos a nombre de otra persona.");
  const nombre = v.text(req.body.nombre_proyecto, "nombre_proyecto", 150);
  const descripcion = v.text(req.body.descripcion, "descripcion", 16000, false);
  const archivo = uploads.decode(req.body.archivoBase64);
  const socios = req.body.socios === undefined ? [] : req.body.socios;
  if (!Array.isArray(socios) || socios.length > 100) v.invalid("socios", "La lista de socios no es válida (máximo 100).");
  const ids = socios.map(socio => {
    v.shape(socio, ["id_persona", "nombre"]);
    if (socio.nombre !== undefined) v.text(socio.nombre, "nombre", 201);
    return v.integer(socio.id_persona, "id_persona");
  });
  if (new Set(ids).size !== ids.length) throw new HttpError(409, "No puedes agregar el mismo socio dos veces.");
  const id_proyecto = await transaction(async execute => {
    for (const id of ids) {
      if (!(await execute("SELECT id_persona FROM persona WHERE id_persona = ?", [id])).length) v.invalid("socios", "Uno de los socios seleccionados no existe.");
    }
    const result = await execute("INSERT INTO proyecto (id_usuario, nombre_proyecto, descripcion, formato_registro, fecha_inicio, estatus, progreso) VALUES (?, ?, ?, ?, CURDATE(), 'Pendiente', 0)", [req.user.id_usuario, nombre, descripcion, archivo]);
    for (const id of ids) await execute("INSERT INTO persona_has_proyecto (id_proyecto, id_persona) VALUES (?, ?)", [result.insertId, id]);
    return result.insertId;
  });
  res.status(201).json({ success: true, mensaje: "Proyecto creado con éxito", id_proyecto });
});

const obtenerArchivo = async (req, res) => {
  try {

    const { id } = req.params;



    const rows = await query(
      `
      SELECT
        formato_registro,
        nombre_proyecto
      FROM proyecto
      WHERE id_proyecto = ?
      `,
      [id]
    );



    if (!rows || rows.length === 0) {



      return res.status(404).send(
        "Proyecto no encontrado"
      );
    }

    const archivo = rows[0].formato_registro;

    if (!archivo) {



      return res.status(404).send(
        "No hay archivo adjunto para este proyecto"
      );
    }

    // ========================================================
    // DETECTAR TIPO MIME
    // ========================================================

    const { mime: tipoMime, ext: extension } = uploads.detect(archivo);
    res.setHeader(
      "Content-Type",
      tipoMime
    );

    res.setHeader(
      "Content-Disposition",
      `attachment; filename="proyecto_${id}.${extension}"`
    );

    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Cache-Control", "no-store");
    res.send(archivo);

  } catch (error) {



    sendError(res, error);
  }
};

// ============================================================
// BUSCAR PROYECTO POR NOMBRE
// ============================================================
const buscarProyecto = async (req, res) => {
  try {

    const { titulo } = req.query;

    if (!titulo || titulo.trim() === "") {
      return res.json([]);
    }

    const rows = await query(
      `
      SELECT id_proyecto, id_usuario, nombre_proyecto, descripcion, fecha_inicio, estatus, progreso
      FROM proyecto
      WHERE nombre_proyecto LIKE ? AND (? = 1 OR id_usuario = ? OR id_proyecto IN
        (SELECT id_proyecto FROM persona_has_proyecto WHERE id_persona = ?))
      `,
      [`%${titulo}%`, isStaff(req) ? 1 : 0, req.user.id_usuario, req.user.id_persona]
    );

    res.json(rows);

  } catch (error) {



    sendError(res, error);
  }
};

// ============================================================
// ELIMINAR PROYECTO
// ============================================================
const eliminarProyecto = async (req, res) => {
  try {

    const { id } = req.params;

    if (!id || isNaN(id)) {
      return res.status(400).json({
        mensaje: "ID de proyecto inválido"
      });
    }

    const result = await query(
      `
      DELETE FROM proyecto
      WHERE id_proyecto = ?
      `,
      [id]
    );

    if (result.affectedRows === 0) {

      return res.status(404).json({
        mensaje: "Proyecto no encontrado"
      });
    }

    res.json({
      mensaje: "Proyecto eliminado"
    });

  } catch (error) {



    sendError(res, error);
  }
};

// ============================================================
// OBTENER USUARIOS
// Para crear proyectos
// ============================================================
const obtenerUsuarios = async (req, res) => {
  try {

    const { nombre } = req.query;

    let sql = `
      SELECT
        p.id_persona AS Id_Persona,
        p.nombre AS Nombre,
        p.apellido AS Apellido,
        u.id_usuario AS Id_Usuario
      FROM persona p
      LEFT JOIN usuarios u
        ON p.id_persona = u.id_persona
    `;

    let values = [];

    if (
      nombre &&
      nombre.trim() !== ""
    ) {

      sql += `
        WHERE
          p.nombre LIKE ?
          OR p.apellido LIKE ?
      `;

      values = [
        `%${nombre}%`,
        `%${nombre}%`
      ];
    }

    const rows = await query(
      sql,
      values
    );

    res.json(rows);

  } catch (error) {



    sendError(res, error);
  }
};

// ============================================================
// OBTENER PROYECTOS POR USUARIO
//
// Si es coordinador:
//     obtiene todos los proyectos.
//
// Si es emprendedor:
//     obtiene sus proyectos y aquellos donde participa como socio.
// ============================================================
const obtenerProyectosPorUsuario = async (req, res) => {

  try {

    const { id_usuario } = req.params;



    if (
      !id_usuario ||
      isNaN(id_usuario)
    ) {



      return res.status(400).json({
        mensaje: "id_usuario inválido"
      });
    }

    // ========================================================
    // OBTENER ROL
    // ========================================================

    const resultRol = await query(
      `
      SELECT
        r.nombre_rol
      FROM usuarios u
      INNER JOIN rol r
        ON u.id_rol = r.id_rol
      WHERE u.id_usuario = ?
      `,
      [id_usuario]
    );



    if (
      !Array.isArray(resultRol) ||
      resultRol.length === 0
    ) {



      return res.status(404).json({
        mensaje: "Usuario no encontrado"
      });
    }

    const rol =
      resultRol[0].nombre_rol
        ?.toLowerCase();



    // ========================================================
    // COORDINADOR
    // ========================================================

    if (isStaff(req)) {



      const proyectos = await query(
        `
        SELECT
          p.id_proyecto,
          p.nombre_proyecto,
          p.descripcion,
          p.fecha_inicio,
          p.estatus,
          p.progreso,
          per.nombre AS responsable,
          per.apellido AS responsable_apellido
        FROM proyecto p
        INNER JOIN usuarios u
          ON p.id_usuario = u.id_usuario
        INNER JOIN persona per
          ON u.id_persona = per.id_persona
        ORDER BY p.fecha_inicio DESC
        `
      );



      return res.json(proyectos);
    }

    // ========================================================
    // EMPRENDEDOR / SOCIO
    // ========================================================



    const proyectos = await query(
      `
      SELECT DISTINCT
        p.id_proyecto,
        p.nombre_proyecto,
        p.descripcion,
        p.fecha_inicio,
        p.estatus,
        p.progreso
      FROM proyecto p
      INNER JOIN usuarios u
        ON p.id_usuario = u.id_usuario
      INNER JOIN persona per
        ON u.id_persona = per.id_persona
      LEFT JOIN persona_has_proyecto php
        ON php.id_proyecto = p.id_proyecto
      LEFT JOIN persona ps
        ON ps.id_persona = php.id_persona
      WHERE
        u.id_usuario = ?
        OR ps.id_persona = (
          SELECT id_persona
          FROM usuarios
          WHERE id_usuario = ?
        )
      ORDER BY p.fecha_inicio DESC
      `,
      [
        id_usuario,
        id_usuario
      ]
    );



    res.json(proyectos);

  } catch (error) {





    sendError(res, error);
  }
};

// ============================================================
// ACTUALIZAR ESTATUS DE PROYECTO
// ============================================================
const actualizarEstatusProyecto = async (req, res) => {

  try {

    const {
      id_proyecto,
      estatus
    } = req.body;



    if (
      !id_proyecto ||
      !estatus ||
      estatus.trim() === ""
    ) {

      return res.status(400).json({
        mensaje:
          "Faltan datos para actualizar el estatus"
      });
    }

    const result = await query(
      `
      UPDATE proyecto
      SET estatus = ?
      WHERE id_proyecto = ?
      `,
      [
        estatus,
        id_proyecto
      ]
    );



    if (
      result.affectedRows === 0
    ) {

      return res.status(404).json({
        success: false,
        mensaje:
          "No se encontró el proyecto con ese ID"
      });
    }

    res.json({
      success: true,
      mensaje:
        `Estatus actualizado a "${estatus}"`
    });

  } catch (error) {



    sendError(res, error);
  }
};

// ============================================================
// EXPORTAR CONTROLADORES
// ============================================================

module.exports = {
  obtenerProyectos,
  crearProyecto,
  buscarProyecto,
  eliminarProyecto,
  obtenerArchivo,
  obtenerUsuarios,
  obtenerProyectosPorUsuario,
  actualizarEstatusProyecto
};
