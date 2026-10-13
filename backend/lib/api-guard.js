const v = require("./validation");
const { query } = require("../config/database");
const { HttpError, sendError } = require("./errors");
const { isStaff, sameUser, projectAccess } = require("./auth");
async function exists(table, field, id) {
  if (!(await query(`SELECT ${field} FROM ${table} WHERE ${field} = ?`, [id])).length) throw new HttpError(404, "El registro solicitado no existe.");
}
const staffReads = [/^\/usuarios\/buscar$/, /^\/roles$/, /^\/usuarios-con-rol$/, /^\/buscar-usuario$/, /^\/eventos-con-tipo/, /^\/inscripciones\/evento\//, /^\/reportes\/(emprendedores|proyectos|proyectos-coordinador|estadisticas|avances-proyecto)$/, /^\/tutorias\/(emprendedores|tutorias-listado)$/];
const sharedWrites = [/^\/crearProyecto$/, /^\/inscripciones$/, /^\/tutorias\/registrar$/, /^\/reportes\/proyectos\/\d+\/(avances|comentarios)$/];
async function guard(req, res, next) {
  try {
    const path = req.path;
    const writing = !["GET", "HEAD"].includes(req.method);
    if ((writing && !sharedWrites.some(pattern => pattern.test(path))) || (!writing && staffReads.some(pattern => pattern.test(path)))) {
      if (!isStaff(req)) throw new HttpError(403, "No tienes permiso para realizar esta operación.");
    }
    // Role administration and privilege assignment belong exclusively to administrators.
    if (writing && /^\/roles(\/|$)/.test(path) && req.user.nombre_rol !== "Administrador") throw new HttpError(403, "Esta operación requiere un administrador.");
    for (const [key, value] of Object.entries(req.query)) {
      if (key.startsWith("id_") || key === "idUsuario") v.integer(value, key);
      else v.text(value, key, 150, false);
    }
    if (/^\/proyectos\/\d+$/.test(path)) sameUser(req, path.split("/").pop());
    if (/^\/inscripciones\/persona\//.test(path)) sameUser(req, path.split("/").pop(), true);
    if (/^\/tutorias\/(proyectos|tutorias\/usuario)\//.test(path)) sameUser(req, path.split("/").pop());
    if (/^\/reportes\/proyectos\/usuario\//.test(path)) sameUser(req, path.split("/").pop());
    if (/^\/(archivo|eliminarProyecto)\/\d+$/.test(path)) await projectAccess(req, path.split("/").pop());
    if (/^\/seguimiento\/proyectos\/\d+\/tareas$/.test(path)) await projectAccess(req, path.split("/")[3]);
    if (/^\/reportes\/(proyectos\/\d+($|\/)|emprendedor\/proyectos\/\d+\/avances$|exportar-excel\/\d+$)/.test(path)) {
      await projectAccess(req, path.match(/\d+/)[0]);
    }
    if (/^\/reportes\/proyectos\/buscar\//.test(path) && !isStaff(req)) {
      if (req.query.id_usuario) sameUser(req, req.query.id_usuario);
    }
    if (!writing) return next();
    let body = req.body;
    // Every operation has an explicit allowlist. Selectors accept canonical decimal strings.
    if (/^\/eventos(\/\d+)?$/.test(path)) {
      if (req.method === "DELETE") await exists("eventos", "id_evento", v.integer(path.split("/").pop(), "id_evento"));
      else {
        v.shape(body, ["id_usuario", "id_tipos_eve", "nombre_evento", "fecha_evento", "cupo", "descripcion"]);
        body.nombre_evento = v.text(body.nombre_evento, "nombre_evento", 150);
        body.descripcion = v.text(body.descripcion, "descripcion", 16000, false);
        body.cupo = v.integer(body.cupo, "cupo", 0);
        body.fecha_evento = v.date(body.fecha_evento, "fecha_evento");
        body.id_usuario = v.integer(body.id_usuario, "id_usuario");
        body.id_tipos_eve = v.integer(body.id_tipos_eve, "id_tipos_eve");
        await exists("tipos_eventos", "id_tipos_eve", body.id_tipos_eve);
        const tutors = await query("SELECT u.id_usuario FROM usuarios u JOIN rol r ON r.id_rol = u.id_rol WHERE u.id_usuario = ? AND r.nombre_rol = 'Coordinador'", [body.id_usuario]);
        if (!tutors.length) v.invalid("id_usuario", "El encargado debe ser un coordinador existente.");
        if (req.method === "POST" && body.fecha_evento < v.today()) v.invalid("fecha_evento", "La fecha del evento no puede ser pasada.");
      }
    } else if (/^\/(roles|tipos-eventos)(\/\d+)?$/.test(path)) {
      const role = path.startsWith("/roles");
      const table = role ? "rol" : "tipos_eventos";
      const idField = role ? "id_rol" : "id_tipos_eve";
      if (req.method !== "POST") {
        const id = v.integer(path.split("/").pop(), idField);
        await exists(table, idField, id);
        if (role) {
          const rows = await query("SELECT nombre_rol FROM rol WHERE id_rol = ?", [id]);
          if (["Administrador", "Coordinador", "Emprendedor"].includes(rows[0].nombre_rol)) throw new HttpError(409, "Los roles base del sistema no se pueden modificar ni eliminar.");
        }
      }
      if (req.method !== "DELETE") {
        const name = role ? "nombreRol" : "nombreTipoE";
        v.shape(body, role ? [name, "permisos"] : [name]);
        body[name] = v.text(body[name], name, role ? 30 : 100);
        if (role) {
          body.permisos = v.text(body.permisos, "permisos", 255);
          const allowed = await query("SELECT permisos FROM rol WHERE permisos = ?", [body.permisos]);
          if (!allowed.length) v.invalid("permisos", "Selecciona un permiso del catálogo existente.");
          if (["Administrador", "Coordinador", "Emprendedor"].some(item => item.toLowerCase() === body[name].toLowerCase())) throw new HttpError(409, "Ese rol ya existe.");
        }
      }
    } else if (path === "/proyectos/estatus") {
      v.shape(body, ["id_proyecto", "estatus"]);
      body.id_proyecto = await projectAccess(req, body.id_proyecto);
      body.estatus = v.choice(body.estatus, "estatus", v.projectStates);
    } else if (path === "/seguimiento/tareas") {
      v.shape(body, ["id_proyecto", "id_tarea", "nombre_tarea", "descripcion_tarea", "estatus"]);
      body.nombre_tarea = v.text(body.nombre_tarea, "nombre_tarea", 150);
      body.descripcion_tarea = v.text(body.descripcion_tarea, "descripcion_tarea", 16000, false) || "";
      body.estatus = v.choice(req.method === "POST" && body.estatus === undefined ? "Pendiente" : body.estatus, "estatus", v.taskStates);
      if (req.method === "POST") body.id_proyecto = await projectAccess(req, body.id_proyecto);
      else {
        body.id_tarea = v.integer(body.id_tarea, "id_tarea");
        await exists("tarea", "id_tarea", body.id_tarea);
        if (body.id_proyecto !== undefined) {
          const rows = await query("SELECT id_proyecto FROM tarea WHERE id_tarea = ?", [body.id_tarea]);
          if (Number(rows[0].id_proyecto) !== v.integer(body.id_proyecto, "id_proyecto")) v.invalid("id_proyecto", "La tarea no pertenece al proyecto seleccionado.");
        }
      }
    } else if (/^\/seguimiento\/tareas\/\d+$/.test(path)) {
      await exists("tarea", "id_tarea", v.integer(path.split("/").pop(), "id_tarea"));
    } else if (path === "/inscripciones") {
      v.shape(body, ["id_evento", "id_persona"]);
      body.id_evento = v.integer(body.id_evento, "id_evento");
      body.id_persona = sameUser(req, body.id_persona, true);
    } else if (path === "/reportes/comentario" || /^\/reportes\/proyectos\/\d+\/(avances|comentarios)$/.test(path)) {
      const milestone = path.endsWith("/avances");
      v.shape(body, milestone ? ["hitos", "notas", "id_usuario"] : ["id_proyecto", "comentario", "id_usuario", "id_usuario_emisor"]);
      if (path !== "/reportes/comentario") {
        const id = Number(path.match(/\d+/)[0]);
        if (body.id_proyecto !== undefined && v.integer(body.id_proyecto, "id_proyecto") !== id) v.invalid("id_proyecto", "El proyecto no coincide con la ruta.");
        body.id_proyecto = id;
      }
      await projectAccess(req, body.id_proyecto);
      body.id_usuario = req.user.id_usuario;
      body.id_usuario_emisor = req.user.id_usuario;
      if (milestone) {
        body.hitos = v.text(body.hitos, "hitos", 150);
        body.notas = v.text(body.notas, "notas", 16000, false);
      } else body.comentario = v.text(body.comentario, "comentario", 16000);
    } else if (path === "/reportes/actualizar-progreso" || /^\/reportes\/proyectos\/\d+\/progreso$/.test(path)) {
      v.shape(body, ["id_proyecto", "progreso"]);
      body.id_proyecto = await projectAccess(req, path === "/reportes/actualizar-progreso" ? body.id_proyecto : path.match(/\d+/)[0]);
      body.progreso = v.integer(body.progreso, "progreso", 0, 100);
    }
    next();
  } catch (error) { sendError(res, error); }
}
module.exports = { guard };
