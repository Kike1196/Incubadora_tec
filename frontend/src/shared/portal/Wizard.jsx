import { useRef, useState } from 'react';
import './wizard.css';

/** Shared step navigation. Completion is supplied from persisted, validated data. */
export default function Wizard({ steps, initialStep = 0, busy = false, onSaveDraft, onFinish, finalActions, onStepChange }) {
  const [stepIndex, setStepIndex] = useState(() => Math.max(0, Math.min(initialStep, steps.length - 1)));
  const [error, setError] = useState('');
  const inFlight = useRef(false);
  const current = steps[stepIndex];
  if (!current) return null;

  async function move(next) {
    if (inFlight.current || busy) return;
    if (next > stepIndex && !current.complete) {
      setError('Completa los campos obligatorios de este paso antes de continuar.');
      return;
    }
    const panel = document.getElementById(`wizard-panel-${current.id}`);
    if (next > stepIndex && panel && !panel.checkValidity()) {
      panel.reportValidity();
      return;
    }
    inFlight.current = true;
    setError('');
    try {
      const result = await onSaveDraft?.({ step: stepIndex, nextStep: next });
      if (result === false) return;
      setStepIndex(next);
      onStepChange?.(next);
    } catch {
      setError('No se pudo guardar el borrador. Revisa tu conexión e inténtalo de nuevo.');
    } finally {
      inFlight.current = false;
    }
  }

  async function finish() {
    if (inFlight.current || busy) return;
    if (!steps.every(item => item.complete)) {
      setError('Completa los pasos pendientes antes de enviar el registro.');
      return;
    }
    inFlight.current = true;
    setError('');
    try {
      const result = await onFinish?.();
      if (result === false) return;
    } catch {
      setError('No se pudo enviar el registro. Tus datos siguen disponibles para reintentar.');
    } finally {
      inFlight.current = false;
    }
  }

  async function saveDraft() {
    if (inFlight.current || busy) return;
    inFlight.current = true;
    setError('');
    try {
      const result = await onSaveDraft?.({ step: stepIndex, stay: true });
      if (result === false) setError('No se guardó el borrador. Revisa el error indicado en el formulario.');
    } catch {
      setError('No se pudo guardar el borrador. Revisa tu conexión e inténtalo de nuevo.');
    } finally {
      inFlight.current = false;
    }
  }

  return <section className="wizard" aria-label="Asistente de registro">
    <nav className="wizard-progress" aria-label="Pasos del registro">
      <ol>
        {steps.map((item, index) => {
          const state = item.complete ? 'Completado' : index === stepIndex ? 'En curso' : 'Pendiente';
          const canReturn = index < stepIndex && item.complete;
          return <li key={item.id} className={`wizard-progress-item${index === stepIndex ? ' is-current' : ''}${item.complete ? ' is-complete' : ''}`}>
            <button type="button" aria-current={index === stepIndex ? 'step' : undefined} disabled={!canReturn || busy} onClick={() => move(index)}>
              <span className="wizard-marker" aria-hidden="true">{item.complete ? '✓' : index + 1}</span>
              <span className="wizard-step-copy"><strong>{item.title}</strong><small>{state}</small></span>
            </button>
          </li>;
        })}
      </ol>
    </nav>

    <div className="wizard-content" aria-live="polite">
      {steps.map((item, index) => <fieldset key={item.id} id={`wizard-panel-${item.id}`} className="wizard-step-panel" hidden={index !== stepIndex} disabled={index !== stepIndex}>
        <legend className="sr-only">{item.title}</legend>{item.content}
      </fieldset>)}
    </div>
    {error && <p className="error" role="alert">{error}</p>}
    <div className="wizard-actions">
      <button type="button" className="button secondary" disabled={stepIndex === 0 || busy} onClick={() => move(stepIndex - 1)}>Anterior</button>
      {onSaveDraft && <button type="button" className="button secondary" disabled={busy} onClick={saveDraft}>Guardar borrador</button>}
      {stepIndex < steps.length - 1
        ? <button type="button" className="button" disabled={busy} onClick={() => move(stepIndex + 1)}>Continuar</button>
        : onFinish ? <button type="button" className="button" disabled={busy || !steps.every(item => item.complete)} onClick={finish}>Enviar a revisión</button> : null}
    </div>
    {finalActions && <div hidden={stepIndex !== steps.length - 1}>{finalActions}</div>}
  </section>;
}
