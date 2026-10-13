document.addEventListener("DOMContentLoaded", async () => {
  const month = document.getElementById("mes");
  const calendar = document.getElementById("calendar-body");
  const list = document.querySelector(".tutorias .lista");
  let records = [];
  let selectedDate;
  const current = new Date();
  month.value = `${current.getFullYear()}-${String(current.getMonth() + 1).padStart(2, "0")}`;
  function render() {
    const [year, number] = month.value.split("-").map(Number);
    if (!year || !number) return;
    const first = new Date(year, number - 1, 1).getDay();
    const last = new Date(year, number, 0).getDate();
    calendar.replaceChildren();
    for (let index = 0; index < Math.ceil((first + last) / 7) * 7; index++) {
      if (index % 7 === 0) calendar.append(document.createElement("tr"));
      const cell = document.createElement("td");
      const day = index - first + 1;
      if (day > 0 && day <= last) {
        const date = `${month.value}-${String(day).padStart(2, "0")}`;
        const button = document.createElement("button");
        button.type = "button";
        button.textContent = day;
        button.setAttribute("aria-label", `Mostrar tutorías del ${date}`);
        if (records.some(record => String(record.fecha).slice(0, 10) === date)) cell.classList.add("con-disponibilidad");
        button.addEventListener("click", () => { selectedDate = date; renderList(); });
        cell.append(button);
      }
      calendar.lastElementChild.append(cell);
    }
    renderList();
  }
  function renderList() {
    list.replaceChildren();
    const filtered = records.filter(record => String(record.fecha).startsWith(selectedDate || month.value));
    for (const record of filtered) {
      const item = document.createElement("p");
      item.className = "item";
      item.textContent = `${String(record.fecha).slice(0, 10)} ${record.hora_inicio.slice(0, 5)}–${record.hora_fin.slice(0, 5)} · ${record.nombre_proyecto} · ${record.nombre_tutor || record.nombre_emprendedor || ""}`;
      list.append(item);
    }
    if (!filtered.length) list.textContent = "No hay tutorías en el período seleccionado.";
  }
  month.addEventListener("change", () => { selectedDate = null; render(); });
  try {
    const user = (await (await FormTools.fetch("/api/session")).json()).user;
    const path = ["Administrador", "Coordinador"].includes(user.nombre_rol) ? "/api/tutorias/tutorias-listado" : `/api/tutorias/tutorias/usuario/${user.id_usuario}`;
    records = await (await FormTools.fetch(path)).json();
    render();
  } catch { list.textContent = "No se pudo cargar el historial. Recarga la página para reintentar."; }
});
