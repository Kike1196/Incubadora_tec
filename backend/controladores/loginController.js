// backend/controladores/loginControlador.js
const { query } = require("../config/database");
const { hashPassword, verifyPassword } = require("../lib/passwords");
const { createSession } = require("../lib/auth");
const v = require("../lib/validation");
const { sendError } = require("../lib/errors");

exports.login = async (req, res) => {
  try {
    v.shape(req.body, ["correo", "password"]);
    const correo = v.email(req.body.correo);
    const password = v.password(req.body.password, "password", false);
    const sql = `
      SELECT
        u.id_usuario,
        u.id_persona,
        u.id_rol,
        u.id_especialidad,
        u.contrasena,
        r.nombre_rol,
        p.nombre,
        p.apellido,
        p.correo
      FROM usuarios u
      INNER JOIN persona p ON u.id_persona = p.id_persona
      INNER JOIN rol r ON u.id_rol = r.id_rol
      WHERE LOWER(TRIM(p.correo)) = ?
    `;

    const users = await query(sql, [correo]);

    if (users.length === 0) {
      await verifyPassword(password, `scrypt${"0".repeat(32)}${"0".repeat(128)}`);
      return res.status(401).json({
        success: false,
        message: "Correo o contraseña incorrectos."
      });
    }

    const user = users[0];

    if (users.length !== 1 || !(await verifyPassword(password, user.contrasena))) {
      return res.status(401).json({
        success: false,
        message: "Correo o contraseña incorrectos."
      });
    }

    if (!user.contrasena.startsWith("scrypt$")) {
      await query("UPDATE usuarios SET contrasena=? WHERE id_usuario=? AND contrasena=?", [await hashPassword(password), user.id_usuario, user.contrasena]);
    }
    await createSession(req, res, user);
    // Enviar respuesta exitosa al frontend
    return res.json({
      success: true,
      message: "Inicio de sesión correcto.",
      id_usuario: user.id_usuario,
      id_persona: user.id_persona,
      nombre: user.nombre,
      apellido: user.apellido,
      correo: user.correo,
      rol: user.id_rol,
      tipo: user.nombre_rol
    });

  } catch (err) {
    return sendError(res, err);
  }
};
