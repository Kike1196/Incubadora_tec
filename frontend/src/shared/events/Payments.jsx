import { useState } from 'react';
import { Link } from 'react-router-dom';
import { usePortal } from '../portal/PortalContext.jsx';
import { usePortalRoute } from '../portal/PortalLayout.jsx';
import { dateLabel, money } from '../portal/data.js';
import { Badge, Field, Form, Heading, Modal, Panel, Stats, Table, TextArea, download, exportCSV } from '../portal/ui.jsx';

export function Payments() {
  const { data, paymentsMode, reviewPayment, uploadPaymentReceipt, downloadPaymentReceipt, notify } = usePortal();
  const { role, userId, base } = usePortalRoute();
  const [status, setStatus] = useState('');
  const [receipt, setReceipt] = useState(null);
  const [rejecting, setRejecting] = useState(null);
  const [reason, setReason] = useState('');
  const payments = data.payments.filter(payment =>
    (role === 'admin' || payment.user === userId) && (!status || payment.estatus === status),
  );
  const rows = payments.map(payment => [
    payment.id,
    data.users.find(person => person.id === payment.user)?.nombre || '—',
    data.events.find(event => event.id === payment.event)?.nombre || '—',
    payment.importe,
    payment.estatus,
    payment.fecha,
  ]);

  function receiptText(payment) {
    return `COMPROBANTE DE DEMOSTRACIÓN — SIN VALIDEZ FISCAL\nIncubadora ITS\nFolio: ${payment.id}\nEvento: ${data.events.find(event => event.id === payment.event)?.nombre}\nImporte de prueba: ${money(payment.importe)} MXN\nFecha: ${dateLabel(payment.fecha)}\nEstado: ${payment.estatus}\nNo se realizó ningún cobro real.`;
  }

  async function decide(payment, estatus, observaciones = '') {
    if (await reviewPayment(payment.id, estatus, observaciones)) {
      notify(estatus === 'Pagado'
        ? 'Pago aprobado; la inscripción quedó confirmada.'
        : 'Comprobante rechazado. El estudiante podrá enviar otro.');
      setRejecting(null);
      setReason('');
    }
  }

  async function resendReceipt(event, payment) {
    event.preventDefault();
    const form = event.currentTarget;
    const file = form.elements.comprobante.files[0];
    if (file && await uploadPaymentReceipt(payment.id, file, form.elements.fecha_deposito.value)) {
      notify('Comprobante enviado para revisión.');
    }
  }

  return (
    <>
      <Heading
        eyebrow={role === 'admin' ? 'COORDINACIÓN / PAGOS' : 'INSCRIPCIONES / PAGOS'}
        title={role === 'admin' ? 'Gestión de cobros y pagos' : 'Mis pagos y comprobantes'}
        description="Consulta el estado de los depósitos y sus comprobantes."
        action={role === 'admin' && (
          <button className="button secondary" onClick={() => exportCSV('pagos.csv', ['Folio', 'Usuario', 'Evento', 'Importe MXN', 'Estado', 'Fecha'], rows)}>
            Exportar CSV
          </button>
        )}
      />
      {paymentsMode === 'deshabilitado' && (
        <p className="info-box">Los pagos están deshabilitados. Los eventos gratuitos siguen disponibles.</p>
      )}
      {role === 'admin' && (
        <Stats items={[
          ['Pendientes de revisar', data.payments.filter(payment => payment.estatus === 'En revisión').length],
          ['Pagados', data.payments.filter(payment => payment.estatus === 'Pagado').length],
          ['Rechazados', data.payments.filter(payment => payment.estatus === 'Rechazado').length],
        ]} />
      )}
      <Panel title="Movimientos">
        <Field label="Estado del pago" value={status} onChange={event => setStatus(event.target.value)}>
          <option value="">Todos los estados</option>
          {['Pendiente de comprobante', 'En revisión', 'Pagado', 'Pendiente', 'Rechazado', 'Reembolsado'].map(value => (
            <option key={value}>{value}</option>
          ))}
        </Field>
        <Table
          headings={['Folio / fecha', ...(role === 'admin' ? ['Estudiante'] : []), 'Evento', 'Importe', 'Estado', 'Comprobante', ...(role === 'admin' ? ['Revisión'] : [])]}
          empty={!payments.length}
        >
          {payments.map(payment => (
            <tr key={payment.id}>
              <td>
                <strong>{payment.id}</strong>
                <small>{payment.fecha_deposito ? `Depósito: ${dateLabel(payment.fecha_deposito)}` : dateLabel(payment.fecha)}</small>
              </td>
              {role === 'admin' && <td>{data.users.find(person => person.id === payment.user)?.nombre || '—'}</td>}
              <td>{data.events.find(event => event.id === payment.event)?.nombre || '—'}</td>
              <td className="nowrap">{money(payment.importe)}</td>
              <td><Badge>{payment.estatus}</Badge>{payment.observaciones && <small>{payment.observaciones}</small>}</td>
              <td>
                {payment.comprobante_nombre ? (
                  <button className="text-button" onClick={() => downloadPaymentReceipt(payment)}>Descargar imagen</button>
                ) : payment.modo === 'prueba' ? (
                  <button className="text-button" onClick={() => setReceipt(payment)}>Ver recibo</button>
                ) : 'Pendiente'}
                {role !== 'admin' && payment.modo === 'deposito' && ['Pendiente de comprobante', 'Rechazado'].includes(payment.estatus) && (
                  <Form className="form-stack" onSubmit={event => resendReceipt(event, payment)}>
                    <Field label="Fecha del depósito" name="fecha_deposito" type="date" required />
                    <Field label="Comprobante (PNG/JPG, máximo 5 MB)" name="comprobante" type="file" accept="image/png,image/jpeg" required />
                    <button className="button secondary">Enviar comprobante</button>
                  </Form>
                )}
              </td>
              {role === 'admin' && (
                <td>
                  {payment.estatus === 'En revisión' && payment.comprobante_nombre && (
                    <div className="row">
                      <button className="text-button" onClick={() => decide(payment, 'Pagado')}>Aprobar</button>
                      <button className="text-button danger" onClick={() => { setRejecting(payment); setReason(''); }}>Rechazar</button>
                    </div>
                  )}
                  {payment.revisado_en && (
                    <small>Revisó {data.users.find(person => person.id === payment.revisado_por_id)?.nombre || 'coordinación'} · {dateLabel(payment.revisado_en)}</small>
                  )}
                </td>
              )}
            </tr>
          ))}
        </Table>
        {role !== 'admin' && <Link className="text-link" to={`${base}/eventos`}>Explorar eventos →</Link>}
      </Panel>
      {receipt && (
        <Modal title="Comprobante de prueba" onClose={() => setReceipt(null)}>
          <pre className="receipt">{receiptText(receipt)}</pre>
          <button className="button" onClick={() => download(`comprobante-${receipt.id}.txt`, receiptText(receipt))}>
            Descargar recibo de prueba
          </button>
        </Modal>
      )}
      {rejecting && (
        <Modal title="Rechazar comprobante" onClose={() => setRejecting(null)}>
          <p>El estudiante podrá enviar un comprobante nuevo.</p>
          <TextArea label="Motivo del rechazo" value={reason} onChange={event => setReason(event.target.value)} required maxLength={1000} />
          <div className="form-actions">
            <button className="button secondary" onClick={() => setRejecting(null)}>Cancelar</button>
            <button className="button" disabled={!reason.trim()} onClick={() => decide(rejecting, 'Rechazado', reason)}>
              Confirmar rechazo
            </button>
          </div>
        </Modal>
      )}
    </>
  );
}
