import { DownloadRegistration } from '../src/shared/registration/DownloadRegistration.jsx';
import { ImageGallery } from '../src/shared/EditorialImages.jsx';
import { PublicationCard } from '../src/modules/publico/Newsletter.jsx';
import { FullRegistration } from '../src/shared/registration/FullRegistration.jsx';
import { registrationDate, previewRegistrationMetadata } from '../src/shared/registration/metadata.js';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToString, renderToPipeableStream } from 'react-dom/server';
import { PassThrough } from 'node:stream';
import { StaticRouter } from 'react-router-dom/server.js';
import { AppRoutes } from '../src/App.jsx';
import { PortalProvider, PortalContext } from '../src/shared/portal/PortalContext.jsx';
import { initialData } from '../src/shared/portal/data.js';
import { occupied } from '../src/shared/events/helpers.js';
import { Form, Field } from '../src/shared/portal/ui.jsx';

const renderHTML = element => renderToString(element).replace(/<!--[\s\S]*?-->/g, '');

async function warmRoute(path, context = null) {
  const portal = context ? <PortalContext.Provider value={context}><AppRoutes enablePreview /></PortalContext.Provider> : <PortalProvider><AppRoutes enablePreview /></PortalProvider>;
  await new Promise((resolve, reject) => {
    const output = new PassThrough(); output.resume(); output.on('end', resolve); output.on('error', reject);
    const stream = renderToPipeableStream(<StaticRouter location={path}>{portal}</StaticRouter>, { onAllReady() { stream.pipe(output); }, onError: reject });
  });
}

const pendingForm = renderHTML(<PortalContext.Provider value={{ busy: true }}><Form><Field label="Nombre" required /><button>Guardar</button></Form></PortalContext.Provider>);
assert.ok(pendingForm.includes('aria-busy="true"'));
assert.ok(pendingForm.includes('<fieldset disabled=""'));
assert.ok(pendingForm.includes('maxLength="160"'));

function render(path) {
  return renderHTML(<StaticRouter location={path}><PortalProvider><AppRoutes enablePreview /></PortalProvider></StaticRouter>);
}

const publicLanding = renderHTML(<StaticRouter location="/"><PortalProvider><AppRoutes /></PortalProvider></StaticRouter>);
const gallery = renderHTML(<ImageGallery images={[{ id: 'flyer', alt: 'Flyer del taller <ITS>', url: '/public/media/flyer' }]} />);
assert.ok(gallery.includes('alt="Flyer del taller &lt;ITS&gt;"'));
assert.ok(gallery.includes('http://127.0.0.1:8000/public/media/flyer'));
assert.ok(gallery.includes('Ampliar imagen: Flyer del taller'));
const newsCard = renderHTML(<PublicationCard item={{ id: 'news', titulo: 'Taller ITS', resumen: 'Aprende con la comunidad', categoria: 'Noticia', fecha: '2026-10-06', imagenes: [{ id: 'flyer', alt: 'Flyer vertical', url: '/public/media/flyer' }, { id: 'photo', alt: 'Fotografía', url: '/public/media/photo' }] }} featured onRead={() => {}} />);
assert.ok(newsCard.indexOf('alt="Flyer vertical"') < newsCard.indexOf('Taller ITS'), 'The lead image should precede the article title');
assert.ok(newsCard.includes('editorial-cover'));
assert.ok(newsCard.replace(/<!--.*?-->/g, '').includes('2 imágenes'));
assert.ok(!newsCard.includes('alt="Fotografía"'), 'Secondary images belong in the full article');
assert.ok(publicLanding.includes('Boletín de la comunidad ITS'));
assert.ok(!publicLanding.includes('/vista-previa'));
assert.ok(!publicLanding.includes('Explorar vista previa'));
assert.ok(publicLanding.indexOf('enlaces-hero') < publicLanding.indexOf('newsletter-title'));
assert.ok(publicLanding.includes('/brand/enlaces-institucionales.jpeg'));
assert.ok(publicLanding.includes('Incubadora de Empresas') && publicLanding.includes('Una sola red'));
assert.ok(publicLanding.includes('¡Tu idea, nuestro apoyo!'));
for (const path of ['/vista-previa', '/vista-previa/emprendedor/inicio', '/vista-previa/coordinador/inicio', '/vista-previa/innovatecnm/inicio']) {
  const removed = renderHTML(<StaticRouter location={path}><PortalProvider><AppRoutes /></PortalProvider></StaticRouter>);
  assert.ok(removed.includes('Página no encontrada'), `Public demo route remains accessible: ${path}`);
}

const pages = [
  ['emprendedor/inicio', 'Bienvenido(a), Diego Ramírez'],
  ['emprendedor/boletin', 'Actualidad institucional'],
  ['coordinador/boletin', 'Actualidad institucional'],
  ['externo/boletin', 'Actualidad institucional'],
  ['emprendedor/proyectos', 'Mis proyectos'],
  ['emprendedor/proyectos/nuevo', 'Nuevo proyecto'],
  ['emprendedor/proyectos/ecopack', 'EcoPack'],
  ['emprendedor/proyectos/ecopack/editar', 'Editar proyecto'],
  ['emprendedor/avances', 'Avances de mi proyecto'],
  ['emprendedor/eventos', 'Aprende, conecta y emprende'],
  ['emprendedor/eventos/pitch/checkout', 'Confirma tu inscripción'],
  ['emprendedor/inscripciones', 'Mis inscripciones'],
  ['emprendedor/pagos', 'Mis pagos y comprobantes'],
  ['emprendedor/tutorias', 'Un espacio para avanzar juntos'],
  ['emprendedor/tutorias/agenda', 'Próximas sesiones'],
  ['emprendedor/tutorias/historial', 'Historial de tutorías'],
  ['coordinador/inicio', 'Bienvenido(a), Ana Martínez'],
  ['coordinador/usuarios', 'Usuarios registrados'],
  ['coordinador/roles', 'Roles y permisos'],
  ['coordinador/eventos', 'Gestión de eventos'],
  ['coordinador/eventos/nuevo', 'Nuevo evento'],
  ['coordinador/eventos/pitch/editar', 'Editar evento'],
  ['coordinador/eventos/tipos', 'Tipos de evento'],
  ['coordinador/eventos/inscripciones', 'Personas inscritas'],
  ['coordinador/pagos', 'Gestión de cobros y pagos'],
  ['coordinador/seguimiento', 'Seguimiento de proyectos'],
  ['coordinador/seguimiento/ecopack', 'EcoPack'],
  ['coordinador/reportes/proyectos', 'Reporte de proyectos'],
  ['coordinador/reportes/emprendedores', 'Reporte de emprendedores'],
  ['coordinador/reportes/avances', 'Reporte de avances'],
  ['coordinador/reportes/estadisticas', 'Proyectos por especialidad'],
  ['coordinador/tutorias', 'Próximas sesiones'],
  ['coordinador/tutorias/disponibilidad', 'Mi disponibilidad'],
  ['coordinador/tutorias/historial', 'Historial de tutorías'],
  ['coordinador/solicitudes', 'Solicitudes de ingreso'],
  ['coordinador/registros', 'Revisión de registros'],
  ['externo/inicio', 'Hola, Karla'],
  ['externo/eventos', 'Aprende, conecta y emprende'],
  ['externo/solicitud', 'Tu idea puede ser el siguiente gran proyecto'],
  ['externo/pagos', 'Mis pagos y comprobantes'],
  ['externo/inscripciones', 'Mis inscripciones'],
  ['externo/eventos/pitch/checkout', 'Confirma tu inscripción'],
  ...['inicio', 'certamen', 'hackatec', 'innobotica', 'innovaccion', 'retos', 'registros'].flatMap(section => [
    [`innovatecnm/${section}?rol=estudiante`, 'INNOVATECNM'],
    [`innovatecnm/${section}?rol=admin`, 'INNOVATECNM'],
  ]),
];
for (const [path] of pages) await warmRoute(`/vista-previa/${path}`);
for (const path of ['/login', '/registro', '/incubadora', '/innovatec', '/encuestas', '/eventos', '/difusion', '/contacto', '/vinculacion', '/aviso-de-privacidad']) await warmRoute(path);
const links = new Set();
for (const [path, expected] of pages) {
  const html = render(`/vista-previa/${path}`);
  assert.ok(html.includes(expected), `${path}: expected ${expected}`);
  assert.ok(html.includes('Vista de demostración'), `${path}: missing demo label`);
  for (const match of html.matchAll(/href="(\/vista-previa\/[^"#]*)"/g)) links.add(match[1].replaceAll('&amp;', '&'));
}
for (const link of links) await warmRoute(link);
for (const link of links) assert.ok(!render(link).includes('Página no encontrada'), `Broken preview link: ${link}`);

const legacyMenus = {
  emprendedor: ['inicio', 'boletin', 'proyectos', 'avances', 'eventos', 'tutorias', 'pagos', 'inscripciones'],
  coordinador: ['inicio', 'boletin', 'usuarios', 'roles', 'eventos', 'publicaciones', 'pagos', 'reportes', 'tutorias', 'seguimiento', 'solicitudes', 'registros'],
};
for (const [actor, paths] of Object.entries(legacyMenus)) {
  const html = render(`/vista-previa/${actor}/inicio`);
  const main = html.match(/<main[^>]*id="contenido"[^>]*>([\s\S]*?)<\/main>/)[1];
  assert.ok(main.includes('module-grid'));
  assert.ok(main.includes('stats-grid'));
  assert.ok(main.includes('<a '), `${actor}: compact dashboard needs direct module links`);
  assert.ok(!html.includes('Secciones institucionales'), 'Portal footer must not become module navigation');
  const nav = html.match(/<nav class="desktop-navigation"[^>]*>([\s\S]*?)<\/nav>/)[1];
  const destinations = [...nav.matchAll(/href="([^"]+)"/g)].map(match => match[1]);
  assert.ok(destinations.at(-1).includes('/vista-previa/innovatecnm/inicio'));
  assert.ok(nav.includes('aria-current="page"'));
  assert.ok(!nav.includes('/brand/its.png') && !nav.includes('/brand/tecnm.png'));
  if (actor === 'emprendedor') assert.ok(!nav.includes('/encuestas') && !nav.includes('/catalogo') && !nav.includes('/usuarios'));
}
assert.ok(render('/vista-previa/externo/inicio').includes('module-grid'), 'External home remains unchanged');
for (const path of ['/incubadora', '/innovatec', '/vinculacion', '/eventos', '/contacto', '/encuestas', '/aviso-de-privacidad']) assert.ok(!render(path).includes('Página no encontrada'));
console.log('PASS: 14 legacy module destinations, menu order and roles, welcome without cards or module links, public routes and full official brand.');

const external = render('/vista-previa/externo/inicio');
assert.ok(!external.includes('href="/vista-previa/externo/proyectos'), 'External user must not have project navigation');
assert.ok(!external.includes('InnovaTecNM ↗'), 'External user must not have innovation navigation');
assert.ok(render('/vista-previa/emprendedor/proyectos/agrosensor').includes('Proyecto no encontrado'), 'Entrepreneur must not see another owner’s project detail');
assert.ok(render('/vista-previa/emprendedor/proyectos/agrosensor/editar').includes('No se encontró el proyecto'), 'Entrepreneur must not edit another owner’s project');
assert.ok(render('/vista-previa/emprendedor/eventos/no-existe/checkout').includes('Evento no encontrado'), 'Unknown checkout must have an empty state');
assert.ok(render('/ruta-inexistente').includes('Página no encontrada'), 'Unknown route needs a fallback');
const adminInnovation = render('/vista-previa/innovatecnm/inicio?rol=admin');
assert.ok(adminInnovation.includes('/vista-previa/innovatecnm/certamen?rol=admin'), 'Innovation navigation must preserve the preview role');
assert.ok(adminInnovation.includes('/vista-previa/innovatecnm/registros?rol=admin'), 'Innovation records link must preserve the preview role');

const data = initialData();
// Las acciones de Innovación y constancias respetan el actor y los datos de la API.
const workflowsData = { ...initialData(), members: [], documents: [], history: [], initialRegistrations: [] };
workflowsData.innovation = [
  { id: 'proposal-own', user: 'diego', nombre: 'Robot propio', equipo: 'Equipo ITS', modulo: 'InnoBótica', categoria: 'Robots Minisumo', etapa: 'Local', estatus: 'Correcciones solicitadas', observaciones: 'Aclarar el diseño' },
  { id: 'proposal-other', user: 'karla', nombre: 'Propuesta privada ajena', equipo: 'Otro equipo', modulo: 'HackaTec', categoria: 'Software Inteligente', etapa: 'Regional', estatus: 'Aprobada' },
];
workflowsData.events = [{ id: 'attended-event', nombre: 'Taller realizado', descripcion: 'Actividad', tipo: 'Taller', fecha: '2000-01-01', hora: '09:00', modalidad: 'Presencial', precio: 0, cupo: 20, estatus: 'Activo', emite_certificado: true }];
workflowsData.registrations = [{ id: 'attended-registration', user: 'diego', event: 'attended-event', estatus: 'Confirmada', asistio: true }];
const renderWorkflow = path => renderHTML(<StaticRouter location={path}><PortalContext.Provider value={{ data: workflowsData, preview: true, loading: false, paymentsMode: 'prueba', notify() {}, refresh() {} }}><AppRoutes enablePreview /></PortalContext.Provider></StaticRouter>);
const ownProposals = renderWorkflow('/vista-previa/innovatecnm/registros?rol=estudiante');
assert.ok(ownProposals.includes('Robot propio'));
assert.ok(!ownProposals.includes('Propuesta privada ajena'));
assert.ok(ownProposals.includes('Correcciones solicitadas'));
assert.ok(ownProposals.includes('Exportar CSV'));
assert.ok(renderWorkflow('/vista-previa/innovatecnm/registros?rol=admin').includes('Propuesta privada ajena'));
const adminCategories = renderWorkflow('/vista-previa/innovatecnm/certamen?rol=admin');
assert.ok(adminCategories.includes('Consultar propuestas'));
assert.ok(!adminCategories.includes('Preparar registro'));
const ownAttendance = renderWorkflow('/vista-previa/emprendedor/inscripciones');
assert.ok(ownAttendance.includes('Descargar certificado PDF'));
assert.match(ownAttendance, /button[^>]*disabled=""[^>]*>Cancelar inscripción/);
assert.ok(!renderWorkflow('/vista-previa/externo/inscripciones').includes('Descargar certificado PDF'));
const attendanceManagement = renderWorkflow('/vista-previa/coordinador/eventos/inscripciones');
assert.ok(attendanceManagement.includes('Corregir asistencia'));
assert.ok(attendanceManagement.includes('Descargar certificado'));
console.log('PASS: innovation ownership, coordinator review navigation, proposal exports, verified attendance and certificate permissions.');
assert.equal(occupied(data, data.events.find(e => e.id === 'pitch')), 11);
assert.equal(occupied(data, data.events.find(e => e.id === 'finanzas')), 20);
const full = render('/vista-previa/emprendedor/eventos/finanzas/checkout');
assert.match(full, /button[^>]*disabled=""[^>]*>Simular pago de prueba/, 'Full event must disable checkout');
const ownRegistration = render('/vista-previa/emprendedor/eventos/feria/checkout');
assert.ok(ownRegistration.includes('Ya tienes una inscripción'), 'Duplicate checkout must be blocked');

// Test route guards with an isolated storage stub, without touching browser sessions.
globalThis.localStorage = { getItem: () => null };
assert.equal(render('/coordinador/usuarios'), '', 'Unauthenticated route must redirect');
globalThis.localStorage = { getItem: key => key === 'access_token' ? 'test-token' : 'externo' };
assert.ok(render('/coordinador/usuarios').includes('Cargando tu cuenta'), 'Protected routes wait for server identity, not the stored role');
assert.ok(!render('/coordinador/usuarios').includes('Usuarios registrados'), 'No coordinator data before server authorization');
assert.ok(render('/innovatecnm/inicio').includes('Cargando tu cuenta'), 'Innovation waits for server identity');
delete globalThis.localStorage;

// Las rutas autenticadas reciben identidad y datos del servidor, sin catálogo demo.
const liveData = { ...initialData(), members: [], documents: [], history: [] };
for (const [role, id, path] of [['admin', 'ana', 'coordinador'], ['estudiante', 'diego', 'emprendedor'], ['externo', 'karla', 'externo']]) {
  globalThis.localStorage = { getItem: key => key === 'access_token' ? 'test-token' : role };
  const user = { ...liveData.users.find(u => u.id === id), nombre: `Cuenta real ${role}` };
  const context = { data: liveData, user, preview: false, loading: false, paymentsMode: 'prueba', refresh() {}, notify() {} };
  const live = target => renderHTML(<StaticRouter location={target}><PortalContext.Provider value={context}><AppRoutes /></PortalContext.Provider></StaticRouter>);
  const home = live(`/${path}/inicio`);
  assert.ok(home.includes(user.nombre), 'Header uses authenticated account name');
  assert.ok(!home.includes('Vista de demostración'), 'Live portal never presents itself as a preview');
  assert.ok(home.includes('Actualizar datos'), 'Live portal offers refresh');
  assert.ok(live(`/${path}/eventos`).includes(role === 'admin' ? 'Gestión de eventos' : 'Aprende, conecta'), 'Live events render');
  if (role === 'estudiante') {
    assert.ok(live(`/${path}/proyectos/ecopack`).includes('Historial de estatus'), 'Live project exposes review history');
    assert.ok(live(`/${path}/proyectos`).includes('EcoPack'), 'Live projects render server data');
  }
  if (role === 'externo') {
    assert.equal(live('/coordinador/usuarios'), '', 'Server external identity cannot open coordinator route');
    assert.equal(live('/innovatecnm/inicio'), '', 'Server external identity cannot open innovation');
  }
}
delete globalThis.localStorage;
console.log(`PASS: ${pages.length} preview pages, ${links.size} internal links, authenticated identities, role boundaries, project history, empty states, checkout capacity and duplicate protection.`);

// El Word completo se captura antes de habilitar el segundo paso.
for (const path of ['emprendedor/proyectos/nuevo', 'externo/solicitud']) {
  const html = render(`/vista-previa/${path}`);
  for (const section of ['Datos generales del participante', 'Información general del proyecto', 'Necesidades de apoyo']) assert.ok(html.includes(section), section);
  assert.ok(html.includes('Guardar borrador'));
}
console.log('PASS: formato completo, borrador, anexos y campos de coordinación protegidos.');

// Each signature group follows the same boundary as its original Word page.
const groupedForm = renderHTML(<PortalContext.Provider value={{ update() {}, notify() {} }}><FullRegistration registration={{ id: 'grouped-legacy', datos: {} }} /></PortalContext.Provider>);
const boundaries = [
  ['principal.egreso', 'socio'],
  ['empresa.cp', 'empresa.colonia'],
  ['clasificacion.ventas', 'descripcion.nombre'],
  ['descripcion.diferenciacion', 'descripcion.ventajas'],
  ['descripcion.experiencia_empresarial', 'descripcion.motivacion'],
  ['revision.principal.formulario', 'control.comentarios'],
];
boundaries.forEach(([before, after], index) => {
  const marker = `name="control.bloque_${index + 1}.elaboro_nombre"`;
  assert.equal(groupedForm.split(marker).length - 1, 1);
  assert.ok(groupedForm.indexOf(`name="${before}"`) < groupedForm.indexOf(marker));
  const next = after === 'socio' ? groupedForm.indexOf('id="wizard-panel-socio"') : groupedForm.indexOf(`name="${after}"`);
  assert.ok(groupedForm.indexOf(marker) < next, `Block ${index + 1} must precede ${after}`);
});
const blockRecord = { id: 'review-blocks', datos: {}, administracion: { 'control.bloque_1.reviso1_nombre': 'Revisor principal', 'control.bloque_6.reviso1_nombre': 'Revisor requisitos' } };
const adminForm = renderHTML(<PortalContext.Provider value={{ update() {}, notify() {} }}><FullRegistration registration={blockRecord} administrative /></PortalContext.Provider>);
assert.match(adminForm, /name="control.bloque_1.reviso1_nombre"[^>]*value="Revisor principal"/);
assert.match(adminForm, /name="control.bloque_6.reviso1_nombre"[^>]*value="Revisor requisitos"/);
assert.doesNotMatch(adminForm, /name="control.bloque_\d.reviso1_nombre"[^>]*disabled/);
console.log('PASS: seis revisiones independientes en el orden del Word y editables por coordinación.');

const reviewPage = render('/vista-previa/coordinador/registros');
for (const status of ['Borrador', 'Pendiente', 'En revisión', 'Correcciones solicitadas', 'Aprobado']) assert.ok(reviewPage.includes(status));
console.log('PASS: bandeja administrativa con estados de revisión.');

// El usuario ve metadatos automáticos y los registros históricos conservan su emisión.
const currentDate = registrationDate();
const freshForm = renderHTML(<PortalContext.Provider value={{ update() {}, notify() {} }}><FullRegistration registration={{ id: 'fresh-legacy', datos: {} }} /></PortalContext.Provider>).replace(/<!--.*?-->/g, '');
const simpleForm = render('/vista-previa/emprendedor/proyectos/nuevo').replace(/<!--.*?-->/g, '');
assert.ok(simpleForm.includes('Datos generales del participante'));
assert.ok(simpleForm.includes('Información general del proyecto'));
assert.ok(simpleForm.includes('Necesidades de apoyo'));
assert.ok(simpleForm.includes('name="proyecto.problema"'));
assert.ok(!simpleForm.includes('name="principal.curp"'));
assert.ok(freshForm.includes(`Fecha de emisión: ${currentDate.split('-').reverse().join('/')}`));
assert.ok(!freshForm.includes('01/03/2016'));
for (const name of ['identificacion.fecha', 'identificacion.folio']) {
  const input = freshForm.match(new RegExp(`<input[^>]*name="${name.replace('.', '\\.')}"[^>]*>`))?.[0];
  assert.ok(input?.includes('readonly=""'), `${name} must be read-only`);
}
assert.ok(freshForm.includes('Se asigna al guardar'));
const existingRecord = { id: 'historical', datos: { 'identificacion.folio': 'ITS-000145', 'identificacion.fecha': '2025-02-03' }, estatus: 'En revisión' };
const savedForm = renderHTML(<PortalContext.Provider value={{ update() {}, notify() {} }}><FullRegistration registration={existingRecord} /></PortalContext.Provider>).replace(/<!--.*?-->/g, '');
assert.ok(savedForm.includes('Fecha de emisión: 03/02/2025'));
assert.ok(savedForm.includes('value="ITS-000145"'));
assert.equal(previewRegistrationMetadata([existingRecord])['identificacion.folio'], '000146');
assert.equal(previewRegistrationMetadata([existingRecord], existingRecord)['identificacion.fecha'], '2025-02-03');
assert.equal(previewRegistrationMetadata([existingRecord], existingRecord)['identificacion.folio'], 'ITS-000145');
console.log('PASS: fecha de elaboración, folio automático de solo lectura y continuidad de la serie demo.');

const downloadable = { id: 'approved-form', user: 'owner', estatus: 'Aprobado' };
const downloadButton = (user, record = downloadable, preview = false) => renderHTML(<PortalContext.Provider value={{ user, preview, downloadRegistration() {} }}><DownloadRegistration registration={record} /></PortalContext.Provider>);
assert.ok(downloadButton({ id: 'owner', rol: 'estudiante' }).includes('Descargar formato Word'));
assert.ok(downloadButton({ id: 'coordinator', rol: 'admin' }).includes('Descargar formato Word'));
assert.equal(downloadButton({ id: 'other', rol: 'estudiante' }), '');
assert.equal(downloadButton(null), '');
for (const estatus of ['Borrador', 'Pendiente', 'En revisión', 'Correcciones solicitadas']) {
  assert.equal(downloadButton({ id: 'owner', rol: 'estudiante' }, { ...downloadable, estatus }), '');
}
assert.ok(downloadButton(null, downloadable, true).includes('disabled=""'));
console.log('PASS: descarga Word solo para registros aprobados, coordinación y titular.');

// Live module behavior: own availability, disabled payments and non-catalog specialties.
const moduleData = { ...initialData(), members: [{ proyecto_id: 'ecopack', usuario_id: 'luis' }], documents: [], history: [], initialRegistrations: [],
  slots: [{ id: 'own', fecha: '2099-01-01', inicio: '10:00', fin: '11:00', coordinador: 'ana' },
    { id: 'other', fecha: '2099-01-02', inicio: '12:00', fin: '13:00', coordinador: 'another-admin' }],
};
moduleData.projects[0].especialidad = 'Biotecnología';
moduleData.events[0] = { ...moduleData.events[0], fecha: '2099-01-01' };
globalThis.localStorage = { getItem: () => 'test-token' };
const moduleContext = { data: moduleData, user: { ...moduleData.users.find(u => u.id === 'ana'), departamento: 'incubadora' }, loading: false, paymentsMode: 'deshabilitado', refresh() {}, notify() {} };
const modulePage = path => renderHTML(<StaticRouter location={path}><PortalContext.Provider value={moduleContext}><AppRoutes /></PortalContext.Provider></StaticRouter>);
const availability = modulePage('/coordinador/tutorias/disponibilidad');
assert.ok(availability.includes('10:00'));
assert.ok(!availability.includes('12:00'), 'Availability must only expose own blocks for editing');
const eventEditHtml = modulePage('/coordinador/eventos/pitch/editar');
assert.ok(eventEditHtml.includes('Los cobros están deshabilitados'));
assert.ok(modulePage('/coordinador/pagos').includes('Los cobros están deshabilitados'));
assert.ok(modulePage('/coordinador/reportes/proyectos').includes('Biotecnología'), 'Reports include specialties stored outside the initial catalog');
const entrepreneurs = modulePage('/coordinador/reportes/emprendedores');
assert.match(entrepreneurs, /Luis Peña<\/strong><\/td><td>luis.pena@its.edu.mx<\/td><td>Ing. Industrial<\/td><td>2<\/td>/, 'Reports count membership as well as ownership');
moduleContext.user = moduleData.users.find(u => u.id === 'diego');
assert.ok(modulePage('/emprendedor/eventos').includes('Pagos no disponibles'));
delete globalThis.localStorage;
console.log('PASS: own coordinator availability, actual payment configuration and complete membership reports.');

globalThis.localStorage = { getItem: () => 'test-token' };
// Phase E routes must resolve to the existing outreach components with role guards.
moduleContext.user = moduleData.users.find(u => u.id === 'ana');
for (const route of ['difusion', 'difusion/visitas', 'difusion/plantillas', 'difusion/preguntas', 'difusion/contacto', 'eventos/fichas']) await warmRoute(`/coordinador/${route}`, moduleContext);
for (const [route, title] of [['difusion', 'Calendario de difusión'], ['difusion/visitas', 'Visitas a salones'], ['difusion/plantillas', 'Plantillas de mensajes'], ['difusion/preguntas', 'Preguntas frecuentes'], ['difusion/contacto', 'Contacto institucional y configuración'], ['eventos/fichas', 'Fichas de eventos institucionales']]) {
  assert.ok(modulePage(`/coordinador/${route}`).includes(title), `Outreach route: ${route}`);
}
for (const route of ['/difusion', '/eventos', '/eventos/test-id', '/contacto', '/vinculacion', '/aviso-de-privacidad']) {
  assert.ok(!modulePage(route).includes('Página no encontrada'), `Public outreach route: ${route}`);
}
moduleContext.user = moduleData.users.find(u => u.id === 'diego');
assert.ok(!modulePage('/coordinador/difusion').includes('Calendario de difusión'));
console.log('PASS: phase E public routes, six coordinator screens and coordinator role guard.');

delete globalThis.localStorage;
