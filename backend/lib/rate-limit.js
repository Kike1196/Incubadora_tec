const { sendError, HttpError } = require("./errors");
// Single-process protection; use an ingress/distributed limiter when running multiple replicas.
function rateLimit(max = 20, windowMs = 15 * 60 * 1000) {
  const hits = new Map();
  return (req, res, next) => {
    const now = Date.now();
    for (const [key, item] of hits) if (item.until <= now) hits.delete(key);
    const key = req.ip;
    const item = hits.get(key) || { count: 0, until: now + windowMs };
    if (hits.size >= 10000 && !hits.has(key)) return sendError(res, new HttpError(429, "Demasiadas solicitudes. Inténtalo más tarde."));
    item.count++;
    hits.set(key, item);
    if (item.count > max) {
      res.set("Retry-After", String(Math.ceil((item.until - now) / 1000)));
      return sendError(res, new HttpError(429, "Demasiados intentos. Inténtalo más tarde."));
    }
    next();
  };
}
module.exports = { rateLimit };
