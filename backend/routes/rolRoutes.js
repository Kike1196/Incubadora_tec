const express = require("express");
const router = express.Router({ caseSensitive: true });
const { integer } = require("../lib/validation");
const { sendError } = require("../lib/errors");
["id"].forEach(name => router.param(name, (req, res, next, value) => {
  try { integer(value, name); next(); } catch (error) { sendError(res, error); }
}));

const {
    crearRol,
    actualizarRol,
    eliminarRol,
    obtenerRoles, // Incluye la obtención de permisos en esta ruta
    obtenerUsuariosConRol,
    buscarUsuarioPorNombre
} = require("../controladores/rolControlador");

// CRUD completo para la base /api/rol
router.get("/roles", obtenerRoles); // GET /api/rol
router.post("/roles", crearRol); // POST /api/rol
router.put("/roles/:id", actualizarRol); // PUT /api/rol/:id
router.delete("/roles/:id", eliminarRol);// DELETE /api/rol/:id
router.get("/usuarios-con-rol", obtenerUsuariosConRol); // GET /api/usuarios-con-rol
router.get("/buscar-usuario", buscarUsuarioPorNombre);

module.exports = router;