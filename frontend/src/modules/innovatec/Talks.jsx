import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../../shared/api/client.js';
import { usePortal } from '../../shared/portal/PortalContext.jsx';
import { usePortalRoute } from '../../shared/portal/PortalLayout.jsx';
import { Form, Field, TextArea, Heading, Panel, Table, Skeleton, formValues, exportCSV } from '../../shared/portal/ui.jsx';
import { dateLabel } from '../../shared/portal/data.js';
import { Feedback } from './PublicInnova.jsx';
import { useRemote, useAction } from './api.js';
import { teamPath } from './Teams.jsx';
import './innovatec.css';

export function Talks() {
  const { preview, base } = usePortalRoute(), { data, refresh, user } = usePortal();
  const remote = useRemote('/portal/innovatec/platicas', !preview), action = useAction();
  const [selected, setSelected] = useState(''), [id, setId] = useState(() => crypto.randomUUID());
  const [eventId, setEventId] = useState('');
  const [certificateEnabled, setCertificateEnabled] = useState(false), [templateChoice, setTemplateChoice] = useState('');
  const [templates, setTemplates] = useState([]);
  const talk = remote.data?.find(p => p.id === selected), selectedEvent = data.events.find(e => e.id === eventId), event = talk?.evento || selectedEvent;
  useEffect(() => {
    if (preview) return;
    api.get('/portal/certificates/templates').then(response => setTemplates(response.data)).catch(err => {
      action.setError(err.response?.data?.detail || 'No se pudieron cargar las plantillas de certificados.');
    });
  }, [preview]);
  useEffect(() => {
    setCertificateEnabled(Boolean(event?.emite_certificado));
    setTemplateChoice(event?.plantilla_certificado_id || '');
  }, [event?.id, event?.emite_certificado, event?.plantilla_certificado_id]);
  async function save(event) {
    const v = formValues(event);
    const payload = { evento_id: talk?.evento_id || eventId || null, publico: v.publico, contenido: v.contenido, sede: v.sede, evento: { nombre: v.nombre, descripcion: v.descripcion, tipo: v.tipo, departamento: user?.departamento === 'institucional' ? 'innovatec' : user?.departamento || 'innovatec', fecha: v.fecha, hora: v.hora, cupo: Number(v.cupo), precio: Number(v.precio), modalidad: v.modalidad, sede: v.sede, emite_certificado: certificateEnabled, plantilla_certificado_id: certificateEnabled ? templateChoice || null : null, estatus: v.estatus } };
    const result = await action.run(async () => (await api.put(`/portal/innovatec/platicas/${talk?.id || id}`, payload)).data, 'Sesión guardada; usa las inscripciones y asistencia del módulo Eventos.');
    if (result) { remote.setData([...(remote.data || []).filter(p => p.id !== result.id), result]); setSelected(result.id); refresh(); }
  }
  return <div className="innovatec-workspace"><Heading eyebrow="ENLACES ITS / INNOVATEC" title="Pláticas informativas" description="Cada sesión reutiliza el calendario, cupo, inscripciones, asistencia y constancias de Eventos." /><Feedback remote={remote} action={action} />{remote.loading ? <Skeleton /> : <><Panel><Table headings={['Sesión', 'Público', 'Fecha', 'Acción']} empty={!remote.data?.length}>{(remote.data || []).map(p => <tr key={p.id}><td>{p.evento.nombre}</td><td>{p.publico}</td><td>{dateLabel(p.evento.fecha)} {p.evento.hora}</td><td><div className="row"><button className="text-button" onClick={() => setSelected(p.id)}>Editar</button><Link to={`${base}/eventos/inscripciones?evento=${p.evento_id}`}>Inscripciones y asistencia</Link></div></td></tr>)}</Table><button className="button secondary" onClick={() => { setSelected(''); setEventId(''); setId(crypto.randomUUID()); }}>Nueva sesión</button></Panel>{!preview && <Panel title={talk ? 'Editar sesión' : 'Crear sesión'}>{!talk && <Field label="Reutilizar un evento existente (opcional)" value={eventId} onChange={e => setEventId(e.target.value)}><option value="">Crear evento para esta sesión</option>{data.events.map(e => <option key={e.id} value={e.id}>{e.nombre} · {dateLabel(e.fecha)}</option>)}</Field>}  <Form key={talk?.id || eventId || id} className="form-stack" data-unsaved="true" busy={action.busy} onSubmit={save}><Field label="Público" name="publico" defaultValue={talk?.publico || 'alumnos'}><option value="alumnos">Alumnos</option><option value="docentes">Docentes</option></Field><Field label="Nombre de sesión" name="nombre" required defaultValue={event?.nombre || ''} /><TextArea label="Descripción del evento" name="descripcion" required defaultValue={event?.descripcion || ''} /><TextArea label="Contenido informativo" name="contenido" required defaultValue={talk?.contenido || ''} /><div className="form-grid"><Field label="Tipo de evento existente" name="tipo" defaultValue={event?.tipo} required><option value="">Seleccionar tipo</option>{data.eventTypes.map(t => <option key={t}>{t}</option>)}</Field><Field label="Fecha" name="fecha" type="date" required defaultValue={event?.fecha || ''} /><Field label="Hora (Ciudad de México)" name="hora" type="time" required defaultValue={event?.hora || ''} /><Field label="Sede" name="sede" maxLength={300} defaultValue={talk?.sede || ''} /><Field label="Cupo" name="cupo" type="number" min="1" max="10000" step="1" required defaultValue={event?.cupo || ''} /><Field label="Precio" name="precio" type="number" min="0" max="100000" step="0.01" required defaultValue={event?.precio ?? 0} /><Field label="Modalidad" name="modalidad" defaultValue={event?.modalidad || 'Presencial'}>{['Presencial', 'En línea', 'Híbrida'].map(s => <option key={s}>{s}</option>)}</Field><Field label="Estado del evento" name="estatus" defaultValue={event?.estatus || 'Pendiente'}>{['Pendiente', 'Activo', 'Inactivo'].map(s => <option key={s}>{s}</option>)}</Field></div><label className="checkbox-label"><input type="checkbox" checked={certificateEnabled} onChange={event => setCertificateEnabled(event.target.checked)} /> Esta sesión emitirá certificado</label>{certificateEnabled && <><Field label="Diseño de certificado" value={templateChoice} onChange={event => setTemplateChoice(event.target.value)}><option value="">Diseño base profesional</option>{templates.filter(item => item.departamento === 'innovatec').map(item => <option key={item.id} value={item.id}>{item.nombre}</option>)}</Field><Link className="text-link" to={`${base}/certificados`}>Diseñar plantillas</Link></>}<p className="helper">Si falta un tipo de evento, créalo desde Eventos / Tipos antes de guardar. Fechas, cupo y sede deben configurarse con información real.</p><button className="button">Guardar sesión</button></Form></Panel>}</>}</div>;
}

function DiplomaEditor({ preview, action, teams }) {
  const [templates, setTemplates] = useState([]);
  const [templateId, setTemplateId] = useState('');
  const [name, setName] = useState('Diploma institucional');
  const [scope, setScope] = useState('global');
  const [year, setYear] = useState(new Date().getFullYear());
  const [teamId, setTeamId] = useState('');
  const [selected, setSelected] = useState(null);
  const [dragging, setDragging] = useState(false);
  const canvasRef = useRef(null);
  const [elements, setElements] = useState([
    { id: 'title', type: 'text', text: 'DIPLOMA', x: 110, y: 84, width: 200, height: 44, fontSize: 28, color: '#700020', align: 'center', bold: true },
    { id: 'recipient', type: 'text', text: 'Se otorga a {{nombre}}', x: 70, y: 180, width: 280, height: 70, fontSize: 20, color: '#2b2b2e', align: 'center', bold: true },
    { id: 'body', type: 'text', text: 'por su participación como {{tipo}} en el proyecto {{proyecto}}', x: 70, y: 280, width: 280, height: 90, fontSize: 14, color: '#2b2b2e', align: 'center', bold: false },
  ]);

  async function loadTemplates() {
    if (preview) return;
    const response = await api.get('/portal/innovatec/diploma-plantillas');
    setTemplates(response.data);
  }
  useEffect(() => { loadTemplates(); }, [preview]);

  function chooseTemplate(template) {
    setTemplateId(template.id);
    setName(template.nombre);
    setScope(template.alcance);
    setYear(template.anio || new Date().getFullYear());
    setTeamId(template.equipo_id || '');
    setElements(template.configuracion?.elements || []);
  }

  function addElement(type = 'text') {
    const id = crypto.randomUUID();
    setElements(items => [...items, type === 'image'
      ? { id, type, src: '', x: 170, y: 30, width: 80, height: 80 }
      : { id, type, text: 'Nuevo texto', x: 110, y: 300, width: 200, height: 40, fontSize: 16, color: '#2b2b2e', align: 'center', bold: false }]);
    setSelected(id);
  }

  function updateElement(id, patch) {
    setElements(items => items.map(item => item.id === id ? { ...item, ...patch } : item));
  }

  function uploadElement(id, file) {
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      action.fail?.('La imagen debe pesar máximo 2 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => updateElement(id, { src: String(reader.result) });
    reader.readAsDataURL(file);
  }

  function moveElement(event) {
    if (!dragging || !selected || !canvasRef.current) return;
    const rect = canvasRef.current.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width) * 420;
    const y = ((event.clientY - rect.top) / rect.height) * 594;
    const item = elements.find(element => element.id === selected);
    if (!item) return;
    updateElement(selected, {
      x: Math.max(0, Math.min(420 - item.width, x - item.width / 2)),
      y: Math.max(0, Math.min(594 - item.height, y - item.height / 2)),
    });
  }

  async function saveTemplate() {
    if (preview) return;
    if (!name.trim()) return;
    const id = templateId || crypto.randomUUID();
    const payload = {
      nombre: name.trim(),
      alcance: scope,
      anio: scope === 'anio' ? Number(year) : null,
      equipo_id: scope === 'evento' ? teamId || null : null,
      configuracion: { elements },
    };
    const result = await action.run(
      async () => (await api.put(`/portal/innovatec/diploma-plantillas/${id}`, payload)).data,
      'Plantilla del diploma guardada.',
    );
    if (result) {
      setTemplateId(result.id);
      await loadTemplates();
    }
  }

  const selectedElement = elements.find(element => element.id === selected);

  return <Panel title="Diseño editable del diploma" className="diploma-editor-panel">
    <div className="diploma-editor-layout">
      <aside className="diploma-toolbox">
        <Field label="Plantilla guardada" value={templateId} onChange={event => {
          const template = templates.find(item => item.id === event.target.value);
          if (template) chooseTemplate(template);
          else { setTemplateId(''); setElements([]); }
        }}><option value="">Nueva plantilla</option>{templates.map(template => <option key={template.id} value={template.id}>{template.nombre}</option>)}</Field>
        <Field label="Nombre de la plantilla" value={name} onChange={event => setName(event.target.value)} />
        <Field label="Aplicar a" value={scope} onChange={event => setScope(event.target.value)}><option value="global">Todos los diplomas</option><option value="anio">Un año de convocatoria</option><option value="evento">Un equipo / evento específico</option></Field>
        {scope === 'anio' && <Field label="Año" type="number" min="2000" max="2100" value={year} onChange={event => setYear(event.target.value)} />}
        {scope === 'evento' && <Field label="Equipo" value={teamId} onChange={event => setTeamId(event.target.value)} required><option value="">Selecciona un equipo</option>{teams.map(team => <option key={team.equipo_id} value={team.equipo_id}>{team.proyecto} · {team.folio}</option>)}</Field>}
        <div className="diploma-tools">
          <button type="button" className="button secondary small" onClick={() => addElement('text')}>+ Texto</button>
          <button type="button" className="button secondary small" onClick={() => addElement('image')}>+ Imagen</button>
        </div>
        {selectedElement && <div className="diploma-properties">
          <h3>Elemento seleccionado</h3>
          {selectedElement.type === 'text' && <>
            <TextArea label="Contenido" value={selectedElement.text} onChange={event => updateElement(selected, { text: event.target.value })} />
            <div className="form-grid">
              <Field label="Tamaño" type="number" min="6" max="72" value={selectedElement.fontSize} onChange={event => updateElement(selected, { fontSize: Number(event.target.value) })} />
              <Field label="Color" type="color" value={selectedElement.color} onChange={event => updateElement(selected, { color: event.target.value })} />
              <Field label="Alineación" value={selectedElement.align} onChange={event => updateElement(selected, { align: event.target.value })}><option value="left">Izquierda</option><option value="center">Centro</option><option value="right">Derecha</option></Field>
              <label className="checkbox-label"><input type="checkbox" checked={selectedElement.bold} onChange={event => updateElement(selected, { bold: event.target.checked })} /> Texto en negrita</label>
            </div>
          </>}
          {selectedElement.type === 'image' && <Field label="Logo, sello o firma (PNG/JPG, máx. 2 MB)" type="file" accept="image/png,image/jpeg" onChange={event => uploadElement(selected, event.target.files?.[0])} />}
          <div className="form-grid">
            <Field label="X" type="number" min="0" max="420" value={Math.round(selectedElement.x)} onChange={event => updateElement(selected, { x: Number(event.target.value) })} />
            <Field label="Y" type="number" min="0" max="594" value={Math.round(selectedElement.y)} onChange={event => updateElement(selected, { y: Number(event.target.value) })} />
            <Field label="Ancho" type="number" min="20" max="420" value={Math.round(selectedElement.width)} onChange={event => updateElement(selected, { width: Number(event.target.value) })} />
            <Field label="Alto" type="number" min="20" max="594" value={Math.round(selectedElement.height)} onChange={event => updateElement(selected, { height: Number(event.target.value) })} />
          </div>
          <button type="button" className="text-button danger" onClick={() => { setElements(items => items.filter(item => item.id !== selected)); setSelected(null); }}>Eliminar elemento</button>
        </div>}
        <button type="button" className="button" disabled={preview || action.busy || (scope === 'evento' && !teamId)} onClick={saveTemplate}>{action.busy ? 'Guardando…' : 'Guardar plantilla'}</button>
      </aside>
      <div className="diploma-workspace">
        <div className="diploma-canvas" ref={canvasRef} onPointerMove={moveElement} onPointerUp={() => setDragging(false)}>
          {elements.map(element => <div key={element.id} className={`diploma-element ${selected === element.id ? 'selected' : ''}`}
            style={{ left: element.x, top: element.y, width: element.width, height: element.height, fontSize: element.fontSize, color: element.color, textAlign: element.align, fontWeight: element.bold ? 700 : 400 }}
            onPointerDown={event => { event.preventDefault(); setSelected(element.id); setDragging(true); event.currentTarget.setPointerCapture?.(event.pointerId); }}>
            {element.type === 'image'
              ? element.src ? <img src={element.src} alt="Elemento gráfico del diploma" /> : <span>Logo / sello / firma</span>
              : element.text.replace('{{nombre}}', 'Nombre del participante').replace('{{tipo}}', 'participante').replace('{{proyecto}}', 'Nombre del proyecto').replace('{{equipo}}', 'Equipo').replace('{{anio}}', String(year)).replace('{{folio}}', 'FOLIO').replace('{{fecha}}', '29/11/2026')}
          </div>)}
        </div>
      </div>
    </div>
  </Panel>;
}
export function Diplomas() {
  const { preview, base, role } = usePortalRoute(), action = useAction();
  const [year, setYear] = useState(''), [state, setState] = useState(''), [offset, setOffset] = useState(0);
  const query = new URLSearchParams({ offset, limit: 50, ...(year ? { anio: year } : {}), ...(state ? { estado: state } : {}) });
  const remote = useRemote(`/portal/innovatec/diplomas?${query}`, !preview), rows = remote.data?.items || [];
  const uniqueTeams = rows.reduce((items, row) => {
    if (!items.some(item => item.equipo_id === row.equipo_id)) {
      items.push({ equipo_id: row.equipo_id, proyecto: row.proyecto, folio: row.folio });
    }
    return items;
  }, []);
  return <div className="innovatec-workspace"><Heading eyebrow="ENLACES ITS / INNOVATEC" title="Diplomas de participantes y asesores" description="Diseña una plantilla, guarda su alcance y registra la generación o entrega." /><Feedback action={action} remote={remote} />
    {!preview && <DiplomaEditor preview={preview} action={action} teams={uniqueTeams} />}
    <Panel><div className="filters"><Field label="Año" type="number" min="2000" max="2100" step="1" value={year} onChange={e => { setYear(e.target.value); setOffset(0); }} /><Field label="Entrega" value={state} onChange={e => { setState(e.target.value); setOffset(0); }}><option value="">Todos</option>{['pendiente', 'generado', 'entregado'].map(s => <option key={s}>{s}</option>)}</Field><button className="button secondary" onClick={() => exportCSV('diplomas-innovatec.csv', ['Folio', 'Proyecto', 'Nombre', 'Tipo', 'Correo', 'Estado', 'Fecha'], rows.map(m => [m.folio, m.proyecto, m.nombre, m.tipo, m.correo, m.diploma_estado, m.diploma_fecha]))}>Exportar página CSV</button></div>{remote.loading ? <Skeleton /> : <Table headings={['Proyecto / folio', 'Nombre / tipo', 'Estado', 'Entrega']} empty={!rows.length}>{rows.map(m => <tr key={m.id}><td><Link to={teamPath(base, role, m.equipo_id)}>{m.proyecto}</Link><small>{m.folio}</small></td><td>{m.nombre}<small>{m.tipo}</small></td><td>{m.diploma_estado}</td><td><Form key={`${m.id}-${m.diploma_estado}-${m.diploma_fecha}`} busy={action.busy} onSubmit={async event => { const v = formValues(event); const result = await action.run(async () => (await api.put(`/portal/innovatec/integrantes/${m.id}/diploma`, { estado: v.estado, fecha: v.fecha || null, estado_anterior: m.diploma_estado, fecha_anterior: m.diploma_fecha || null })).data); if (result) remote.reload(); }}><Field label={`Estado de diploma de ${m.nombre}`} name="estado" defaultValue={m.diploma_estado}>{['pendiente', 'generado', 'entregado'].map(s => <option key={s}>{s}</option>)}</Field><Field label={`Fecha de entrega de ${m.nombre}`} name="fecha" type="date" defaultValue={m.diploma_fecha || ''} /><button className="button small">Guardar entrega</button></Form></td></tr>)}</Table>}<div className="row"><button className="button secondary" disabled={!offset || remote.loading} onClick={() => setOffset(Math.max(0, offset - 50))}>Anterior</button><span>{remote.data?.total || 0} registros · página {Math.floor(offset / 50) + 1}</span><button className="button secondary" disabled={offset + 50 >= (remote.data?.total || 0) || remote.loading} onClick={() => setOffset(offset + 50)}>Siguiente</button></div></Panel></div>;
}
