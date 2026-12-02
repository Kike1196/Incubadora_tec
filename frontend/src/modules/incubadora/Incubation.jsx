import { useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import api from '../../shared/api/client.js';
import { usePortal } from '../../shared/portal/PortalContext.jsx';
import { usePortalRoute } from '../../shared/portal/PortalLayout.jsx';
import { Field, TextArea, Form, Heading, Panel, Table, Badge, Skeleton, Stepper, formValues, exportCSV } from '../../shared/portal/ui.jsx';
import { today, uid } from '../../shared/portal/data.js';
import { useRemote, useAction, downloadAsset } from '../innovatec/api.js';
import PublicLayout from '../publico/PublicLayout.jsx';
import { phoneError } from '../../shared/registration/validation.js';
import { PublicFAQ } from '../difusion/Outreach.jsx';
import './incubation.css';

const stages = ['Diagnosticar', 'Validar', 'Vender', 'Formalizar y seguir'];
const profiles = ['idea de negocio', 'proyecto académico', 'negocio digital', 'emprendimiento', 'público externo'];
const needs = ['cliente / mercado / validación', 'estrategia comercial / ventas', 'cómo iniciar / modelo de negocio', 'legal / SAT / marca', 'seguimiento / mentoría', 'costos / precios', 'financiamiento', 'tecnología'];
const statuses = { activo: 'Activo', en_seguimiento: 'En seguimiento', pausado: 'Pausado', concluido: 'Concluido', formalizado: 'Formalizado' };
const attentionTypes = { diagnostico: 'Diagnóstico', asesoria: 'Asesoría', seguimiento: 'Seguimiento', canalizacion: 'Canalización', cierre: 'Cierre', recuperacion: 'Recuperación' };
export { statuses as incubationStatuses, attentionTypes as incubationAttentionTypes };
const progressStates = { pendiente: 'Pendiente', en_curso: 'En curso', cumplido: 'Cumplido' };
const options = values => values.map(value => <option key={value}>{value}</option>);
const feedback = (remote, action) => <>{remote?.error && <p role="alert" className="error">{remote.error}</p>}{action?.error && <p role="alert" className="error">{action.error}</p>}{action?.notice && <p role="status" className="notice">{action.notice}</p>}</>;

export function SimplifiedRegistrationForm({ onRegistered }) {
  const { user } = usePortal();
  const config = useRemote('/public/incubadora/configuracion');
  const action = useAction();
  const identity = useRef(uid());
  const [participantType, setParticipantType] = useState('alumno');
  const [hasPartners, setHasPartners] = useState(false);
  const [otherNeed, setOtherNeed] = useState(false);
  const [current, setCurrent] = useState(null);

  async function save(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const fields = formValues(event);
    const phone = phoneError(fields.telefono);
    const selectedNeeds = new FormData(form).getAll('necesidades');
    if (phone) {
      action.setError(phone);
      return;
    }
    if (!selectedNeeds.length) {
      action.setError('Selecciona al menos una necesidad de apoyo.');
      return;
    }
    if (otherNeed && !fields.otro_necesidad?.trim()) {
      action.setError('Describe la otra necesidad de apoyo.');
      return;
    }
    const projectStages = {
      idea: 'idea',
      prototipo: 'idea',
      'validación con clientes': 'idea',
      'ya opera / vende': 'negocio ya iniciado',
    };
    const needMap = {
      'Definir modelo de negocio': 'cómo iniciar / modelo de negocio',
      'Estudio de mercado': 'cliente / mercado / validación',
      'Costos y finanzas': 'costos / precios',
      'Validar idea o prototipo': 'cliente / mercado / validación',
      'Comercialización': 'estrategia comercial / ventas',
      'Formalización de empresa': 'legal / SAT / marca',
    };
    const payload = {
      version: 0,
      proyecto_id: null,
      registro_id: null,
      nombre: fields.nombre,
      producto_servicio: fields.producto_servicio,
      telefono: fields.telefono,
      tipo_usuario: participantType,
      institucion: fields.institucion,
      carrera: fields.carrera,
      semestre: null,
      socios: hasPartners,
      numero_integrantes: hasPartners ? Number(fields.numero_integrantes) : 0,
      perfil: 'emprendimiento',
      giro: fields.giro,
      etapa_proyecto: fields.etapa_proyecto === 'validación con clientes'
        ? 'validacion con clientes'
        : fields.etapa_proyecto === 'ya opera / vende'
          ? 'ya opera o vende'
          : fields.etapa_proyecto,
      etapa: fields.etapa_proyecto === 'ya opera / vende' ? 'vendiendo o formalizado' : 'antes de vender o formalizar',
      descripcion: fields.problema,
      clientes_principales: fields.clientes,
      diferencia: fields.diferencia,
      objetivo_incubacion: fields.objetivo,
      estado_actual: projectStages[fields.etapa_proyecto],
      necesidades: selectedNeeds.map(need => needMap[need] || need),
      otro_necesidad: otherNeed ? fields.otro_necesidad : '',
      canal_llegada: 'otro',
      proyecto_pausado: false,
      frecuencia: 'cada 15 días',
      modalidad: 'mixta',
      acepto_privacidad: form.elements.acepto_privacidad.checked,
      version_aviso: config.data.version,
    };
    const result = await action.run(
      async () => (await api.post(`/portal/incubadora/registro/${identity.current}`, payload)).data,
      'Proyecto registrado. Conserva el folio y continúa desde Proyectos.',
    );
    if (result) {
      setCurrent(result);
      onRegistered?.(result);
    }
  }

  if (current) return <Panel title="Registro confirmado"><p role="status">Proyecto registrado. Folio: {current.proyecto_id}</p><Link to={`/incubadora/proyectos/${current.proyecto_id}`}>Consultar mi expediente</Link><button className="button secondary" onClick={() => action.run(() => downloadAsset(`/portal/incubadora/diagnosticos/${current.id}/registro.pdf`, 'registro-diagnostico.pdf'), 'Registro PDF descargado.')}>Exportar PDF</button>{feedback(null, action)}</Panel>;

  return <Panel title="Formato de registro inicial">{feedback(config, action)}{config.loading ? <Skeleton /> : !config.data?.aviso_aprobado ? <p>El registro estará disponible al publicar el aviso de privacidad institucional aprobado.</p> : <Form className="form-stack" onSubmit={save} busy={action.busy}>
    <fieldset>
      <legend>1. Datos generales del participante</legend>
      <p><strong>Nombre:</strong> {user?.nombre || 'Inicia sesión para completar el registro'} · <strong>Correo:</strong> {user?.correo || 'No disponible'}</p>
      <div className="form-grid">
        <Field label="Teléfono / WhatsApp" name="telefono" type="tel" minLength={10} maxLength={20} required />
        <Field label="Institución (si aplica)" name="institucion" maxLength={180} />
        <Field label="Carrera / profesión" name="carrera" maxLength={160} />
        <Field label="Perfil" name="tipo_usuario" value={participantType} onChange={event => setParticipantType(event.target.value)}>
          <option value="alumno">Estudiante</option>
          <option value="egresado">Egresado(a)</option>
          <option value="docente">Docente</option>
          <option value="público externo">Público externo</option>
        </Field>
      </div>
      <Field label="¿Participa con socios o equipo?" name="socios" value={hasPartners ? 'si' : 'no'} onChange={event => setHasPartners(event.target.value === 'si')}>{options(['no', 'si'])}</Field>
      {hasPartners && <Field label="Número de integrantes" name="numero_integrantes" type="number" min="1" max="1000" step="1" required />}
    </fieldset>
    <fieldset>
      <legend>2. Información general del proyecto</legend>
      <Field label="Nombre del proyecto o negocio" name="nombre" required maxLength={180} />
      <Field label="Giro" name="giro" required>{options(['Industria / manufactura', 'Comercio', 'Servicios', 'Tecnología', 'Otro'])}</Field>
      <Field label="Etapa actual" name="etapa_proyecto" required>{options(['idea', 'prototipo', 'validación con clientes', 'ya opera / vende'])}</Field>
      <TextArea label="¿Qué problema o necesidad busca resolver?" name="problema" required maxLength={3000} />
      <TextArea label="¿Qué producto o servicio ofrece o propone?" name="producto_servicio" required maxLength={3000} />
      <TextArea label="¿Quiénes serían sus clientes principales?" name="clientes" required maxLength={3000} />
      <TextArea label="¿Qué hace diferente su propuesta frente a otras opciones?" name="diferencia" required maxLength={3000} />
    </fieldset>
    <fieldset>
      <legend>3. Necesidades de apoyo</legend>
      {['Definir modelo de negocio', 'Estudio de mercado', 'Costos y finanzas', 'Validar idea o prototipo', 'Comercialización', 'Formalización de empresa'].map(need => <label className="checkbox-label" key={need}><input type="checkbox" name="necesidades" value={need} />{need}</label>)}
      <label className="checkbox-label"><input type="checkbox" name="necesidades" value="Otro" checked={otherNeed} onChange={event => setOtherNeed(event.target.checked)} />Otro</label>
      {otherNeed && <TextArea label="Especifica otra necesidad" name="otro_necesidad" required maxLength={3000} />}
      <TextArea label="Principal objetivo que desea alcanzar durante la incubación" name="objetivo" required maxLength={3000} />
      <details><summary>Aviso de privacidad vigente</summary><p className="incubation-text">{config.data.aviso_privacidad}</p></details>
      <label className="checkbox-label"><input type="checkbox" name="acepto_privacidad" required />Acepto el aviso de privacidad vigente y confirmo mis datos.</label>
      <button className="button" disabled={action.busy}>Registrar proyecto</button>
    </fieldset>
  </Form>}</Panel>;
}

export function DiagnosticForm({ projectId, registrationId, diagnostic, onSaved, readOnly = false, newRegistration = false, person, exportable = true }) {
  const config = useRemote('/public/incubadora/configuracion'), action = useAction();
  const { user } = usePortal();
  const titular = person || user;
  const identity = useRef(diagnostic?.id || uid());
  const [current, setCurrent] = useState(diagnostic);
  const [student, setStudent] = useState((diagnostic?.datos.tipo_usuario || 'alumno') === 'alumno');
  const [paused, setPaused] = useState(diagnostic?.datos.proyecto_pausado || false);
  const values = current?.datos || {};
  async function save(event) {
    event.preventDefault();
    const form = event.currentTarget, fields = formValues(event);
    const phone = phoneError(fields.telefono);
    if (phone || !new FormData(form).getAll('necesidades').length) {
      action.setError(phone || 'Selecciona al menos una necesidad.'); return;
    }
    const payload = { ...fields, proyecto_id: current ? current.proyecto_id : projectId || null, registro_id: current ? current.registro_id : registrationId || null, version: current?.version || 0, version_aviso: config.data.version, semestre: student ? Number(fields.semestre) : null, proyecto_pausado: paused, motivo_pausa: paused ? fields.motivo_pausa : '', necesidades: new FormData(form).getAll('necesidades'), acepto_privacidad: form.elements.acepto_privacidad.checked };
    const result = await action.run(async () => (await api[newRegistration ? 'post' : 'put'](`/portal/incubadora/${newRegistration ? 'registro' : 'diagnosticos'}/${identity.current}`, payload)).data, newRegistration ? 'Proyecto registrado. Conserva el folio y continúa desde Proyectos.' : 'Diagnóstico guardado y consentimiento registrado.');
    if (result) { setCurrent(result); onSaved?.(result); }
  }
  if (newRegistration && current) return <Panel title="Registro confirmado"><p role="status">Proyecto registrado. Folio: {current.proyecto_id}</p><Link to={`/incubadora/proyectos/${current.proyecto_id}`}>Consultar mi expediente</Link><button className="button secondary" onClick={() => action.run(() => downloadAsset(`/portal/incubadora/diagnosticos/${current.id}/registro.pdf`, 'registro-diagnostico.pdf'), 'Registro PDF descargado.')}>Exportar PDF</button>{feedback(null, action)}</Panel>;
  return <Panel title="Registro y diagnóstico inicial">{feedback(config, action)}{current && exportable && <button type="button" className="button secondary" disabled={action.busy} onClick={() => action.run(() => downloadAsset(`/portal/incubadora/diagnosticos/${current.id}/registro.pdf`, 'registro-diagnostico.pdf'), 'Registro PDF descargado.')}>Exportar registro PDF</button>}{config.loading ? <Skeleton /> : !config.data?.aviso_aprobado ? <p>La captura estará disponible al publicar el aviso de privacidad institucional aprobado.</p> : <Form className="form-stack" onSubmit={save} busy={action.busy}><fieldset disabled={readOnly}><legend>Datos del titular y proyecto</legend>{newRegistration && <><Field label="Nombre del proyecto" name="nombre" required /><TextArea label="Producto o servicio" name="producto_servicio" required /></>}<p>Nombre: {titular?.nombre || '[Por definir: titular]'} · Correo: {titular?.correo || '[Por definir: correo]'}</p><div className="form-grid"><Field label="Teléfono" name="telefono" type="tel" minLength={10} maxLength={20} required defaultValue={values.telefono || ''} /><Field label="Tipo de usuario" name="tipo_usuario" defaultValue={values.tipo_usuario || 'alumno'} onChange={event => setStudent(event.target.value === 'alumno')}>{options(['alumno', 'docente', 'egresado', 'público externo'])}</Field><Field label="Carrera" name="carrera" required={student} defaultValue={values.carrera || ''} />{student && <Field label="Semestre" name="semestre" type="number" min="1" max="20" step="1" required defaultValue={values.semestre || ''} />}<Field label="Perfil del proyecto" name="perfil" defaultValue={values.perfil || profiles[0]}>{options(profiles)}</Field><Field label="Etapa" name="etapa" defaultValue={values.etapa || 'antes de vender o formalizar'}>{options(['antes de vender o formalizar', 'vendiendo o formalizado'])}</Field><Field label="Estado actual" name="estado_actual" defaultValue={values.estado_actual || 'idea'}>{options(['idea', 'negocio ya iniciado'])}</Field><Field label="Canal de llegada" name="canal_llegada" defaultValue={values.canal_llegada || 'otro'}>{options(['recomendación', 'proyecto escolar', 'redes sociales', 'Día de Enlaces', 'plática', 'visita a salón', 'InnovaTec', 'otro'])}</Field></div><TextArea label="Descripción de la idea o negocio y situación actual" name="descripcion" required defaultValue={values.descripcion || ''} /><fieldset><legend>Necesidades: selecciona al menos una</legend>{needs.map(need => <label className="checkbox-label" key={need}><input type="checkbox" name="necesidades" value={need} defaultChecked={values.necesidades?.includes(need)} />{need}</label>)}</fieldset><label className="checkbox-label"><input type="checkbox" checked={paused} onChange={event => setPaused(event.target.checked)} />He detenido o pausado un proyecto</label>{paused && <TextArea label="Motivo de pausa" name="motivo_pausa" required defaultValue={values.motivo_pausa || ''} />}<div className="form-grid"><Field label="Frecuencia de seguimiento" name="frecuencia" defaultValue={values.frecuencia || 'cada 15 días'}>{options(['semanal', 'cada 15 días', 'mensual'])}</Field><Field label="Modalidad de asesoría" name="modalidad" defaultValue={values.modalidad || 'mixta'}>{options(['en línea', 'presencial', 'mixta'])}</Field></div><details><summary>Aviso de privacidad vigente</summary><p className="incubation-text">{config.data.aviso_privacidad}</p></details>{!readOnly && <><label className="checkbox-label"><input type="checkbox" name="acepto_privacidad" required />Acepto el aviso de privacidad vigente y confirmo mis datos.</label><button className="button" disabled={action.busy}>Guardar diagnóstico</button></>}</fieldset></Form>}</Panel>;
}

export function RegistrationDiagnostic({ registrationId, readOnly = false, person }) {
  const remote = useRemote(`/portal/incubadora/registros/${registrationId}/diagnostico`, !!registrationId);
  if (!registrationId) return <Panel title="Diagnóstico inicial"><p>Guarda primero el borrador del registro de ingreso para enlazar el diagnóstico sin duplicar datos.</p></Panel>;
  return <div className="incubation-workspace">{feedback(remote)}{remote.loading ? <Skeleton /> : <DiagnosticForm key={`${registrationId}:${remote.data?.version || 0}`} registrationId={registrationId} diagnostic={remote.data} readOnly={readOnly} person={person} onSaved={remote.reload} />}</div>;
}

export function PublicIncubation({ section = 'inicio' }) {
  const { user } = usePortal();
  const { id } = useParams(), remote = useRemote('/public/incubadora/catalogo');
  const services = remote.data?.servicios || [];
  return <PublicLayout><div className="incubation-public incubation-workspace">
    <Heading eyebrow="ENLACES INSTITUCIONALES ITS" title={section === 'catalogo' ? 'Catálogo de servicios' : 'Incubadora de Empresas'} description="Diagnosticar, entender, diseñar." />
    <nav className="incubation-links" aria-label="Secciones de Incubadora"><Link to="/incubadora">Proceso</Link><Link to="/incubadora/catalogo">Catálogo</Link><Link to="/incubadora/registro">Registra tu proyecto</Link></nav>
    {section === 'registro' ? <>
      {!user && <p><Link to="/login" target="_blank" rel="noopener noreferrer">Iniciar sesión en otra pestaña</Link> o <Link to="/registro" target="_blank" rel="noopener noreferrer">crear cuenta</Link>; vuelve a esta pestaña para conservar la captura.</p>}
      <SimplifiedRegistrationForm />
    </> : <>
      {section !== 'catalogo' && <Panel><p>Identificamos tu necesidad y etapa, brindamos atención, acordamos una actividad y damos seguimiento con una fecha de revisión.</p><Stepper steps={stages} label="Etapas de la Incubadora" /><p>El usuario debe salir sabiendo qué hará, qué entregará y cuándo se revisará.</p><Link className="button" to={user ? user.rol === 'externo' ? '/externo/solicitud' : user.rol === 'admin' ? '/coordinador/seguimiento' : '/emprendedor/proyectos/nuevo' : '/registro'}>Quiero registrar mi proyecto</Link><p className="helper">La consulta es pública. La cuenta confirma el registro y protege los datos del expediente. Si tu cuenta es externa, accede a Solicitud de ingreso desde su menú.</p></Panel>}
      {feedback(remote)}
      {remote.loading ? <Skeleton /> : stages.map((stage, index) => <Panel key={stage} title={`${String(index + 1).padStart(2, '0')} ${stage}`}>{services.filter(service => service.etapa === index + 1 && (!id || service.id === id)).map(service => <article key={service.id}><h3><Link to={`/incubadora/catalogo/${service.id}`}>{service.nombre}</Link></h3><p><strong>Objetivo:</strong> {service.objetivo}</p><p><strong>Resultado esperado:</strong> {service.resultado_esperado}</p><p>Nivel {service.nivel}: {['Atención directa', 'Orientación y preparación', 'Canalización especializada'][service.nivel - 1]}</p>{service.canalizacion && <p>Canalización: {service.canalizacion}</p>}</article>)}{!services.some(service => service.etapa === index + 1) && <p>[Por definir: catálogo institucional validado]</p>}</Panel>)}
    </>}
    <PublicFAQ section="incubadora" />
  </div></PublicLayout>;
}

function EvidenceFields({ projectId, current = {} }) {
  const { data } = usePortal();
  return <div className="form-grid"><Field label="Documento del expediente (opcional)" name="documento_id" defaultValue={current.documento_id || ''}><option value="">Sin documento</option>{data.documents.filter(document => document.proyecto_id === projectId).map(document => <option key={document.id} value={document.id}>{document.nombre}</option>)}</Field><Field label="Enlace de evidencia (opcional)" name="evidencia_url" type="url" maxLength={2000} defaultValue={current.evidencia_url || ''} /></div>;
}

function revisionDefault(frequency) {
  // Calendar values stay in Mexico's date domain; noon avoids DST midnight offsets.
  const day = new Date(`${today()}T12:00:00`);
  if (frequency === 'mensual') {
    const original = day.getDate(); day.setDate(1); day.setMonth(day.getMonth() + 1);
    const last = new Date(day.getFullYear(), day.getMonth() + 1, 0).getDate(); day.setDate(Math.min(original, last));
  } else day.setDate(day.getDate() + (frequency === 'semanal' ? 7 : 15));
  return `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, '0')}-${String(day.getDate()).padStart(2, '0')}`;
}

export function Dossier({ projectId: suppliedId }) {
  const params = useParams(), projectId = suppliedId || params.id;
  const remote = useRemote(`/portal/incubadora/proyectos/${projectId}`, !!projectId), action = useAction();
  const { role, base, userId } = usePortalRoute(), portal = usePortal();
  const [editing, setEditing] = useState(false), [attentionType, setAttentionType] = useState('seguimiento');
  const pendingAttention = useRef(uid()), dossier = remote.data, folder = dossier?.expediente;
  const isAdmin = role === 'admin';
  async function mutate(path, payload, method = 'put') {
    const result = await action.run(async () => (await api[method](path, payload)).data);
    if (result) { remote.reload(); portal.refresh(); }
    return result;
  }
  async function saveAttention(event) {
    event.preventDefault(); const fields = formValues(event);
    const result = await mutate(`/portal/incubadora/proyectos/${projectId}/atenciones/${pendingAttention.current}`, { ...fields, version: folder.version, servicio_id: fields.servicio_id || null, documento_id: fields.documento_id || null }, 'post');
    if (result) pendingAttention.current = uid();
  }
  if (!projectId) return null;
  return <div className="incubation-workspace">{feedback(remote, action)}{remote.loading ? <Skeleton /> : dossier && <><Panel title="Expediente institucional"><Badge>{statuses[folder.estado]}</Badge><p>Próxima revisión: {folder.proxima_revision || 'Por acordar'}</p><Link className="button secondary" to={isAdmin ? `${base}/seguimiento/${projectId}/ruta` : `${base}/proyectos/${projectId}/ruta`}>Abrir ruta emprendedora</Link><p>Titular: {dossier.titular.nombre} · {dossier.titular.correo}</p>{dossier.equipo_innovatec_id && <Link to={`${base}/${isAdmin ? 'innovatec/equipos' : 'proyectos/innovatec/equipos'}/${dossier.equipo_innovatec_id}`}>Equipo de origen InnovaTec</Link>}{folder.motivo && <p>Motivo de estado: {folder.motivo} · {folder.fecha_estado}</p>}{dossier.diagnostico ? <><p>Perfil: {dossier.diagnostico.datos.perfil} · Etapa: {dossier.diagnostico.datos.etapa}</p><p>Necesidades: {dossier.diagnostico.datos.necesidades.join('; ')}</p><p>Frecuencia: {dossier.diagnostico.datos.frecuencia} · Modalidad: {dossier.diagnostico.datos.modalidad}</p><button type="button" className="button secondary" disabled={action.busy} onClick={() => action.run(() => downloadAsset(`/portal/incubadora/diagnosticos/${dossier.diagnostico.id}/registro.pdf`, 'registro-diagnostico.pdf'), 'Registro PDF descargado.')}>Exportar registro PDF</button></> : <p>Diagnóstico pendiente; conserva el registro de ingreso existente.</p>}{dossier.titular.id === userId && <button className="text-button" onClick={() => setEditing(!editing)}>{editing ? 'Cerrar captura' : 'Capturar o actualizar diagnóstico'}</button>}</Panel>{editing && <DiagnosticForm key={dossier.diagnostico?.version || projectId} projectId={projectId} diagnostic={dossier.diagnostico} onSaved={() => { remote.reload(); setEditing(false); }} />}
      {isAdmin && <Panel title="Primer contacto y asignación"><Form className="form-stack" onSubmit={event => { event.preventDefault(); const fields = formValues(event); return mutate(`/portal/incubadora/proyectos/${projectId}/asesor`, { ...fields, version: folder.version }); }} busy={action.busy}><Field label="Coordinador o asesor asignado" name="asesor_id" required defaultValue={folder.asesor_id || ''}><option value="">Selecciona una cuenta</option>{portal.data.users.filter(person => person.rol === 'admin' || person.perfil === 'asesor').map(person => <option value={person.id} key={person.id}>{person.nombre}</option>)}</Field><Field label="Fecha del primer contacto" name="primer_contacto" type="date" max={today()} required defaultValue={folder.primer_contacto || today()} /><p className="helper">El responsable consulta el expediente y revisiones desde su cuenta. No se envían correos automáticamente.</p><button className="button">Guardar asignación</button></Form></Panel>}
      <Panel title="Bitácora única"><Stepper steps={['Identificar: necesidad y etapa', 'Atender: servicio y alcance', 'Acordar: actividad y responsable', 'Dar seguimiento: evidencia y siguiente acción']} label="Cuatro pasos de cada atención" /><p>El usuario debe salir sabiendo qué hará, qué entregará y cuándo se revisará.</p><Table headings={['Fecha / tipo', 'Actividad acordada', 'Responsable', 'Resultado / siguiente acción', 'Revisión', 'Evidencia']} empty={!dossier.atenciones.length}>{dossier.atenciones.map(attention => <tr key={attention.id}><td>{attention.fecha}<small>{attentionTypes[attention.tipo]}</small></td><td>{attention.actividad}</td><td>{portal.data.users.find(person => person.id === attention.responsable_id)?.nombre || 'Responsable del proyecto'}</td><td>{attention.resultado || '—'}<small>{attention.siguiente_accion || '—'}</small><small>Evidencia esperada: {attention.evidencia_esperada || '—'}</small></td><td>{attention.fecha_revision}</td><td>{attention.documento_id && <span>Documento en expediente</span>}{attention.evidencia_url && <a href={attention.evidencia_url} target="_blank" rel="noopener noreferrer">Abrir evidencia externa</a>}</td></tr>)}</Table>{dossier.avances.length > 0 && <details><summary>Avances anteriores conservados</summary><ul>{dossier.avances.map(advance => <li key={advance.id}>{advance.fecha}: {advance.hito} — {advance.notas}</li>)}</ul></details>}
      {isAdmin && <Form key={`${projectId}:${folder.version}`} className="form-stack" onSubmit={saveAttention} busy={action.busy}><h3>Registrar atención</h3><div className="form-grid"><Field label="Tipo" name="tipo" value={attentionType} onChange={event => setAttentionType(event.target.value)}>{Object.entries(attentionTypes).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</Field><Field label="Fecha de atención" name="fecha" type="date" max={today()} required defaultValue={today()} /><Field label="Servicio" name="servicio_id"><option value="">Sin servicio del catálogo</option>{dossier.catalogo.servicios.map(service => <option value={service.id} key={service.id}>{service.nombre}</option>)}</Field><Field label="Responsable" name="responsable_id" required><option value="">Selecciona un responsable</option>{portal.data.users.filter(person => person.rol === 'admin' || person.id === dossier.titular.id || portal.data.members.some(member => member.proyecto_id === projectId && member.usuario_id === person.id)).map(person => <option key={person.id} value={person.id}>{person.nombre}</option>)}</Field></div><TextArea label="Actividad acordada: qué hará y qué entregará" name="actividad" required /><Field label="Fecha de revisión obligatoria" name="fecha_revision" type="date" required defaultValue={revisionDefault(dossier.diagnostico?.datos.frecuencia)} /><EvidenceFields projectId={projectId} /><TextArea label="Resultado" name="resultado" /><TextArea label="Siguiente acción" name="siguiente_accion" required /><TextArea label="Evidencia esperada para la siguiente revisión" name="evidencia_esperada" required /><button className="button">Registrar atención completa</button></Form>}</Panel>
      <Panel title="Hitos comunes por etapa"><p>Los hitos señalados como propuesta están sujetos a validación de la Incubadora.</p>{dossier.catalogo.hitos.map(hito => { const progress = dossier.hitos.find(item => item.hito_id === hito.id); const service = dossier.catalogo.servicios.find(item => item.id === hito.servicio_id); return <details key={hito.id}><summary>{stages[(service?.etapa || 1) - 1]} · {hito.nombre} · {progressStates[progress?.estado || 'pendiente']}{hito.propuesta ? ' · Propuesta' : ''}</summary><Form key={progress?.version || 0} className="form-stack" busy={action.busy} onSubmit={event => { event.preventDefault(); const fields = formValues(event); return mutate(`/portal/incubadora/proyectos/${projectId}/hitos/${hito.id}`, { ...fields, version: progress?.version || 0, fecha: fields.fecha || null, documento_id: fields.documento_id || null }); }}><Field label="Estado del hito" name="estado" defaultValue={progress?.estado || 'pendiente'}>{Object.entries(progressStates).map(([value, label]) => <option value={value} key={value}>{label}</option>)}</Field><Field label="Fecha del hito realizado" name="fecha" type="date" max={today()} defaultValue={progress?.fecha || ''} /><EvidenceFields projectId={projectId} current={progress} /><button className="button secondary">Guardar hito</button></Form></details>; })}</Panel>
      {isAdmin && <Panel title="Canalización especializada"><Table headings={['Destino', 'Motivo', 'Fecha', 'Resultado']} empty={!dossier.canalizaciones.length}>{dossier.canalizaciones.map(referral => <tr key={referral.id}><td>{referral.destino}</td><td>{referral.motivo}</td><td>{referral.fecha}</td><td>{referral.resultado || 'Por registrar'}<button className="text-button" onClick={async () => { const result = window.prompt('Resultado de la canalización', referral.resultado || ''); if (result !== null) await mutate(`/portal/incubadora/proyectos/${projectId}/canalizaciones/${referral.id}`, { version: referral.version, atencion_id: referral.atencion_id, destino: referral.destino, motivo: referral.motivo, fecha: referral.fecha, documento_id: referral.documento_id, evidencia_url: referral.evidencia_url, resultado: result }); }}>Registrar resultado</button></td></tr>)}</Table><Form className="form-stack" busy={action.busy} onSubmit={event => { event.preventDefault(); const fields = formValues(event); return mutate(`/portal/incubadora/proyectos/${projectId}/canalizaciones/${uid()}`, { ...fields, version: 0, documento_id: fields.documento_id || null }); }}><Field label="Atención de canalización" name="atencion_id" required><option value="">Selecciona una atención registrada</option>{dossier.atenciones.filter(item => item.tipo === 'canalizacion' && !dossier.canalizaciones.some(referral => referral.atencion_id === item.id)).map(item => <option key={item.id} value={item.id}>{item.fecha} · {item.actividad}</option>)}</Field><Field label="Persona u organización de destino" name="destino" maxLength={300} required /><TextArea label="Motivo" name="motivo" required /><Field label="Fecha de canalización" name="fecha" type="date" max={today()} required defaultValue={today()} /><EvidenceFields projectId={projectId} /><TextArea label="Resultado" name="resultado" /><button className="button">Registrar canalización</button></Form></Panel>}
      {isAdmin && <Panel title="Estado institucional y cierre"><p>Para pausar, concluir o formalizar, registra primero una atención de cierre. Reactivar una pausa exige una atención de recuperación.</p><Form className="form-stack" busy={action.busy} onSubmit={event => { event.preventDefault(); const fields = formValues(event); return mutate(`/portal/incubadora/proyectos/${projectId}/estado`, { ...fields, version: folder.version }); }}><Field label="Nuevo estado" name="estado" required><option value="">Selecciona una transición</option>{dossier.transiciones.filter(state => !(folder.estado === 'pausado' && state === 'activo')).map(state => <option value={state} key={state}>{statuses[state]}</option>)}</Field><TextArea label="Motivo de cierre, pausa o cambio" name="motivo" required /><Field label="Fecha" name="fecha" type="date" required max={today()} defaultValue={today()} /><button className="button">Registrar cambio de estado</button></Form></Panel>}
      <Panel title="Historial del expediente"><ol>{folder.historial.map((entry, index) => <li key={index}>{entry.fecha} · {entry.responsable || entry.usuario_id} · {entry.accion}</li>)}</ol></Panel>
    </>}</div>;
}

export function Followups({ view = 'semana' }) {
  const remote = useRemote(`/portal/incubadora/seguimientos?vista=${view}`), { base } = usePortalRoute();
  return <div className="incubation-workspace"><Heading eyebrow="INCUBADORA / SEGUIMIENTO" title={{ semana: 'Seguimientos de la semana', vencidos: 'Seguimientos vencidos', inactivos: 'Proyectos inactivos o pausados' }[view]} />{feedback(remote)}{view === 'inactivos' && !remote.data?.criterio_configurado && <p>El umbral de inactividad está por definir. Configúralo desde Catálogo. Las pausas pueden reactivarse desde su expediente con una atención de recuperación.</p>}{remote.loading ? <Skeleton /> : <Panel><Table headings={['Proyecto', 'Estado', 'Próxima revisión', 'Último movimiento', 'Motivo', 'Acción']} empty={!remote.data?.items.length}>{remote.data?.items.map(item => <tr key={item.id}><td>{item.nombre}</td><td>{statuses[item.estado]}</td><td>{item.proxima_revision || 'Por acordar'}</td><td>{item.ultimo_movimiento}</td><td>{item.motivo || '—'}</td><td><Link to={`${base}/seguimiento/${item.proyecto_id}`}>Abrir expediente{view === 'inactivos' ? ' y recuperar' : ''}</Link></td></tr>)}</Table></Panel>}</div>;
}

export function Indicators() {
  const [filters, setFilters] = useState(''), remote = useRemote(`/portal/incubadora/indicadores${filters}`);
  const stats = remote.data;
  const rows = stats ? [['Proyectos', stats.proyectos], ['Usuarios', stats.usuarios], ['Diagnósticos', stats.diagnosticos], ['Actividades completadas', stats.actividades_completadas], ['Formalizados', stats.formalizados], ['Concluidos', stats.concluidos], ['Vendiendo o formalizados', stats.vendiendo_o_formalizados], ['Seguimientos vencidos', stats.seguimientos_vencidos], ...Object.entries(stats.estados).map(([key, value]) => [`Estado: ${statuses[key]}`, value]), ...Object.entries(stats.distribucion).flatMap(([field, values]) => Object.entries(values).map(([label, count]) => [`${field}: ${label}`, count]))] : [];
  return <div className="incubation-workspace"><Heading eyebrow="REPORTES / INCUBADORA" title="Indicadores" description="Datos reales del sistema; no incluye cifras de ejemplo." />{feedback(remote)}<Panel><Form className="filters" onSubmit={event => { event.preventDefault(); const values = formValues(event); const query = new URLSearchParams(Object.entries(values).filter(([, value]) => value)); setFilters(`?${query}`); }}><Field label="Desde" name="desde" type="date" /><Field label="Hasta" name="hasta" type="date" /><Field label="Perfil" name="perfil"><option value="">Todos</option>{options(profiles)}</Field><Field label="Etapa" name="etapa"><option value="">Todas</option>{options(['antes de vender o formalizar', 'vendiendo o formalizado'])}</Field><button className="button">Aplicar filtros</button></Form>{stats && <p className="helper">{stats.periodo_sobre}</p>}<button className="button secondary" disabled={!rows.length} onClick={() => exportCSV('indicadores-incubadora.csv', ['Indicador', 'Cantidad'], rows)}>Exportar CSV</button>{remote.loading ? <Skeleton /> : <Table headings={['Indicador', 'Cantidad']} empty={!rows.length}>{rows.map(([label, count]) => <tr key={label}><td>{label}</td><td>{count}</td></tr>)}</Table>}</Panel></div>;
}

export function CatalogAdmin({ hitos = false }) {
  const remote = useRemote('/portal/incubadora/catalogo'), config = useRemote('/portal/incubadora/configuracion'), action = useAction();
  const [selected, setSelected] = useState(null), identity = useRef(uid());
  const services = remote.data?.servicios || [], milestones = remote.data?.hitos || [], rows = hitos ? milestones : services;
  async function save(event) {
    event.preventDefault(); const fields = formValues(event), form = event.currentTarget;
    const payload = { ...fields, version: selected?.version || 0, orden: Number(fields.orden), activo: form.elements.activo.checked, ...(hitos ? { propuesta: form.elements.propuesta.checked } : { etapa: Number(fields.etapa), nivel: Number(fields.nivel) }) };
    const result = await action.run(async () => (await api.put(`/portal/incubadora/${hitos ? 'hitos' : 'catalogo'}/${selected?.id || identity.current}`, payload)).data);
    if (result) { identity.current = uid(); setSelected(null); remote.reload(); }
  }
  return <div className="incubation-workspace"><Heading eyebrow="COORDINACIÓN / INCUBADORA" title={hitos ? 'Hitos comunes' : 'Catálogo de servicios y configuración'} />{feedback(remote, action)}{remote.loading ? <Skeleton /> : <><Panel><button className="button secondary" onClick={() => { identity.current = uid(); setSelected(null); }}>Nuevo {hitos ? 'hito' : 'servicio'}</button><button className="button secondary" disabled={action.busy} onClick={async () => { if (await action.run(async () => (await api.post('/portal/incubadora/catalogo/propuesta')).data, 'Propuesta cargada. Completa objetivos/resultados y valida niveles e hitos antes de usarlos como regla institucional.')) remote.reload(); }}>Cargar propuesta del catálogo e hitos</button><Table headings={['Nombre', 'Etapa / servicio', 'Estado', 'Acción']} empty={!rows.length}>{rows.map(item => <tr key={item.id}><td>{item.nombre}{item.propuesta && <small>Propuesta sujeta a validación</small>}</td><td>{hitos ? services.find(service => service.id === item.servicio_id)?.nombre : stages[item.etapa - 1]}</td><td>{item.activo ? 'Activo' : 'Inactivo'}</td><td><button className="text-button" onClick={() => setSelected(item)}>Editar</button></td></tr>)}</Table></Panel><Panel title={selected ? 'Editar elemento' : 'Nuevo elemento'}><Form key={selected?.id || identity.current} className="form-stack" onSubmit={save} busy={action.busy}><Field label="Nombre" name="nombre" required defaultValue={selected?.nombre || ''} />{hitos ? <Field label="Servicio" name="servicio_id" required defaultValue={selected?.servicio_id || ''}><option value="">Selecciona un servicio</option>{services.map(service => <option value={service.id} key={service.id}>{service.nombre}</option>)}</Field> : <><Field label="Etapa" name="etapa" defaultValue={selected?.etapa || 1}>{stages.map((stage, index) => <option value={index + 1} key={stage}>{stage}</option>)}</Field><Field label="Nivel" name="nivel" defaultValue={selected?.nivel || 1}>{['Atención directa', 'Orientación y preparación', 'Canalización especializada'].map((level, index) => <option value={index + 1} key={level}>{level}</option>)}</Field><TextArea label="Objetivo" name="objetivo" required defaultValue={selected?.objetivo || '[Por definir]'} /><TextArea label="Resultado esperado" name="resultado_esperado" required defaultValue={selected?.resultado_esperado || '[Por definir]'} /><TextArea label="Canalización cuando aplique" name="canalizacion" defaultValue={selected?.canalizacion || ''} /></>}<Field label="Orden" name="orden" type="number" min="0" max="10000" step="1" required defaultValue={selected?.orden || 0} /><label className="checkbox-label"><input type="checkbox" name="activo" defaultChecked={selected?.activo ?? true} />Activo (desactivar conserva datos anteriores)</label>{hitos && <label className="checkbox-label"><input type="checkbox" name="propuesta" defaultChecked={selected?.propuesta ?? true} />Propuesta sujeta a validación de la Incubadora</label>}<button className="button">Guardar</button></Form></Panel></>}
    {!hitos && config.data && <Panel title="Privacidad e inactividad">{feedback(config)}<Form key={config.data.version} className="form-stack" busy={action.busy} onSubmit={async event => { event.preventDefault(); const fields = formValues(event), form = event.currentTarget; if (await action.run(async () => (await api.put('/portal/incubadora/configuracion', { version: config.data.version, dias_inactividad: fields.dias_inactividad ? Number(fields.dias_inactividad) : null, aviso_privacidad: fields.aviso_privacidad, aviso_aprobado: form.elements.aviso_aprobado.checked })).data)) config.reload(); }}><Field label="Días sin movimiento para considerar inactividad (vacío: sin definir)" name="dias_inactividad" type="number" min="1" max="3650" step="1" defaultValue={config.data.dias_inactividad ?? ''} /><TextArea label="Aviso de privacidad institucional" name="aviso_privacidad" maxLength={20000} defaultValue={config.data.aviso_privacidad || ''} /><label className="checkbox-label"><input type="checkbox" name="aviso_aprobado" defaultChecked={config.data.aviso_aprobado} />Confirmo que el aviso tiene aprobación institucional.</label><button className="button">Guardar configuración</button></Form></Panel>}
  </div>;
}
