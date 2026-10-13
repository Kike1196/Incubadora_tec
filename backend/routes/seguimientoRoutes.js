// backend/routes/seguimientoRoutes.js
const express = require("express");
const {
  obtenerProyectos,
  obtenerTareasPorProyecto,
  crearTarea,
  editarTarea,
  eliminarTarea,
} = require("../controladores/seguimientoController");

const router = express.Router({ caseSensitive: true });
const { integer } = require("../lib/validation");
const { sendError } = require("../lib/errors");
["id_proyecto","id_tarea"].forEach(name => router.param(name, (req, res, next, value) => {
  try { integer(value, name); next(); } catch (error) { sendError(res, error); }
}));


// Rutas limpias (sin repetir “seguimiento”)
router.get("/proyectos", obtenerProyectos);
router.get("/proyectos/:id_proyecto/tareas", obtenerTareasPorProyecto);
router.post("/tareas", crearTarea);
router.put("/tareas", editarTarea);
router.delete("/tareas/:id_tarea", eliminarTarea);

module.exports = router;
