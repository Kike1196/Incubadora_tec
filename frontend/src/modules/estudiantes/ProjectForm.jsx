import { Link, useNavigate, useParams } from 'react-router-dom';
import { usePortal } from '../../shared/portal/PortalContext.jsx';
import { usePortalRoute } from '../../shared/portal/PortalLayout.jsx';
import { Empty, Heading } from '../../shared/portal/ui.jsx';
import { SimplifiedRegistrationForm } from '../incubadora/Incubation.jsx';


export function ProjectForm() {
  const { id } = useParams();
  const { data } = usePortal();
  const { base, userId } = usePortalRoute();
  const navigate = useNavigate();
  const existing = data.projects.find(p => p.id === id && p.owner === userId);
  if (id && !existing) return <Empty>No se encontró el proyecto.</Empty>;
  if (existing) return <><Heading title="Editar proyecto" description="Consulta el proyecto y su ruta emprendedora desde el expediente." /><div className="form-actions"><Link className="button secondary" to={`${base}/proyectos/${existing.id}`}>Abrir expediente</Link><Link className="button secondary" to={`${base}/proyectos`}>Volver</Link></div></>;
  return <><Heading title="Nuevo proyecto" description="Completa el formato de registro inicial y continúa a la calculadora de viabilidad." /><SimplifiedRegistrationForm onRegistered={result => navigate(`${base}/proyectos/${result.proyecto_id}/ruta?seccion=economia`)} /></>;
}
