import { useEffect, useRef, useState } from 'react';
import api from '../../shared/api/client.js';
import { usePortal } from '../../shared/portal/PortalContext.jsx';
import { Field, Heading, Panel, TextArea } from '../../shared/portal/ui.jsx';
import '../innovatec/innovatec.css';

const initialElements = [
  { id: 'title', type: 'text', text: 'CERTIFICADO', x: 45, y: 28, width: 504, height: 40, fontSize: 24, color: '#70223d', align: 'center', bold: true },
  { id: 'recipient-label', type: 'text', text: 'Se otorga a', x: 45, y: 95, width: 504, height: 28, fontSize: 14, color: '#2b2b2e', align: 'center' },
  { id: 'recipient', type: 'text', text: '{{nombre}}', x: 45, y: 132, width: 504, height: 42, fontSize: 23, color: '#2b2b2e', align: 'center', bold: true },
  { id: 'activity', type: 'text', text: 'Por su participación en {{evento}}', x: 45, y: 200, width: 504, height: 42, fontSize: 16, color: '#2b2b2e', align: 'center' },
  { id: 'date', type: 'text', text: '{{fecha}} · {{modalidad}} · {{sede}}', x: 45, y: 270, width: 504, height: 28, fontSize: 12, color: '#625d60', align: 'center' },
  { id: 'folio', type: 'text', text: 'Folio: {{folio}}', x: 45, y: 355, width: 504, height: 20, fontSize: 9, color: '#625d60', align: 'center' },
];

const apiError = error => typeof error.response?.data?.detail === 'string'
  ? error.response.data.detail
  : 'No se pudo completar la operación. Inténtalo de nuevo.';

export default function Certificates() {
  const { user } = usePortal();
  const canvasRef = useRef(null);
  const [templates, setTemplates] = useState([]);
  const [templateId, setTemplateId] = useState('');
  const [name, setName] = useState('Plantilla de certificado');
  const [department, setDepartment] = useState(user?.departamento === 'innovatec' ? 'innovatec' : 'incubadora');
  const [orientation, setOrientation] = useState('horizontal');
  const [elements, setElements] = useState(initialElements);
  const [selectedId, setSelectedId] = useState('');
  const [referenceName, setReferenceName] = useState('');
  const [referenceUrl, setReferenceUrl] = useState('');
  const [pendingReference, setPendingReference] = useState(null);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [referenceVersion, setReferenceVersion] = useState(0);

  useEffect(() => () => { if (referenceUrl) URL.revokeObjectURL(referenceUrl); }, [referenceUrl]);

  async function loadTemplates() {
    const response = await api.get('/portal/certificates/templates');
    setTemplates(response.data);
  }

  useEffect(() => {
    loadTemplates().catch(err => setError(apiError(err)));
  }, []);

  useEffect(() => {
    if (!templateId) return undefined;
    let active = true;
    let url;
    async function loadReference() {
      const selected = templates.find(item => item.id === templateId);
      setReferenceName(selected?.referencia_nombre || '');
      if (!selected?.referencia_mime) {
        setReferenceUrl('');
        return;
      }
      const response = await api.get(`/portal/certificates/templates/${templateId}/reference`, { responseType: 'blob' });
      if (active && selected.referencia_mime.startsWith('image/')) {
        url = URL.createObjectURL(response.data);
        setReferenceUrl(url);
      } else if (active) {
        url = URL.createObjectURL(response.data);
        setReferenceUrl(url);
      }
    }
    loadReference().catch(err => { if (active) setError(apiError(err)); });
    return () => { active = false; if (url) URL.revokeObjectURL(url); };
  }, [templateId, templates, referenceVersion]);

  function chooseTemplate(id) {
    setTemplateId(id);
    setPendingReference(null);
    const template = templates.find(item => item.id === id);
    if (!template) {
      setName('Plantilla de certificado');
      setDepartment(user?.departamento === 'innovatec' ? 'innovatec' : 'incubadora');
      setOrientation('horizontal');
      setElements(initialElements);
      setReferenceName('');
      setSelectedId('');
      return;
    }
    setName(template.nombre);
    setDepartment(template.departamento);
    setOrientation(template.configuracion.orientacion || 'horizontal');
    setElements(template.configuracion.elements || []);
    setReferenceName(template.referencia_nombre || '');
    setSelectedId('');
  }

  function updateElement(id, changes) {
    setElements(current => current.map(element => element.id === id ? { ...element, ...changes } : element));
  }

  function addText() {
    const id = crypto.randomUUID();
    setElements(current => [...current, {
      id, type: 'text', text: 'Nuevo texto', x: 45, y: 315, width: 504, height: 32,
      fontSize: 14, color: '#2b2b2e', align: 'center', bold: false,
    }]);
    setSelectedId(id);
  }

  function addImage() {
    const id = crypto.randomUUID();
    setElements(current => [...current, { id, type: 'image', src: '', x: 255, y: 320, width: 80, height: 60 }]);
    setSelectedId(id);
  }

  function uploadImage(id, file) {
    if (!file) return;
    if (!['image/png', 'image/jpeg'].includes(file.type) || file.size > 2 * 1024 * 1024) {
      setError('Cada logo, sello o firma debe ser PNG/JPG y pesar hasta 2 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => updateElement(id, { src: String(reader.result) });
    reader.onerror = () => setError('No se pudo leer la imagen seleccionada.');
    reader.readAsDataURL(file);
  }

  function moveElement(event) {
    if (!dragging || !selectedId || !canvasRef.current) return;
    const rect = canvasRef.current.getBoundingClientRect();
    const canvasWidth = orientation === 'horizontal' ? 594 : 420;
    const canvasHeight = orientation === 'horizontal' ? 420 : 594;
    const item = elements.find(element => element.id === selectedId);
    if (!item) return;
    const x = ((event.clientX - rect.left) / rect.width) * canvasWidth;
    const y = ((event.clientY - rect.top) / rect.height) * canvasHeight;
    updateElement(selectedId, {
      x: Math.max(0, Math.min(canvasWidth - item.width, x - item.width / 2)),
      y: Math.max(0, Math.min(canvasHeight - item.height, y - item.height / 2)),
    });
  }

  function chooseOrientation(value) {
    const width = value === 'horizontal' ? 594 : 420;
    const height = value === 'horizontal' ? 420 : 594;
    setOrientation(value);
    setElements(current => current.map(element => ({
      ...element,
      width: Math.min(element.width, width),
      height: Math.min(element.height, height),
      x: Math.min(element.x, width - Math.min(element.width, width)),
      y: Math.min(element.y, height - Math.min(element.height, height)),
    })));
  }

  async function saveTemplate() {
    if (!name.trim()) {
      setError('Escribe un nombre para la plantilla.');
      return;
    }
    setBusy(true);
    setError('');
    setNotice('');
    const id = templateId || crypto.randomUUID();
    try {
      const payload = {
        nombre: name.trim(),
        departamento: department,
        configuracion: {
          orientacion: orientation,
          elements: elements.filter(element => element.type !== 'image' || element.src),
        },
      };
      const saved = (await api.put(`/portal/certificates/templates/${id}`, payload)).data;
      setTemplateId(saved.id);
      if (pendingReference) {
        const body = new FormData();
        body.append('file', pendingReference);
        await api.post(`/portal/certificates/templates/${id}/reference`, body);
        setReferenceVersion(version => version + 1);
        setPendingReference(null);
      }
      await loadTemplates();
      setNotice('Plantilla guardada. Los certificados conservarán este diseño.');
    } catch (err) {
      setError(apiError(err));
    } finally {
      setBusy(false);
    }
  }

  async function clearReference() {
    if (pendingReference) {
      URL.revokeObjectURL(referenceUrl);
      setPendingReference(null);
      setReferenceName(templates.find(item => item.id === templateId)?.referencia_nombre || '');
      setReferenceUrl('');
      return;
    }
    if (!templateId) return;
    setBusy(true);
    setError('');
    try {
      await api.delete(`/portal/certificates/templates/${templateId}/reference`);
      URL.revokeObjectURL(referenceUrl);
      setReferenceName('');
      setReferenceUrl('');
      await loadTemplates();
      setNotice('Se quitó el archivo de referencia de la plantilla.');
    } catch (err) {
      setError(apiError(err));
    } finally {
      setBusy(false);
    }
  }

  const selected = elements.find(element => element.id === selectedId);
  const landscape = orientation === 'horizontal';

  return <div className="innovatec-workspace"><Heading eyebrow="ACTIVIDADES / CERTIFICADOS" title="Diseños de certificados" description="Crea plantillas reutilizables para eventos, talleres, bootcamps, capacitaciones, ferias e InnovaTec." />
    <Panel title="Plantillas"><div className="form-grid">
      <Field label="Plantilla" value={templateId} onChange={event => chooseTemplate(event.target.value)}><option value="">Nueva plantilla</option>{templates.map(item => <option key={item.id} value={item.id}>{item.nombre} · {item.departamento === 'innovatec' ? 'InnovaTec' : 'Incubadora'}</option>)}</Field>
      <Field label="Nombre" value={name} onChange={event => setName(event.target.value)} maxLength={160} />
      {user?.departamento === 'institucional'
        ? <Field label="Departamento" value={department} disabled={Boolean(templateId)} onChange={event => setDepartment(event.target.value)}><option value="incubadora">Incubadora</option><option value="innovatec">InnovaTec</option></Field>
        : <p className="helper">Departamento: {department === 'innovatec' ? 'InnovaTec' : 'Incubadora'}.</p>}
      <Field label="Orientación" value={orientation} onChange={event => chooseOrientation(event.target.value)}><option value="horizontal">Horizontal (A4)</option><option value="vertical">Vertical (A4)</option></Field>
    </div>
    <div className="form-grid">
      <Field label="Fondo de referencia (PDF o imagen, máx. 5 MB)" type="file" accept="application/pdf,image/png,image/jpeg" onChange={event => {
        const file = event.target.files?.[0];
        if (!file) return;
        if (file.size > 5 * 1024 * 1024 || !['application/pdf', 'image/png', 'image/jpeg'].includes(file.type)) {
          setError('El fondo debe ser un PDF, PNG o JPG de hasta 5 MB.');
          return;
        }
        setPendingReference(file);
        setReferenceName(file.name);
        setReferenceUrl(URL.createObjectURL(file));
      }} />
      <p className="helper">{pendingReference?.name || referenceName || 'Sin fondo de referencia. Se usará el marco base.'} {(referenceName || pendingReference) && <button type="button" className="text-button" disabled={busy} onClick={clearReference}>Quitar referencia</button>}</p>
    </div>
    <p className="helper">Variables disponibles: <code>{'{{nombre}}'}</code>, <code>{'{{evento}}'}</code>, <code>{'{{fecha}}'}</code>, <code>{'{{hora}}'}</code>, <code>{'{{modalidad}}'}</code>, <code>{'{{sede}}'}</code> y <code>{'{{folio}}'}</code>.</p>
    </Panel>
    <Panel title="Editor visual">
      <div className="diploma-editor-layout certificate-editor">
        <aside className="diploma-toolbox">
          <div className="diploma-tools"><button type="button" className="button secondary small" onClick={addText}>+ Texto</button><button type="button" className="button secondary small" onClick={addImage}>+ Logo / sello</button></div>
          {selected && <div className="diploma-properties"><h3>Elemento seleccionado</h3>
            {selected.type === 'text' ? <>
              <TextArea label="Texto (admite variables)" value={selected.text} onChange={event => updateElement(selectedId, { text: event.target.value })} maxLength={1200} />
              <div className="form-grid"><Field label="Tamaño" type="number" min="6" max="72" value={selected.fontSize || 12} onChange={event => updateElement(selectedId, { fontSize: Number(event.target.value) })} /><Field label="Color" type="color" value={selected.color || '#2b2b2e'} onChange={event => updateElement(selectedId, { color: event.target.value })} /><Field label="Alineación" value={selected.align || 'center'} onChange={event => updateElement(selectedId, { align: event.target.value })}><option value="left">Izquierda</option><option value="center">Centro</option><option value="right">Derecha</option></Field><label className="checkbox-label"><input type="checkbox" checked={Boolean(selected.bold)} onChange={event => updateElement(selectedId, { bold: event.target.checked })} /> Negrita</label></div>
            </> : <Field label="Imagen PNG/JPG, hasta 2 MB" type="file" accept="image/png,image/jpeg" onChange={event => uploadImage(selectedId, event.target.files?.[0])} />}
            <div className="form-grid"><Field label="X" type="number" min="0" max={landscape ? 594 : 420} value={Math.round(selected.x)} onChange={event => updateElement(selectedId, { x: Number(event.target.value) })} /><Field label="Y" type="number" min="0" max={landscape ? 420 : 594} value={Math.round(selected.y)} onChange={event => updateElement(selectedId, { y: Number(event.target.value) })} /><Field label="Ancho" type="number" min="1" max={landscape ? 594 : 420} value={Math.round(selected.width)} onChange={event => updateElement(selectedId, { width: Number(event.target.value) })} /><Field label="Alto" type="number" min="1" max={landscape ? 420 : 594} value={Math.round(selected.height)} onChange={event => updateElement(selectedId, { height: Number(event.target.value) })} /></div>
            <button type="button" className="text-button danger" onClick={() => { setElements(current => current.filter(element => element.id !== selectedId)); setSelectedId(''); }}>Eliminar elemento</button>
          </div>}
          <button type="button" className="button" disabled={busy} onClick={saveTemplate}>{busy ? 'Guardando…' : 'Guardar plantilla'}</button>
        </aside>
        <div className="diploma-workspace">
          <div ref={canvasRef} className={`diploma-canvas certificate-canvas ${landscape ? 'horizontal' : 'vertical'}`} onPointerMove={moveElement} onPointerUp={() => setDragging(false)}>
            {referenceUrl && (referenceName.toLowerCase().endsWith('.pdf') || pendingReference?.type === 'application/pdf')
              ? <iframe className="certificate-reference-pdf" title="Vista del diseño PDF de referencia" src={`${referenceUrl}#toolbar=0&navpanes=0`} />
              : referenceUrl && <img className="certificate-reference-image" src={referenceUrl} alt="Diseño de referencia" />}
            {elements.map(element => <div key={element.id} className={`diploma-element ${selectedId === element.id ? 'selected' : ''}`} style={{ left: element.x, top: element.y, width: element.width, height: element.height, fontSize: element.fontSize, color: element.color, textAlign: element.align, fontWeight: element.bold ? 700 : 400 }} onPointerDown={event => { event.preventDefault(); setSelectedId(element.id); setDragging(true); event.currentTarget.setPointerCapture?.(event.pointerId); }}>
              {element.type === 'image' ? element.src ? <img src={element.src} alt="Logo, sello o firma" /> : <span>Selecciona una imagen en las propiedades</span> : element.text.replace('{{nombre}}', 'Nombre participante').replace('{{evento}}', 'Nombre de la actividad').replace('{{fecha}}', '29/11/2026').replace('{{hora}}', '09:00').replace('{{modalidad}}', 'Presencial').replace('{{sede}}', 'Sede').replace('{{folio}}', 'FOLIO')}
            </div>)}
          </div>
        </div>
      </div>
    </Panel>
    {(error || notice) && <p className={error ? 'error' : 'notice'} role={error ? 'alert' : 'status'}>{error || notice}</p>}
  </div>;
}
