import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api from '../../shared/api/client.js';
import { roleNames } from '../../shared/portal/data.js';
import { usePortal } from '../../shared/portal/PortalContext.jsx';
import { usePortalRoute } from '../../shared/portal/PortalLayout.jsx';
import { useRemote, useAction } from '../innovatec/api.js';
import { Heading, Panel, Table, Skeleton, Field, TextArea, Form, formValues } from '../../shared/portal/ui.jsx';
import '../difusion/outreach.css';

const feedback = (remote, action) => <>{remote.error && <p className="error" role="alert">{remote.error}</p>}{action.error && <p className="error" role="alert">{action.error}</p>}{action.notice && <p className="notice" role="status">{action.notice}</p>}</>;
const departmentNames = { incubadora: 'Incubadora', innovatec: 'InnovaTec', institucional: 'Institucional' };

export default function Governance({ audit = false }) {
  const { preview, base } = usePortalRoute();
  const portal = usePortal();
  const navigate = useNavigate();
  const [offset, setOffset] = useState(0);
  const [selected, setSelected] = useState(null);
  const remote = useRemote(audit ? `/portal/gobierno/auditoria?offset=${offset}` : '/portal/gobierno/perfiles', !preview);
  const action = useAction();
  const rows = audit ? remote.data?.items || [] : remote.data || [];

  async function saveProfile(event) {
    const values = formValues(event);
    const payload = {
      ...values,
      version: selected.version_perfil,
      departamento: selected.rol === 'admin'
        ? values.perfil === 'administrador' ? 'institucional' : values.departamento
        : undefined,
    };
    const result = await action.run(
      async () => (await api.put(`/portal/gobierno/perfiles/${selected.id}`, payload)).data,
      'Perfil guardado. La cuenta debe volver a iniciar sesión.',
    );
    if (result?.requiere_login) {
      localStorage.removeItem('access_token');
      localStorage.removeItem('rol');
      navigate('/login');
    } else if (result) {
      setSelected(null);
      remote.reload();
      portal.refresh();
    }
  }

  return (
    <div className={`outreach-workspace${audit ? ' governance-audit' : ''}`}>
      <Heading eyebrow="ADMINISTRACIÓN / ROLES" title={audit ? 'Auditoría de cambios' : 'Perfiles complementarios'} />
      <nav className="outreach-links">
        <Link to={`${base}/roles`}>Roles actuales</Link>
        <Link to={`${base}/roles/accesos`}>Perfiles</Link>
        <Link to={`${base}/roles/auditoria`}>Auditoría</Link>
      </nav>
      {feedback(remote, action)}
      {preview ? (
        <p>La administración de permisos requiere una sesión real.</p>
      ) : remote.loading ? (
        <Skeleton />
      ) : audit ? (
        <Panel>
          <p>Registro transaccional de cambios autenticados. No contiene valores de formularios, contraseñas ni archivos.</p>
          <Table headings={['Fecha', 'Actor', 'Entidad / registro', 'Operación', 'Campos']} empty={!rows.length}>
            {rows.map(item => (
              <tr key={item.id}>
                <td><time dateTime={item.fecha} title={item.fecha}>{new Date(item.fecha).toLocaleString('es-MX', { timeZone: 'America/Mexico_City' })}</time></td>
                <td>{portal.data.users.find(person => person.id === item.actor_id)?.nombre || item.actor_id}</td>
                <td>{item.entidad}<small>{item.registro_id}</small></td>
                <td>{item.operacion}</td>
                <td>{item.campos.join(', ')}</td>
              </tr>
            ))}
          </Table>
          <div className="row">
            <button className="button secondary" disabled={!offset} onClick={() => setOffset(Math.max(0, offset - 50))}>Anterior</button>
            <span>{remote.data?.total || 0} registros</span>
            <button className="button secondary" disabled={offset + 50 >= (remote.data?.total || 0)} onClick={() => setOffset(offset + 50)}>Siguiente</button>
          </div>
        </Panel>
      ) : (
        <>
          <Panel>
            <p>Los perfiles amplían la cuenta existente. Asesor accede solo a expedientes asignados. Administrador gestiona estos perfiles y consulta la auditoría; requiere una cuenta de coordinación.</p>
            <p>Mientras no exista un Administrador, coordinación puede designar el primero. Después, esta sección queda reservada al Administrador. Los cambios cierran las sesiones de la cuenta modificada.</p>
            <Table headings={['Cuenta', 'Rol actual', 'Perfil', 'Departamento', 'Acción']} empty={!rows.length}>
              {rows.map(person => (
                <tr key={person.id}>
                  <td>{person.nombre}<small>{person.correo}</small></td>
                  <td>{roleNames[person.rol]}</td>
                  <td>{{ asesor: 'Asesor', administrador: 'Administrador', sin_perfil: 'Sin perfil complementario' }[person.perfil]}</td>
                  <td>{person.departamento ? departmentNames[person.departamento] : '—'}</td>
                  <td><button className="text-button" onClick={() => setSelected(person)}>Configurar</button></td>
                </tr>
              ))}
            </Table>
          </Panel>
          {selected && (
            <Panel title={`Perfil de ${selected.nombre}`}>
              <Form key={selected.id} busy={action.busy} className="form-stack" onSubmit={saveProfile}>
                <Field label="Perfil complementario" name="perfil" defaultValue={selected.perfil}>
                  <option value="sin_perfil">Sin perfil complementario</option>
                  <option value={selected.rol === 'admin' ? 'administrador' : 'asesor'}>
                    {selected.rol === 'admin' ? 'Administrador' : 'Asesor'}
                  </option>
                </Field>
                {selected.rol === 'admin' && (
                  <>
                    <Field label="Departamento" name="departamento" defaultValue={selected.departamento === 'innovatec' ? 'innovatec' : 'incubadora'}>
                      <option value="incubadora">Incubadora</option>
                      <option value="innovatec">InnovaTec</option>
                    </Field>
                    <p className="helper">Al asignar el perfil Administrador, la cuenta tendrá acceso institucional a ambos departamentos.</p>
                  </>
                )}
                <TextArea label="Motivo de asignación o revocación" name="motivo" required maxLength={500} />
                <button className="button">Guardar perfil</button>
              </Form>
            </Panel>
          )}
        </>
      )}
    </div>
  );
}
