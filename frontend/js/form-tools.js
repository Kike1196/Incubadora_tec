/* Shared transport and accessible feedback for the existing static pages. */
window.FormTools = (() => {
  const pending = new Set();
  const nativeFetch = window.fetch.bind(window);
  const escapeHtml = value => String(value ?? "").replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);
  function date(value) {
    if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}/.test(value)) {
      const [year, month, day] = value.slice(0, 10).split("-").map(Number);
      return new Date(year, month - 1, day);
    }
    return new Date(value);
  }
  function message(text, error = true) {
    let box = document.getElementById("form-feedback");
    if (!box) {
      box = document.createElement("p");
      box.id = "form-feedback";
      box.setAttribute("role", "status");
      box.setAttribute("aria-live", "polite");
      document.body.prepend(box);
    }
    box.textContent = text;
    box.style.color = error ? "#a00000" : "#146b32";
    box.tabIndex = -1;
    if (error) box.focus();
  }
  function validate(body) {
    const lengths = { nombre: 100, apellido: 100, correo: 150, telefono: 20, rfc: 13, curp: 18, colonia: 100, cp: 5, calle: 150, no_control: 20, nombre_proyecto: 150, nombre_tarea: 150, nombre_evento: 150, nombreRol: 30, nombreTipoE: 100, hitos: 150, descripcion: 16000, descripcion_tarea: 16000, notas: 16000, comentario: 16000 };
    for (const [field, max] of Object.entries(lengths)) {
      if (typeof body[field] === "string" && [...body[field].trim()].length > max) throw new Error(`El campo ${field} admite hasta ${max} caracteres.`);
    }
    for (const field of ["nombre", "apellido"]) if (body[field] !== undefined && !/^[\p{L}\p{M}]+(?:[\s'’\-][\p{L}\p{M}]+)*$/u.test(body[field].trim().replace(/\s+/gu, " "))) throw new Error(`El campo ${field} admite letras, espacios, apóstrofes y guiones.`);
    if (body.correo !== undefined && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/u.test(body.correo.trim())) throw new Error("El correo electrónico no tiene un formato válido.");
    if (body.telefono && (!/^\+?[\d ()-]+$/.test(body.telefono) || body.telefono.replace(/\D/g, "").length < 10)) throw new Error("El teléfono debe contener entre 10 y 20 caracteres y no admite letras.");
    if (body.rfc && !/^[A-ZÑ&]{3,4}\d{6}[A-Z0-9]{3}$/i.test(body.rfc.trim())) throw new Error("El RFC no tiene un formato válido.");
    if (body.curp && !/^[A-Z][AEIOUX][A-Z]{2}\d{6}[HM][A-Z]{5}[A-Z0-9]\d$/i.test(body.curp.trim())) throw new Error("La CURP no tiene un formato válido.");
    if (body.cp && !/^\d{5}$/.test(body.cp)) throw new Error("El código postal debe contener cinco dígitos.");
    for (const field of ["fecha", "fecha_nacimiento", "fecha_evento"]) {
      if (!body[field]) continue;
      const value = body[field];
      const parsed = new Date(`${value}T12:00:00Z`);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || !Number.isFinite(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== value) throw new Error(`El campo ${field} contiene una fecha inexistente.`);
    }
    if (body.hora_inicio && body.hora_fin && body.hora_fin <= body.hora_inicio) throw new Error("La hora final debe ser posterior a la inicial.");
  }
  async function request(input, options = {}) {
    const method = (options.method || "GET").toUpperCase();
    const writing = !["GET", "HEAD"].includes(method);
    const key = `${method}:${input}:${options.body || ""}`;
    if (pending.has(key) && writing) throw new Error("La solicitud ya se está procesando.");
    let buttons = [];
    try {
      if (writing && options.body) {
        const body = JSON.parse(options.body);
        validate(body);
        if (!String(input).endsWith("/login")) {
          for (const field of ["password", "contrasena"]) if (body[field] && (body[field].length < 8 || body[field].length > 128)) throw new Error("La contraseña debe contener entre 8 y 128 caracteres.");
        }
        // Form controls produce strings; convert only documented numeric fields.
        for (const field of ["id_usuario", "id_persona", "id_proyecto", "id_tutor", "id_tutoria", "id_disponibilidad", "id_tipos_eve", "id_rol", "id_especialidad", "especialidad", "id_tarea", "id_evento", "id_usuario_emisor", "dependientes_eco", "cupo", "progreso", "ingresos"]) {
          if (typeof body[field] === "string" && /^(0|[1-9]\d*)(\.\d{1,2})?$/.test(body[field])) body[field] = Number(body[field]);
        }
        if (Array.isArray(body.socios)) body.socios = body.socios.map(socio => ({ ...socio, id_persona: Number(socio.id_persona) }));
        options = { ...options, body: JSON.stringify(body) };
      }
      pending.add(key);
      if (writing) {
        buttons = [...document.querySelectorAll("button")].map(button => [button, button.disabled]);
        for (const [button] of buttons) { button.disabled = true; button.setAttribute("aria-busy", "true"); }
        message("Procesando solicitud…", false);
      }
      const response = await nativeFetch(input, { ...options, credentials: "same-origin" });
      if (!response.ok) {
        const data = await response.clone().json().catch(() => ({}));
        if (response.status === 401 && !String(input).endsWith("/login")) {
          localStorage.clear();
          window.location.assign("/auth/login.html");
        }
        throw new Error(data.message || data.mensaje || `No se pudo completar la solicitud (${response.status}).`);
      }
      if (writing) message("La operación se completó correctamente.", false);
      return response;
    } catch (error) {
      const text = error instanceof TypeError ? "No se pudo conectar con el servidor. Tus datos se conservaron; inténtalo nuevamente." : error.message;
      message(text);
      throw error;
    } finally {
      pending.delete(key);
      for (const [button, disabled] of buttons) { button.disabled = disabled; button.removeAttribute("aria-busy"); }
    }
  }
  document.addEventListener("DOMContentLoaded", () => {
    document.querySelectorAll("input, select, textarea").forEach((field, index) => {
      if (!field.id) field.id = `form-field-${index}`;
      const label = field.closest(".form-group")?.querySelector("label");
      if (label && !label.htmlFor && label.closest(".form-group").querySelectorAll("input, select, textarea").length === 1) label.htmlFor = field.id;
      if (!field.labels?.length && !field.hasAttribute("aria-label")) field.setAttribute("aria-label", field.placeholder || field.name || field.id);
    });
    document.querySelectorAll("input[type=month]").forEach(field => { if (field.value === "2023-01") field.value = new Date().toISOString().slice(0, 7); });
  });
  document.addEventListener("click", event => {
    const button = event.target.closest("button, a");
    if (button && /logout|cerrar sesi[oó]n/i.test(`${button.id} ${button.textContent}`)) {
      event.preventDefault(); event.stopImmediatePropagation();
      if (!confirm("¿Deseas cerrar sesión?")) return;
      request("/api/logout", { method: "POST" }).then(() => { localStorage.clear(); window.location.assign("/auth/login.html"); }).catch(() => {});
    }
  }, true);
  window.addEventListener("unhandledrejection", event => { message(event.reason?.message || "No se pudo completar la operación."); event.preventDefault(); });
  return { fetch: request, escapeHtml, message, validate, date };
})();
