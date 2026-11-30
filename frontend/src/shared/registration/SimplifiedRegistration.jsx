import { useEffect, useRef, useState } from 'react';
import { phoneError } from './validation.js';
import { readDraft, removeDraft, writeDraft } from './draft.js';
import spec from './registration-fields.json';
import { Form, Field, TextArea, Panel, Badge, Table } from '../portal/ui.jsx';
import { usePortal } from '../portal/PortalContext.jsx';
import { uid } from '../portal/data.js';
import { registrationDate } from './metadata';
import { DownloadRegistration } from './DownloadRegistration';
import Wizard from '../portal/Wizard.jsx';

const formSpec = spec.simplified_form;
const reviewId = 'revision';

function selectedOptions(value) {
  try {
    const parsed = JSON.parse(value || '[]');
    return Array.isArray(parsed) ? parsed.filter(item => typeof item === 'string') : [];
  } catch { return []; }
}

function initialValues(registration, person, restored) {
  return {
    'registro.formato': formSpec.format,
    'identificacion.fecha': registrationDate(),
    'participante.nombre': person?.nombre || '',
    'participante.correo': person?.correo || '',
    'participante.firma': person?.nombre || '',
    ...(registration?.datos || {}),
    ...(restored?.values || {}),
  };
}

export default function SimplifiedRegistration({ registration, person, onReady, administrative = false, readOnly = false }) {
  const { update, busy, notify } = usePortal();
  readOnly = readOnly || (!administrative && ['Pendiente', 'En revisión', 'Aprobado'].includes(registration?.estatus));
  const draftKey = `registration-draft:${administrative ? 'admin' : 'applicant'}:${person?.id || registration?.user || 'preview'}:${registration?.id || 'new'}`;
  const existingSimpleFormat = registration?.datos?.['registro.formato'] === formSpec.format;
  const [restored, setRestored] = useState(() => readOnly ? null : readDraft(draftKey));
  const [values, setValues] = useState(() => initialValues(registration, person, restored));
  const [administration, setAdministration] = useState(registration?.administracion || {});
  const [dirty, setDirty] = useState(!!restored);
  const [draftWarning, setDraftWarning] = useState(restored ? 'Se recuperó un borrador guardado en esta pestaña.' : '');
  const [error, setError] = useState('');
  const [activeStep, setActiveStep] = useState(() => existingSimpleFormat ? Math.max(0, Math.min(registration?.wizard_step || 0, 3)) : 0);
  const recordId = useRef(registration?.id);
  const previousDraftKey = useRef(draftKey);

  useEffect(() => {
    if (!dirty || readOnly || administrative) return;
    if (!writeDraft(draftKey, { values, administration })) {
      setDraftWarning('No se pudo conservar el borrador en esta pestaña. Guarda el borrador antes de salir.');
    }
    if (previousDraftKey.current !== draftKey) removeDraft(previousDraftKey.current);
    previousDraftKey.current = draftKey;
  }, [values, administration, dirty, readOnly, administrative, draftKey]);

  useEffect(() => {
    if (!dirty || readOnly) return;
    const preventLoss = event => { event.preventDefault(); event.returnValue = ''; };
    window.addEventListener('beforeunload', preventLoss);
    return () => window.removeEventListener('beforeunload', preventLoss);
  }, [dirty, readOnly]);

  function change(key, value, admin = false) {
    setDirty(true);
    setError('');
    if (admin) {
      setAdministration(previous => ({ ...previous, [key]: value }));
      return;
    }
    setValues(previous => {
      const next = { ...previous, [key]: value };
      if (key === 'participante.equipo' && value === 'No') delete next['participante.integrantes'];
      if (key === 'proyecto.giro' && value !== 'Otro') delete next['proyecto.giro_otro'];
      if (key === 'apoyos.seleccionados' && !selectedOptions(value).includes('Otro')) delete next['apoyos.otro'];
      return next;
    });
    onReady?.(null);
  }

  function sectionComplete(section) {
    if (section.id === reviewId || administrative || readOnly) return true;
    return section.fields.filter(field => field.required && field.key !== 'participante.integrantes')
      .every(field => String(values[field.key] ?? '').trim() !== '')
      && (values['participante.equipo'] !== 'Sí' || Number(values['participante.integrantes']) >= 1);
  }

  async function saveRegistration(finish = false, wizardStep = activeStep) {
    setError('');
    const form = document.getElementById('simplified-registration-form');
    for (const input of form?.querySelectorAll('input[type="tel"]:not(:disabled)') || []) {
      const message = phoneError(input.value);
      input.setCustomValidity(message);
      if (message) { input.focus(); input.reportValidity(); return false; }
    }
    recordId.current ||= uid();
    const payload = {
      id: recordId.current,
      user: person?.id || registration?.user,
      datos: values,
      administracion: administrative ? administration : {},
      archivos: {},
      estatus: finish ? 'Pendiente' : 'Borrador',
      wizard_step: wizardStep,
    };
    if (!await update('initialRegistrations', payload)) return false;
    removeDraft(draftKey);
    removeDraft(previousDraftKey.current);
    setRestored(null);
    setDirty(false);
    setDraftWarning('');
    notify(administrative ? 'Revisión guardada.' : finish ? 'Registro enviado. Coordinación revisará tus respuestas.' : 'Borrador guardado. Puedes continuar después.');
    if (!administrative) onReady?.(null);
    return true;
  }

  async function submit(event) {
    event.preventDefault();
    return saveRegistration(event.nativeEvent.submitter?.value === 'Pendiente');
  }

  function renderField(field, disabled) {
    const value = values[field.key] ?? '';
    const required = field.required || (field.key === 'participante.integrantes' && values['participante.equipo'] === 'Sí');
    const label = field.label + (required ? ' *' : '');
    const props = {
      name: field.key,
      value,
      required,
      disabled: disabled || busy,
      maxLength: field.maxLength,
      onChange: event => change(field.key, event.target.value),
    };
    if (field.type === 'checkboxes') {
      const selected = selectedOptions(value);
      return <fieldset className="form-stack" key={field.key}>
        <legend>{label}</legend>
        {field.options.map(option => <label className="row" key={option}>
          <input type="checkbox" checked={selected.includes(option)} disabled={disabled || busy}
            onChange={event => change(field.key, JSON.stringify(event.target.checked
              ? [...selected, option] : selected.filter(item => item !== option)))} />
          <span>{option}</span>
        </label>)}
      </fieldset>;
    }
    if (field.type === 'textarea') return <TextArea key={field.key} label={label} {...props} maxLength={field.maxLength || 3000} />;
    if (field.type === 'select') return <Field key={field.key} label={label} {...props}>
      <option value="">Selecciona…</option>{field.options.map(option => <option key={option}>{option}</option>)}
    </Field>;
    return <Field key={field.key} label={label} type={field.type} {...props}
      min={field.key === 'participante.integrantes' ? 1 : undefined}
      required={required}
      onChange={event => change(field.key, event.target.value)}
      onBlur={field.type === 'tel' ? event => event.target.setCustomValidity(phoneError(event.target.value)) : undefined}
      onFocus={field.type === 'tel' ? event => event.target.setCustomValidity('') : undefined} />;
  }

  const sections = formSpec.sections.map(section => ({
    ...section,
    complete: administrative || sectionComplete(section),
  }));
  const steps = administrative
    ? [...sections, { id: reviewId, title: 'Revisión de coordinación', complete: true }]
    : [...sections, { id: 'resumen', title: 'Revisar y enviar', complete: sections.every(section => section.complete) }];
  const fecha = registration?.datos?.['identificacion.fecha'] || values['identificacion.fecha'] || registrationDate();
  const folio = registration?.datos?.['identificacion.folio'] || values['identificacion.folio'] || 'Se asigna al guardar';

  return <Form id="simplified-registration-form" onSubmit={submit} className="form-stack" data-unsaved={dirty ? 'true' : undefined}>
    <Panel title="Registro simplificado de proyecto">
      <p>Completa estos tres apartados para enviar tu proyecto a la incubadora. Puedes guardar un borrador y retomarlo después.</p>
      <dl className="registration-meta"><div><dt>Fecha</dt><dd>{fecha.split('-').reverse().join('/')}</dd></div><div><dt>Folio</dt><dd>{folio}</dd></div></dl>
      {draftWarning && <p role="status" className="info-box">{draftWarning}</p>}
      {registration?.observaciones && <p className="info-box"><strong>Observaciones de coordinación: </strong>{registration.observaciones}</p>}
      {registration?.estatus && <div className="row"><span>Estado del registro</span><Badge>{registration.estatus}</Badge><DownloadRegistration registration={registration} /></div>}
      {registration?.historial?.length > 0 && <details><summary>Historial de revisión</summary><Table headings={['Fecha', 'Responsable', 'Estado', 'Observaciones']}>{registration.historial.map((item, index) => <tr key={index}><td>{new Date(item.fecha).toLocaleString('es-MX')}</td><td>{item.nombre}</td><td>{item.estatus}</td><td>{item.observaciones || '—'}</td></tr>)}</Table></details>}
    </Panel>
    <Wizard initialStep={activeStep} onStepChange={setActiveStep} busy={busy}
      onSaveDraft={!administrative && !readOnly ? ({ nextStep, step }) => saveRegistration(false, nextStep ?? step) : undefined}
      onFinish={!administrative && !readOnly ? () => saveRegistration(true, activeStep) : undefined}
      finalActions={!readOnly && <div className="form-actions">{administrative
        ? <button type="submit" className="button" disabled={busy}>Guardar revisión</button>
        : <button type="submit" className="button secondary" value="Borrador" formNoValidate disabled={busy}>Guardar borrador</button>}</div>}
      steps={steps.map(section => ({
        id: section.id,
        title: section.title,
        complete: section.complete,
        content: section.id === 'resumen' ? <Panel title="Revisa tu registro">
          <dl>
            <div><dt>Participante</dt><dd>{values['participante.nombre'] || 'Pendiente'}</dd></div>
            <div><dt>Proyecto</dt><dd>{values['proyecto.nombre'] || 'Pendiente'}</dd></div>
            <div><dt>Problema</dt><dd>{values['proyecto.problema'] || 'Pendiente'}</dd></div>
            <div><dt>Producto o servicio</dt><dd>{values['proyecto.producto'] || 'Pendiente'}</dd></div>
            <div><dt>Objetivo</dt><dd>{values['apoyos.objetivo'] || 'Pendiente'}</dd></div>
          </dl>
          <p className="helper">Al enviar, coordinación revisará la información. Si requiere ajustes, te dejará observaciones para corregirla.</p>
        </Panel> : section.id === reviewId ? <Panel title="Revisión de coordinación">
          <p>El registro conserva las respuestas del participante. Usa la decisión de coordinación para solicitar cambios o aprobarlo.</p>
          <TextArea label="Comentarios internos" value={administration['control.comentarios'] || ''} disabled={busy}
            maxLength={5000} onChange={event => change('control.comentarios', event.target.value, true)} />
        </Panel> : <Panel title={section.title}>
          <div className="form-grid">{section.fields
            .filter(field => field.key !== 'participante.integrantes' || values['participante.equipo'] === 'Sí')
            .filter(field => field.key !== 'proyecto.giro_otro' || values['proyecto.giro'] === 'Otro')
            .filter(field => field.key !== 'apoyos.otro' || selectedOptions(values['apoyos.seleccionados']).includes('Otro'))
            .map(field => renderField(field, readOnly || administrative))}</div>
          {section.id === 'apoyos' && <p className="helper">La firma se captura escribiendo el nombre completo del participante. Los datos se utilizarán para el contacto y seguimiento del proceso de incubación, conforme al aviso de privacidad institucional aplicable.</p>}
        </Panel>,
      }))} />
    {error && <p className="error" role="alert">{error}</p>}
  </Form>;
}
