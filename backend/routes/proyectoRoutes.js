const express = require("express");
console.log("Cargando proyectoRoutes...");

const proyectoController = require("../controladores/proyectoController"); // IMPORTA TODO EL CONTROLADOR

const router = express.Router({ caseSensitive: true });
const { integer } = require("../lib/validation");
const { sendError } = require("../lib/errors");
["id","id_usuario"].forEach(name => router.param(name, (req, res, next, value) => {
  try { integer(value, name); next(); } catch (error) { sendError(res, error); }
}));


router.get("/usuarios", proyectoController.obtenerUsuarios);
router.get("/proyectos", proyectoController.obtenerProyectos);
router.post("/crearProyecto", proyectoController.crearProyecto);
router.get("/buscarProyecto", proyectoController.buscarProyecto);
router.delete("/eliminarProyecto/:id", proyectoController.eliminarProyecto);
router.get("/archivo/:id", proyectoController.obtenerArchivo);
router.get("/proyectos/:id_usuario", proyectoController.obtenerProyectosPorUsuario);
router.put("/proyectos/estatus", proyectoController.actualizarEstatusProyecto);



module.exports = router;
