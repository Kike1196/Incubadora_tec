class HttpError extends Error {
  constructor(status, message, field) {
    super(message);
    this.status = status;
    this.field = field;
  }
}

function sendError(res, error) {
  let status = error.status || 500;
  let message = error.status ? error.message : "No se pudo completar la operación. Inténtalo nuevamente.";
  if (error.code === "ER_DUP_ENTRY") {
    status = 409;
    message = "Ya existe un registro con esos datos.";
  } else if (["ER_ROW_IS_REFERENCED_2", "ER_ROW_IS_REFERENCED"].includes(error.code)) {
    status = 409;
    message = "El registro está en uso y no se puede eliminar.";
  } else if (["ER_NO_REFERENCED_ROW_2", "ER_NO_REFERENCED_ROW"].includes(error.code)) {
    status = 400;
    message = "Uno de los registros relacionados no existe.";
  } else if (["ER_DATA_TOO_LONG", "ER_CHECK_CONSTRAINT_VIOLATED", "ER_WARN_DATA_OUT_OF_RANGE", "WARN_DATA_TRUNCATED"].includes(error.code)) {
    status = 400;
    message = "Los datos no cumplen las restricciones del registro.";
  } else if (["ER_LOCK_DEADLOCK", "ER_LOCK_WAIT_TIMEOUT"].includes(error.code)) {
    status = 409;
    message = "Otra solicitud modificó estos datos. Inténtalo nuevamente.";
  }
  if (status === 500) console.error("Fallo interno", { code: error.code || error.name,
    method: res.req?.method, route: res.req?.route?.path || "middleware" });
  return res.status(status).json({ success: false, message, mensaje: message,
    ...(error.field ? { errors: { [error.field]: message } } : {}) });
}

function handler(fn) {
  return async (req, res) => {
    try { await fn(req, res); } catch (error) { sendError(res, error); }
  };
}

module.exports = { HttpError, sendError, handler };
