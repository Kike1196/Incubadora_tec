import { ImageEditor } from '../../shared/EditorialImages.jsx';
import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { usePortal } from '../../shared/portal/PortalContext.jsx';
import { usePortalRoute } from '../../shared/portal/PortalLayout.jsx';
import { dateLabel, money, roleNames, uid } from '../../shared/portal/data.js';
import { Form, Badge, Empty, Field, Heading, Modal, Panel, Table, TextArea, formValues } from '../../shared/portal/ui.jsx';
import { occupied } from '../../shared/events/helpers.js';
import { hasStarted } from '../../shared/portal/schedule.js';
import api from '../../shared/api/client.js';

export function EventManagement({ initialTab = 'eventos' }) {
  const { data, update, remove, addType, notify, confirmAttendance, downloadCertificate, busy } = usePortal();
  const { base } = usePortalRoute();
  const [tab, setTab] = useState(initialTab);
  const [searchParams] = useSearchParams();
  const [eventId, setEventId] = useState(() => {
    const requested = searchParams.get('evento');
    return data.events.some(event => event.id === requested) ? requested : data.events[0]?.id || '';
  });
  const [typeModal, setTypeModal] = useState(false);
  const [deleting, setDeleting] = useState(null);
  const [error, setError] = useState('');
  const event = data.events.find(e => e.id === eventId);
  const registrations = data.registrations.filter(r => r.event === eventId);
  return <><Heading eyebrow="COORDINACIÓN / EVENTOS" title="Gestión de eventos" description="Organiza las actividades que hacen crecer a tu comunidad." action={<Link className="button" to={`${base}/eventos/nuevo`}>+ Nuevo evento</Link>} /><div className="tabs" aria-label="Secciones de eventos">{[['eventos', 'Eventos'], ['tipos', 'Tipos de evento'], ['inscripciones', 'Inscripciones']].map(([id, label]) => <button key={id} className={tab === id ? 'active' : ''} aria-pressed={tab === id} onClick={() => setTab(id)}>{label}</button>)}</div>
    {tab === 'eventos' && <Panel title="Eventos programados"><Table headings={['Evento', 'Tipo', 'Fecha', 'Cupo', 'Precio', 'Certificado', 'Estatus', 'Acciones']} empty={!data.events.length}>{data.events.map(e => <tr key={e.id}><td><strong>{e.nombre}</strong><small>{e.modalidad}</small></td><td>{e.tipo}</td><td className="nowrap">{dateLabel(e.fecha)}</td><td>{occupied(data, e)} / {e.cupo}</td><td>{e.precio ? money(e.precio) : 'Gratuito'}</td><td>{e.emite_certificado ? 'Sí' : 'No'}</td><td><Badge>{e.estatus}</Badge></td><td><div className="row"><Link className="text-link" to={`${base}/eventos/${e.id}/editar`}>Editar</Link><button className="text-button danger" onClick={() => setDeleting(e)}>Desactivar</button></div></td></tr>)}</Table></Panel>}
    {tab === 'tipos' && <Panel><div className="row between"><h2>Tipos de evento</h2><button className="button small" onClick={() => setTypeModal(true)}>+ Nuevo tipo</button></div><Table headings={['Tipo', 'Eventos asociados']}>{data.eventTypes.map(t => <tr key={t}><td>{t}</td><td>{data.events.filter(e => e.tipo === t).length}</td></tr>)}</Table></Panel>}
    {tab === 'inscripciones' && <Panel title="Personas inscritas"><Field label="Selecciona un evento" value={eventId} onChange={e => setEventId(e.target.value)}>{data.events.map(e => <option key={e.id} value={e.id}>{e.nombre}</option>)}</Field><Table headings={['Nombre', 'Correo', 'Rol', 'Estatus', 'Asistencia', 'Acción']} empty={!registrations.length}>{registrations.map(r => { const user = data.users.find(u => u.id === r.user); return <tr key={r.id}><td>{user?.nombre || 'Usuario de demostración'}</td><td>{user?.correo || '—'}</td><td>{roleNames[user?.rol] || '—'}</td><td><Badge>{r.estatus}</Badge></td><td>{r.asistio ? 'Confirmada' : 'Sin confirmar'}</td><td><div className="row">{event && hasStarted(event.fecha, event.hora) && <button className="text-button" disabled={busy} onClick={async () => { if (await confirmAttendance(r.id, !r.asistio)) notify(r.asistio ? 'Asistencia corregida.' : 'Asistencia confirmada.'); }}>{r.asistio ? 'Corregir asistencia' : 'Confirmar asistencia'}</button>}{r.asistio && event?.emite_certificado && <button className="text-button" onClick={() => downloadCertificate(r)}>Descargar certificado</button>}<button className="text-button danger" disabled={busy || r.asistio} onClick={async () => { if (await remove('registrations', r.id)) notify('Inscripción cancelada.'); }}>Quitar</button></div></td></tr>; })}</Table>{event && <p className="helper">{occupied(data, event)} de {event.cupo} lugares ocupados. </p>}</Panel>}
    {typeModal && <Modal title="Nuevo tipo de evento" onClose={() => setTypeModal(false)}><Form className="form-stack" onSubmit={async e => { e.preventDefault(); const name = formValues(e).nombre.trim(); if (!name || data.eventTypes.some(t => t.toLowerCase() === name.toLowerCase())) { setError('Escribe un tipo nuevo que no esté en el catálogo.'); return; } if (await addType(name)) { setTypeModal(false); setError(''); } }}><Field label="Nombre" name="nombre" required maxLength={60} />{error && <p className="error" role="alert">{error}</p>}<button className="button">Guardar tipo</button></Form></Modal>}
    {deleting && <Modal title="Desactivar evento" onClose={() => setDeleting(null)}><p>Se cerrarán las nuevas inscripciones de <strong>{deleting.nombre}</strong>. Se conservarán los registros existentes.</p><div className="form-actions"><button className="button secondary" onClick={() => setDeleting(null)}>Cancelar</button><button className="button" onClick={async () => { if (await update('events', { ...deleting, estatus: 'Inactivo' })) { setDeleting(null); notify('Evento desactivado.'); } }}>Desactivar</button></div></Modal>}
  </>;
}
export function EventForm() {
  const { id } = useParams();
  const { data, update, notify, paymentsMode, refresh, user } = usePortal();
  const { base } = usePortalRoute();
  const navigate = useNavigate();
  const existing = data.events.find(e => e.id === id);
  const [paid, setPaid] = useState(Boolean(existing?.precio));
  const [certificateEnabled, setCertificateEnabled] = useState(Boolean(existing?.emite_certificado));
  const [departmentChoice, setDepartmentChoice] = useState(existing?.departamento || (user?.departamento === 'innovatec' ? 'innovatec' : 'incubadora'));
  const [templateChoice, setTemplateChoice] = useState(existing?.plantilla_certificado_id || '');
  const [templates, setTemplates] = useState([]);
  const [error, setError] = useState('');
  useEffect(() => {
    api.get('/portal/certificates/templates').then(response => setTemplates(response.data)).catch(err => {
      setError(typeof err.response?.data?.detail === 'string' ? err.response.data.detail : 'No se pudieron cargar las plantillas de certificados.');
    });
  }, []);
  async function submit(e) {
    e.preventDefault(); const values = formValues(e);
    if (existing && Number(values.cupo) < occupied(data, existing)) { setError('El cupo no puede ser menor que las inscripciones existentes.'); return; }
    const savedId = existing?.id || uid();
    const form = e.currentTarget;
    const emitsCertificate = form.elements.namedItem('emite_certificado').checked;
    if (!await update('events', { ...existing, ...values, id: savedId, departamento: departmentChoice,
      sede: values.sede || '', emite_certificado: emitsCertificate,
      plantilla_certificado_id: emitsCertificate ? values.plantilla_certificado_id || null : null,
      cupo: Number(values.cupo), precio: paid ? Number(values.precio) : 0, ocupados: existing?.ocupados || 0 })) return;
    notify('Evento guardado. Ya puedes agregar imágenes y flyers.'); navigate(existing ? `${base}/eventos` : `${base}/eventos/${savedId}/editar`);
  }
  if (id && !existing) return <Empty>Evento no encontrado.</Empty>;
  return (
    <>
      <Heading
        title={existing ? 'Editar evento' : 'Nuevo evento'}
        description="Define la actividad, los lugares disponibles y su modalidad de inscripción. Horarios de Ciudad de México."
      />
      <Form className="form-stack" onSubmit={submit}>
        <Panel title="Datos del evento">
          <div className="form-stack">
            <Field label="Nombre del evento" name="nombre" required maxLength={160} defaultValue={existing?.nombre} />
            <TextArea label="Descripción" name="descripcion" required maxLength={3000} defaultValue={existing?.descripcion} />
            <div className="form-grid">
              <Field label="Tipo" name="tipo" defaultValue={existing?.tipo}>
                {data.eventTypes.map(t => <option key={t}>{t}</option>)}
              </Field>
              <Field label="Cupo" name="cupo" type="number" min="1" max="10000" required defaultValue={existing?.cupo || 30} />
              <Field label="Fecha" name="fecha" type="date" required defaultValue={existing?.fecha} />
              <Field label="Hora" name="hora" type="time" required defaultValue={existing?.hora || '09:00'} />
              <Field label="Modalidad" name="modalidad" defaultValue={existing?.modalidad || 'Presencial'}>
                {['Presencial', 'En línea', 'Híbrida'].map(t => <option key={t}>{t}</option>)}
              </Field>
              <Field label="Lugar o sede" name="sede" maxLength={300} defaultValue={existing?.sede || ''} />
              <Field label="Estatus" name="estatus" defaultValue={existing?.estatus || 'Activo'}>
                {['Activo', 'Pendiente', 'Inactivo'].map(t => <option key={t}>{t}</option>)}
              </Field>
            </div>
          </div>
        </Panel>
        <Panel title="Certificado o diploma">
          {user?.departamento === 'institucional' && !existing
            ? <Field label="Departamento responsable" value={departmentChoice} onChange={event => { setDepartmentChoice(event.target.value); setTemplateChoice(''); }}><option value="incubadora">Incubadora</option><option value="innovatec">InnovaTec</option></Field>
            : <><input type="hidden" name="departamento" value={existing?.departamento || departmentChoice} /><p className="helper">Departamento responsable: {departmentChoice === 'innovatec' ? 'InnovaTec' : 'Incubadora'}.</p></>}
          <label className="checkbox-label">
            <input type="checkbox" name="emite_certificado" checked={certificateEnabled} onChange={event => setCertificateEnabled(event.target.checked)} />
            Esta actividad emitirá certificado o diploma
          </label>
          {certificateEnabled && <>
            <Field label="Diseño" name="plantilla_certificado_id" value={templateChoice} onChange={event => setTemplateChoice(event.target.value)}>
              <option value="">Diseño base profesional</option>
              {templates.filter(template => template.departamento === departmentChoice).map(template => <option key={template.id} value={template.id}>{template.nombre}</option>)}
            </Field>
            <p className="helper">El certificado se habilita tras confirmar la asistencia. Puedes usar el diseño base o crear una plantilla con fondo PDF/imagen.</p>
            <Link className="text-link" to={`${base}/certificados`}>Diseñar plantillas</Link>
          </>}
        </Panel>
        <Panel title="Material visual">
          <ImageEditor kind="event" itemId={existing?.id} onChanged={refresh} />
        </Panel>
        <Panel title="Inscripción y cobro">
          <label className="checkbox-label">
            <input type="checkbox" checked={paid} onChange={e => setPaid(e.target.checked)} /> Este evento requiere pago
          </label>
          {paid && (
            <div className="form-grid">
              <Field label="Precio por persona (MXN)" name="precio" type="number" min="1" max="100000" step="0.01" required defaultValue={existing?.precio || 350} />
              <Field label="Banco" name="banco_pago" maxLength={160} required defaultValue={existing?.banco_pago || ''} />
              <Field label="Titular de la cuenta" name="titular_pago" maxLength={160} required defaultValue={existing?.titular_pago || ''} />
              <Field label="Número de cuenta o CLABE" name="cuenta_pago" maxLength={100} required defaultValue={existing?.cuenta_pago || ''} />
            </div>
          )}
          <p className="helper">
            {paid
              ? paymentsMode === 'deposito'
                ? 'El participante enviará un comprobante de depósito o transferencia para revisión de coordinación.'
                : paymentsMode === 'prueba'
                  ? 'El lugar se confirma después del pago de prueba. No se realizan cobros reales.'
                  : 'Los cobros están deshabilitados. Puedes guardar el evento, pero las inscripciones con pago no estarán disponibles hasta configurar el depósito o proveedor.'
              : 'La inscripción no tiene costo y se confirma al reservar un lugar.'}
          </p>
        </Panel>
        {error && <p className="error" role="alert">{error}</p>}
        <div className="form-actions">
          <Link className="button secondary" to={`${base}/eventos`}>Cancelar</Link>
          <button className="button">Guardar evento</button>
        </div>
      </Form>
    </>
  );
}
