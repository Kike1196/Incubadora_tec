import { useState } from 'react';
import { Link } from 'react-router-dom';
import { usePortal } from '../portal/PortalContext.jsx';
import { usePortalRoute } from '../portal/PortalLayout.jsx';
import { dateLabel, money } from '../portal/data.js';
import { Badge, Field, Form, Heading, Modal, Panel, Stats, Table, TextArea, download, exportCSV } from '../portal/ui.jsx';

export function Payments() {
  const { data, paymentsMode, paymentAccount, reviewPayment, uploadPaymentReceipt, downloadPaymentReceipt, notify } = usePortal();
  const { role, userId, base } = usePortalRoute();
  const [status, setStatus] = useState('');
  const [receipt, setReceipt] = useState(null);
  const [rejecting, setRejecting] = useState(null);
  const [reason, setReason] = useState('');
  const payments = data.payments.filter(p => (role === 'admin' || p.user === userId) && (!status || p.estatus === status));
  const rows = payments.map(p => [p.id, data.users.find(u => u.id === p.user)?.nombre || '—', data.events.find(e => e.id === p.event)?.nombre || '—', p.importe, p.estatus, p.fecha]);
  function receiptText(p) { return `COMPROBANTE DE DEMOSTRACIÓN — SIN VALIDEZ FISCAL\nIncubadora ITS\nFolio: ${p.id}\nEvento: ${data.events.find(e => e.id === p.event)?.nombre}\nImporte de prueba: ${money(p.importe)} MXN\nFecha: ${dateLabel(p.fecha)}\nEstado: ${p.estatus}\nNo se realizó ningún cobro real.`; }
  async function decide(payment, estatus, observaciones = '') {
    if (await reviewPayment(payment.id, estatus, observaciones)) {
      notify(estatus === 'Pagado' ? 'Pago aprobado; la inscripción quedó confirmada.' : 'Comprobante rechazado. El estudiante podrá enviar otro.');
      setRejecting(null); setReason('');
    }
  }
  async function resendReceipt(event, payment) {
    event.preventDefault();
    const form = event.currentTarget;
    const file = form.elements.comprobante.files[0];
    const fecha = form.elements.fecha_deposito.value;
    if (file && await uploadPaymentReceipt(payment.id, file, fecha)) notify('Comprobante enviado para revisión.');
  }
  return <><Heading eyebrow={role === 'admin' ? 'COORDINACIÓN / PAGOS' : 'INSCRIPCIONES / PAGOS'} title={role === 'admin' ? 'Gestión de cobros y pagos' : 'Mis pagos y comprobantes'} description="Consulta el estado de los depósitos y sus comprobantes." action={role === 'admin' && <button className="button secondary" onClick={() => exportCSV('pagos.csv', ['Folio', 'Usuario', 'Evento', 'Importe MXN', 'Estado', 'Fecha'], rows)}>Exportar CSV</button>} />
    {role !== 'admin' && paymentsMode === 'deposito' && <Panel title="Cuenta para depósitos"><p>Consulta la cuenta indicada al inscribirte en cada evento; cada pago registra su propio comprobante.</p></Panel>}
    {role === 'admin' && paymentsMode === 'deposito' && <Panel title="Revisión manual de depósitos"><p>Los datos de cuenta se capturan en cada evento.</p><p className="helper">Descarga y verifica el comprobante antes de aprobar o rechazar el pago.</p></Panel>}
    {paymentsMode === 'deshabilitado' && <p className="info-box">Los cobros están deshabilitados. Configura una cuenta de depósito en el backend para recibir comprobantes.</p>}
    {role === 'admin' && <Stats items={[[ 'Pendientes de revisar', data.payments.filter(p => p.estatus === 'En revisión').length], ['Pagados', data.payments.filter(p => p.estatus === 'Pagado').length], ['Rechazados', data.payments.filter(p => p.estatus === 'Rechazado').length]]} />}
    <Panel title="Movimientos"><Field label="Estado del pago" value={status} onChange={e => setStatus(e.target.value)}><option value="">Todos los estados</option>{['Pendiente de comprobante', 'En revisión', 'Pagado', 'Pendiente', 'Rechazado', 'Reembolsado'].map(s => <option key={s}>{s}</option>)}</Field>
      <Table headings={['Folio / fecha', ...(role === 'admin' ? ['Estudiante'] : []), 'Evento', 'Importe', 'Estado', 'Comprobante', ...(role === 'admin' ? ['Revisión'] : [])]} empty={!payments.length}>{payments.map(p => <tr key={p.id}><td><strong>{p.id}</strong><small>{p.fecha_deposito ? `Depósito: ${dateLabel(p.fecha_deposito)}` : dateLabel(p.fecha)}</small></td>{role === 'admin' && <td>{data.users.find(u => u.id === p.user)?.nombre}</td>}<td>{data.events.find(e => e.id === p.event)?.nombre}</td><td className="nowrap">{money(p.importe)}</td><td><Badge>{p.estatus}</Badge>{p.observaciones && <small>{p.observaciones}</small>}</td><td>{p.comprobante_nombre ? <button className="text-button" onClick={() => downloadPaymentReceipt(p)}>Descargar imagen</button> : p.modo === 'prueba' ? <button className="text-button" onClick={() => setReceipt(p)}>Ver recibo</button> : 'Pendiente'}{role !== 'admin' && p.estatus === 'Rechazado' && <Form className="form-stack" onSubmit={event => resendReceipt(event, p)}><Field label="Fecha del depósito" name="fecha_deposito" type="date" required /><Field label="Nuevo comprobante (PNG/JPG, máx. 5 MB)" name="comprobante" type="file" accept="image/png,image/jpeg" required /><button className="button secondary">Enviar de nuevo</button></Form>}</td>{role === 'admin' && <td>{p.estatus === 'En revisión' && p.comprobante_nombre && <div className="row"><button className="text-button" onClick={() => decide(p, 'Pagado')}>Aprobar</button><button className="text-button danger" onClick={() => { setRejecting(p); setReason(''); }}>Rechazar</button></div>}{p.revisado_en && <small>Revisó {data.users.find(u => u.id === p.revisado_por_id)?.nombre || 'coordinación'} · {dateLabel(p.revisado_en)}</small>}</td>}</tr>)}</Table>{role !== 'admin' && <Link className="text-link" to={`${base}/eventos`}>Explorar eventos →</Link>}</Panel>
    {receipt && <Modal title="Comprobante de prueba" onClose={() => setReceipt(null)}><pre className="receipt">{receiptText(receipt)}</pre><button className="button" onClick={() => download(`comprobante-${receipt.id}.txt`, receiptText(receipt))}>Descargar recibo de prueba</button></Modal>}
    {rejecting && <Modal title="Rechazar comprobante" onClose={() => setRejecting(null)}><p>El estudiante podrá enviar un comprobante nuevo.</p><TextArea label="Motivo del rechazo" value={reason} onChange={e => setReason(e.target.value)} required maxLength="1000" /><div className="form-actions"><button className="button secondary" onClick={() => setRejecting(null)}>Cancelar</button><button className="button" disabled={!reason.trim()} onClick={() => decide(rejecting, 'Rechazado', reason)}>Confirmar rechazo</button></div></Modal>}
  </>;
}
