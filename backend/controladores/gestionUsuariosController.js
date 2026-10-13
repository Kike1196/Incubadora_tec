const { sendError } = require("../lib/errors");
const { handler, HttpError } = require("../lib/errors");
const { accountData, saveAccount } = require("../lib/accounts");
const { transaction } = require("../lib/transaction");
const v = require("../lib/validation");
const { pool } = require("../config/database");

// ====================
// BUSCAR USUARIOS
// ====================
exports.buscarUsuarios = async (req, res) => {
  try {
    const { nombre } = req.query;

    if (!nombre || nombre.trim() === "") {
      return res.status(400).json({ message: "Debe proporcionar un nombre para buscar." });
    }

    const [rows] = await pool.query(
      `
      SELECT
        p.id_persona AS Id_Persona,
        p.nombre AS Nombre,
        p.apellido AS Apellido,
        p.telefono AS Telefono,
        p.fecha_nacimiento AS Fecha_Nacimiento,
        p.correo AS Correo,
        p.ingresos AS Ingresos,
        p.dependientes_eco AS Dependientes_Eco,
        p.rfc AS RFC,
        p.curp AS CURP,
        p.estado_civil AS Estado_Civil,
        p.genero AS Genero,
        p.colonia AS Colonia,
        p.cp AS CP,
        p.calle AS Calle,
        p.jornada AS Jornada,
        p.no_control AS No_Control,
        p.id_especialidad AS Id_Especialidad,
        e.nombre_especialidad AS Nombre_Especialidad,
        u.id_rol AS Id_Rol,
        r.nombre_rol AS Nombre_Rol
      FROM persona p
      LEFT JOIN usuarios u ON p.id_persona = u.id_persona
      LEFT JOIN rol r ON u.id_rol = r.id_rol
      LEFT JOIN especialidad e ON p.id_especialidad = e.id_especialidad
      WHERE p.nombre LIKE ? OR p.apellido LIKE ? OR p.correo LIKE ?
      `,
      [`%${nombre}%`, `%${nombre}%`, `%${nombre}%`]
    );

    res.json(rows);
  } catch (error) {

    sendError(res, error);
  }
};

// ====================
// CREAR USUARIO
// ====================
exports.crearUsuario = handler(async (req, res) => {
  const id = await saveAccount(await accountData(req.body, false, true), undefined, req.user);
  res.status(201).json({ success: true, message: "Usuario creado correctamente.", id });
});

exports.actualizarUsuario = handler(async (req, res) => {
  const id = v.integer(req.params.id, "id_persona");
  if (id === Number(req.user.id_persona) && v.integer(req.body.id_rol, "id_rol") !== Number(req.user.id_rol)) throw new HttpError(409, "Utiliza otra cuenta administradora para cambiar tu propio rol.");
  await saveAccount(await accountData(req.body, false, false), id, req.user);
  res.json({ success: true, message: "Usuario actualizado correctamente." });
});

exports.eliminarUsuario = handler(async (req, res) => {
  const id = v.integer(req.params.id, "id_persona");
  if (id === Number(req.user.id_persona)) throw new HttpError(409, "No puedes eliminar tu propia cuenta.");
  await transaction(async execute => {
    const people = await execute("SELECT id_persona FROM persona WHERE id_persona = ? FOR UPDATE", [id]);
    if (!people.length) throw new HttpError(404, "Usuario no encontrado.");
    const roles = await execute("SELECT r.nombre_rol FROM usuarios u JOIN rol r ON r.id_rol = u.id_rol WHERE u.id_persona = ?", [id]);
    if (req.user.nombre_rol !== "Administrador" && roles[0]?.nombre_rol === "Administrador") throw new HttpError(403, "Solo un administrador puede eliminar cuentas administradoras.");
    await execute("DELETE FROM usuarios WHERE id_persona = ?", [id]);
    await execute("DELETE FROM persona WHERE id_persona = ?", [id]);
  });
  res.json({ success: true, message: "Usuario eliminado correctamente." });
});

exports.obtenerEspecialidades = async (req, res) => {
  try {
    const [rows] = await pool.query("SELECT id_especialidad, nombre_especialidad FROM especialidad");
    res.json(rows);
  } catch (error) {

    sendError(res, error);
  }
};

exports.obtenerJornadas = async (req, res) => {
  try {
    const [rows] = await pool.query(
      "SELECT DISTINCT jornada FROM persona WHERE jornada IS NOT NULL AND jornada != ''"
    );
    res.json([...new Set([...v.shifts, ...rows.map(r => r.jornada)])]);
  } catch (error) {

    sendError(res, error);
  }
};

exports.obtenerEstadosCiviles = async (req, res) => {
  try {
    const [rows] = await pool.query(
      "SELECT DISTINCT estado_civil FROM persona WHERE estado_civil IS NOT NULL AND estado_civil != ''"
    );
    res.json([...new Set([...v.civil, ...rows.map(r => r.estado_civil)])]);
  } catch (error) {

    sendError(res, error);
  }
};

exports.obtenerGeneros = async (req, res) => {
  try {
    const [rows] = await pool.query(
      "SELECT DISTINCT genero FROM persona WHERE genero IS NOT NULL AND genero != ''"
    );
    res.json([...new Set([...v.genders, ...rows.map(r => r.genero)])]);
  } catch (error) {

    sendError(res, error);
  }
};
