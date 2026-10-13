const { randomBytes, createHash } = require("node:crypto");
const { query } = require("../config/database");
const { HttpError, sendError } = require("./errors");
const { integer } = require("./validation");
const cookieName = "incubadora_session";
const digest = token => createHash("sha256").update(token).digest("hex");
const cookieOptions = () => ({ httpOnly: true, sameSite: "strict", secure: process.env.NODE_ENV === "production", path: "/" });
function tokenFrom(req) {
  const part = (req.headers.cookie || "").split(";").map(part => part.trim()).find(part => part.startsWith(`${cookieName}=`));
  const token = part?.slice(cookieName.length + 1);
  return token && /^[a-f0-9]{64}$/.test(token) ? token : null;
}
async function createSession(req, res, user) {
  const token = randomBytes(32).toString("hex");
  const old = tokenFrom(req);
  if (old) await query("DELETE FROM sesiones WHERE token_hash = ?", [digest(old)]);
  await query("DELETE FROM sesiones WHERE expira <= NOW()");
  await query("INSERT INTO sesiones (token_hash, id_usuario, expira) VALUES (?, ?, DATE_ADD(NOW(), INTERVAL 8 HOUR))", [digest(token), user.id_usuario]);
  res.cookie(cookieName, token, { ...cookieOptions(), maxAge: 8 * 60 * 60 * 1000 });
}
async function authenticate(req, res, next) {
  try {
    const token = tokenFrom(req);
    if (!token) throw new HttpError(401, "Inicia sesión para continuar.");
    const users = await query(`SELECT u.id_usuario, u.id_persona, u.id_rol, r.nombre_rol
      FROM sesiones s JOIN usuarios u ON u.id_usuario = s.id_usuario JOIN rol r ON r.id_rol = u.id_rol
      WHERE s.token_hash = ? AND s.expira > NOW()`, [digest(token)]);
    if (!users.length) throw new HttpError(401, "Tu sesión expiró. Inicia sesión nuevamente.");
    req.user = users[0];
    next();
  } catch (error) { sendError(res, error); }
}
function isStaff(req) { return ["Administrador", "Coordinador"].includes(req.user?.nombre_rol); }
function staff(req, res, next) {
  if (!isStaff(req)) return sendError(res, new HttpError(403, "No tienes permiso para realizar esta operación."));
  next();
}
function admin(req, res, next) {
  if (req.user?.nombre_rol !== "Administrador") return sendError(res, new HttpError(403, "Esta operación requiere un administrador."));
  next();
}
function sameUser(req, value, person = false) {
  const id = integer(value, person ? "id_persona" : "id_usuario");
  if (!isStaff(req) && id !== Number(person ? req.user.id_persona : req.user.id_usuario)) throw new HttpError(403, "No puedes acceder a los datos de otro usuario.");
  return id;
}
async function projectAccess(req, value, ownerOnly = false, dbQuery = query) {
  const id = integer(value, "id_proyecto");
  const projects = await dbQuery("SELECT id_proyecto, id_usuario FROM proyecto WHERE id_proyecto = ?", [id]);
  if (!projects.length) throw new HttpError(404, "Proyecto no encontrado.");
  if (isStaff(req) || Number(projects[0].id_usuario) === Number(req.user.id_usuario)) return id;
  if (!ownerOnly) {
    const partners = await dbQuery("SELECT id_persona FROM persona_has_proyecto WHERE id_proyecto = ? AND id_persona = ?", [id, req.user.id_persona]);
    if (partners.length) return id;
  }
  throw new HttpError(403, "No tienes acceso a este proyecto.");
}
function checkOrigin(req, res, next) {
  if (["GET", "HEAD", "OPTIONS"].includes(req.method)) return next();
  if (req.headers["sec-fetch-site"] === "cross-site") return sendError(res, new HttpError(403, "Origen de solicitud no permitido."));
  if (req.headers.origin) {
    try {
      const url = new URL(req.headers.origin);
      if (url.host !== req.get("host") || !["http:", "https:"].includes(url.protocol)) throw new Error();
    } catch { return sendError(res, new HttpError(403, "Origen de solicitud no permitido.")); }
  }
  next();
}
async function logout(req, res) {
  const token = tokenFrom(req);
  if (token) await query("DELETE FROM sesiones WHERE token_hash = ?", [digest(token)]);
  res.clearCookie(cookieName, cookieOptions());
  res.json({ success: true, message: "Sesión cerrada." });
}
module.exports = { createSession, authenticate, staff, admin, isStaff, sameUser, projectAccess, checkOrigin, logout };
