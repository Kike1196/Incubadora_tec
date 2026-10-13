document.addEventListener("DOMContentLoaded", async () => {
  let user;
  let events = [];
  let registered = new Set();
  let selected = null;
  const left = document.getElementById("lista-izq");
  const right = document.getElementById("lista-der");
  const detail = document.getElementById("lista-alumnos");
  const search = document.getElementById("search-left");
  function card(event) {
    const item = document.createElement("button");
    item.type = "button";
    item.className = "event-card";
    const title = document.createElement("strong");
    title.textContent = event.nombre_evento;
    const info = document.createElement("small");
    info.textContent = `${String(event.fecha_evento).slice(0, 10)} · ${event.inscritos}/${event.cupo} lugares · ${registered.has(event.id_evento) ? "Inscrito" : "Sin inscripción"}`;
    item.append(title, info);
    item.addEventListener("click", () => show(event));
    return item;
  }
  function render() {
    left.replaceChildren(); right.replaceChildren();
    const date = new Date();
    const today = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
    const filter = search.value.trim().toLocaleLowerCase("es");
    for (const event of events) {
      if (event.nombre_evento.toLocaleLowerCase("es").includes(filter)) left.append(card(event));
      if (String(event.fecha_evento).slice(0, 10) === today) right.append(card(event));
    }
    if (!left.children.length) left.textContent = "No hay eventos que coincidan con la búsqueda.";
    if (!right.children.length) right.textContent = "No hay eventos para hoy.";
  }
  async function load() {
    const responses = await Promise.all([FormTools.fetch("/api/eventos"), FormTools.fetch(`/api/inscripciones/persona/${user.id_persona}`)]);
    events = await responses[0].json();
    registered = new Set((await responses[1].json()).map(event => event.id_evento));
    render();
    if (selected) {
      const current = events.find(event => event.id_evento === selected);
      if (current) show(current);
    }
  }
  function show(event) {
    selected = event.id_evento;
    document.getElementById("info-evento-seleccionado").style.display = "block";
    document.getElementById("titulo-evento-centro").textContent = event.nombre_evento;
    document.getElementById("badge-cupo").textContent = `Lugares ocupados: ${event.inscritos} / ${event.cupo}`;
    detail.replaceChildren();
    const description = document.createElement("p");
    description.textContent = event.descripcion || "Sin descripción.";
    const button = document.createElement("button");
    button.type = "button";
    const enrolled = registered.has(event.id_evento);
    button.textContent = enrolled ? "Cancelar mi inscripción" : "Inscribirme";
    button.disabled = !enrolled && Number(event.inscritos) >= Number(event.cupo);
    button.addEventListener("click", async () => {
      if (enrolled && !confirm("¿Deseas cancelar tu inscripción?")) return;
      button.disabled = true;
      try {
        await FormTools.fetch("/api/inscripciones", { method: enrolled ? "DELETE" : "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id_evento: event.id_evento, id_persona: user.id_persona }) });
        await load();
      } catch { button.disabled = false; }
    });
    detail.append(description, button);
  }
  search.addEventListener("input", render);
  try {
    user = (await (await FormTools.fetch("/api/session")).json()).user;
    await load();
  } catch { left.textContent = "No se pudieron cargar los eventos. Recarga la página para reintentar."; }
});
