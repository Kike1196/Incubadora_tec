// backend/server.js

const express = require("express");
const { authenticate, checkOrigin, logout } = require("./lib/auth");
const { guard } = require("./lib/api-guard");
const { handler, sendError, HttpError } = require("./lib/errors");
const { rateLimit } = require("./lib/rate-limit");
const path = require("path");
require("dotenv").config();

const { pool } = require("./config/database");

const app = express();
app.enable("case sensitive routing");
if (process.env.TRUST_PROXY) app.set("trust proxy", process.env.TRUST_PROXY.split(",").map(value => value.trim()).filter(Boolean));
app.use((req, res, next) => { res.set("X-Content-Type-Options", "nosniff"); next(); });

// ======================================================
// CONFIGURACIÓN DEL FRONTEND
// ======================================================

const frontendPath = path.join(__dirname, "..", "frontend");

// Servir archivos estáticos del frontend
// The existing template is OLE Word despite its .docx pathname; preserve the URL,
// but give downloads their real MIME type and extension.
app.get("/documentos/Formato_20de_20_Registro.docx", (req, res) => {
  res.type("application/msword");
  res.download(path.join(frontendPath, "documentos", "Formato_20de_20_Registro.docx"), "Formato_de_Registro.doc");
});
app.use(express.static(frontendPath));

// Ruta principal
app.get("/", (req, res) => {
  res.sendFile(path.join(frontendPath, "index.html"));
});

// ======================================================
// MIDDLEWARE
// ======================================================

app.disable("x-powered-by");
app.use("/api", checkOrigin);
app.use("/api", (req, res, next) => { res.set("Cache-Control", "no-store"); next(); });

// Only the existing base64 upload route needs a large body.
app.use("/api/crearProyecto", express.json({ limit: "15mb" }));

app.use(
  express.json({
    limit: "64kb",
  }),
);

app.use(
  express.urlencoded({
    extended: true,
    limit: "64kb",
  }),
);

// ======================================================
// IMPORTAR RUTAS
// ======================================================

const registroRoutes = require("./routes/registroRoutes");
const loginRoutes = require("./routes/loginRoutes");
const rolRoutes = require("./routes/rolRoutes");
const proyectoRoutes = require("./routes/proyectoRoutes");
const gestionUsuariosRoutes = require("./routes/gestionUsuariosRoutes");
const tipo_eventoRoutes = require("./routes/tipo_eventoRoutes");
const eventosRoutes = require("./routes/eventosRoutes");
const seguimientoRoutes = require("./routes/seguimientoRoutes");
const tutoriasRoutes = require("./routes/tutoriasRoutes");
const reportesRoutes = require("./routes/reportesRoutes");

// ======================================================
// USAR RUTAS DE LA API
// ======================================================

app.use("/api/registro", rateLimit(10));
app.use("/api/login", rateLimit(20));
app.post("/api/logout", handler(logout));
app.use("/api", registroRoutes);
app.use("/api", loginRoutes);
app.get("/api/usuarios/especialidades", require("./controladores/gestionUsuariosController").obtenerEspecialidades);
app.use("/api", authenticate);
app.get("/api/session", (req, res) => res.json({ success: true, user: req.user }));
app.use("/api", guard);
app.use("/api", rolRoutes);
app.use("/api", proyectoRoutes);
app.use("/api", gestionUsuariosRoutes);
app.use("/api", tipo_eventoRoutes);
app.use("/api", eventosRoutes);
app.use("/api/seguimiento", seguimientoRoutes);
app.use("/api/tutorias", tutoriasRoutes);
app.use("/api/reportes", reportesRoutes);

// ======================================================
// PRUEBA DE CONEXIÓN A LA BASE DE DATOS
// ======================================================

app.get("/test-db", authenticate, require("./lib/auth").admin, async (req, res) => {
  try {
    const [rows] = await pool.query("SELECT NOW() AS fecha_actual");

    res.json({
      success: true,
      fecha_actual: rows[0].fecha_actual,
    });
  } catch (err) {
    console.error("Fallo de conexión", { code: err.code });

    res.status(500).json({
      success: false,
      message: "Error de conexión a MySQL",
    });
  }
});

// ======================================================
// INFORMACIÓN DEL SERVIDOR
// ======================================================

console.log("Rutas montadas en /api y /api/seguimiento");
console.log("Frontend:", frontendPath);

// ======================================================
// INICIAR SERVIDOR
// ======================================================

const PORT = process.env.PORT || 3001;

app.use("/api", (req, res) => sendError(res, new HttpError(404, "La ruta solicitada no existe.")));
app.use((error, req, res, next) => {
  if (res.headersSent) return next(error);
  if (error.type === "entity.too.large") return sendError(res, new HttpError(413, "La solicitud supera el tamaño permitido."));
  if (error.type === "entity.parse.failed") return sendError(res, new HttpError(400, "El cuerpo JSON no es válido."));
  sendError(res, error);
});
module.exports = app;
if (require.main === module) app.listen(PORT, () => {
  console.log(
    `Servidor backend + frontend corriendo en http://localhost:${PORT}`,
  );
});
