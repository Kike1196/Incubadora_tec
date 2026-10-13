document.addEventListener("DOMContentLoaded", () => {
  const select = document.createElement("select");
  select.id = "rangoDisponibilidad";
  select.setAttribute("aria-label", "Seleccionar un rango guardado de disponibilidad");
  const tutor = document.getElementById("tutor");
  const day = document.getElementById("dia");
  tutor.parentElement.append(select);
  function refresh() {
    select.replaceChildren(new Option("Selecciona un rango guardado", ""));
    for (const record of disponibilidades.filter(item => String(item.id_usuario) === tutor.value && item.dia === day.value)) {
      select.add(new Option(`${record.hora_inicio.slice(0, 5)}–${record.hora_fin.slice(0, 5)}`, record.id_disponibilidad));
    }
    select.value = disponibilidadSeleccionada || "";
  }
  select.addEventListener("change", () => {
    const record = disponibilidades.find(item => String(item.id_disponibilidad) === select.value);
    disponibilidadSeleccionada = record?.id_disponibilidad || null;
    if (record) {
      document.getElementById("hora").value = record.hora_inicio.slice(0, 5);
      document.getElementById("hora_fin").value = record.hora_fin.slice(0, 5);
    }
  });
  for (const field of [tutor, day]) field.addEventListener("change", () => { disponibilidadSeleccionada = null; refresh(); });
  document.getElementById("calendar-body").addEventListener("click", refresh);
  // The existing loader updates its shared array; update choices after each successful load.
  const original = cargarDisponibilidades;
  cargarDisponibilidades = async (...args) => { await original(...args); refresh(); };
  refresh();
});
