# Modulos de Incubadora

## Alcance verificado

Las rutas autenticadas utilizan la API y PostgreSQL. La aplicacion publica
no expone rutas de vista previa. El boletin se administra desde coordinacion;
ver [gestion del boletin](boletin.md).

| Modulo | Operaciones | Comprobacion |
|---|---|---|
| Usuarios y roles | Alta, edicion, acceso por rol y separacion de coordinaciones Incubadora/InnovaTec | HTTP; no se permite degradar a un coordinador con tutorias confirmadas |
| Eventos e inscripciones | Catalogo, alta, edicion, desactivacion, reserva gratuita y cancelacion | HTTP; concurrencia por el ultimo lugar, permisos por departamento, precio y cupo |
| Tutorias | Disponibilidad propia, reserva, cancelacion, conclusion e historial | HTTP; bloqueo de solapamientos, horarios vencidos y coordinadores no disponibles |
| Seguimiento | Proyectos, integrantes, avances, tareas, estatus y comentarios | HTTP; aislamiento entre proyectos y persistencia |
| Registros y solicitudes | Borrador, anexos, revision, correcciones, aprobacion y conversion de externo a emprendedor | HTTP; descarga Word y permisos de revision |
| Reportes | Proyectos, emprendedores, avances, estadisticas y exportacion CSV | Datos de la API y renderizado; cuenta integrantes y especialidades fuera del catalogo inicial |
| Pagos | Cuenta bancaria por evento, carga de comprobante y revision manual de coordinacion | HTTP; valida imagen, permisos, rechazo/reenvio y confirmacion; no integra una pasarela |
| Innovación | Borrador, edición, envío a revisión, observaciones, correcciones, aprobación/rechazo, etapas y exportación CSV | HTTP; propiedad, duplicados, estados desactualizados, historial y avance Local → Regional → Nacional |
| Certificados de actividades | Plantillas editables, fondo PDF/imagen, emision opcional por actividad y descarga PDF | HTTP; departamentos aislados, variables de participante/evento y asistencia confirmada |

No se integra una pasarela de pagos. La coordinacion registra la cuenta del evento;
la persona participante sube una imagen del comprobante y la coordinacion del mismo
departamento la acepta o rechaza manualmente.

## Reglas de uso

- Los horarios de eventos y tutorias corresponden a `America/Mexico_City`,
  independientemente de la zona del servidor o del navegador.
- La coordinacion de Incubadora solo administra sus eventos, proyectos y pagos;
  la de InnovaTec solo los de su departamento. El perfil Administrador institucional
  conserva acceso a ambos. Estudiantes y participantes pueden consultar actividades
  de los dos departamentos.
- Las cuentas coordinadoras y su departamento se administran desde Coordinacion →
  Usuarios y Roles. La primera cuenta coordinadora puede asignar el perfil
  Administrador institucional; solo ese perfil puede gestionar ambos departamentos.
  La cuenta inicial sin perfil queda limitada a Incubadora hasta que se asigne un
  departamento; administrar accesos no concede acceso a los módulos de ambos departamentos.
- No se puede reservar una tutoria ni inscribirse en un evento que ya comenzo.
- Cada coordinador administra sus propios bloques de disponibilidad. La agenda
  general permite a coordinacion consultar y resolver sesiones.
- Las tutorias canceladas liberan el horario; su historial impide borrar el bloque.
- Al rechazar una solicitud con registro de origen, coordinacion debe indicar el
  motivo. El registro vuelve a Correcciones solicitadas, conserva su historial y
  permite modificar respuestas. Se requiere una nueva aprobacion del registro
  antes de reenviar la solicitud; al aceptarla se crea un solo proyecto.
- Las vistas sin formularios ni ventanas abiertas se actualizan cada 30 segundos
  mientras la pestaña esta visible. El boton Actualizar datos permite consultar
  manualmente. No es una conexion de notificaciones en tiempo real.
- El inicio muestra actividades futuras y tutorias cuya hora final no ha pasado.
- La baja de una cuenta con un registro inicial conserva su historial y devuelve
  un error explicativo, igual que las demas relaciones del portal.
- Innovación admite cambios del emprendedor únicamente en Borrador o Correcciones
  solicitadas. El envío bloquea la edición hasta que coordinación solicite ajustes.
  Coordinación revisa las propuestas enviadas y debe indicar observaciones al
  solicitar correcciones o rechazar. Las propuestas aprobadas avanzan una etapa
  a la vez. La participación oficial sigue sujeta a la convocatoria institucional.
- Las plantillas se editan desde Coordinacion → Certificados (`/coordinador/certificados`).
  Se pueden combinar textos, imagenes y un fondo de una pagina PDF o imagen. Al
  crear/editar una actividad, activa la opcion de emitir certificado o diploma y
  selecciona una plantilla del mismo departamento. La emision se habilita despues
  de que coordinacion confirme la asistencia; el PDF rellena nombre, actividad,
  fecha, modalidad, sede y folio. El sistema no agrega firmas ni sellos oficiales:
  usa unicamente recursos institucionales aprobados por quien administra el diseño.
- Coordinación confirma o corrige asistencia desde Eventos → Inscripciones después
  de iniciar el evento. La inscripción debe estar confirmada. El participante
  descarga el certificado desde Mis inscripciones; coordinación también puede
  descargarlo. Una corrección de asistencia impide nuevas descargas; no puede
  invalidar copias descargadas previamente.
- Una inscripción con asistencia confirmada no se cancela ni elimina. Primero
  coordinación debe corregir la asistencia si fue registrada por error.

## Verificacion reproducible

```powershell
docker compose exec -T backend python -m unittest discover -s tests -v
docker compose exec -T frontend npm test
docker compose exec -T frontend npm run build
```

Las pruebas HTTP crean y eliminan una base PostgreSQL temporal. No requieren
credenciales de usuarios reales ni modifican la base de desarrollo.

La verificación local del 6 de octubre de 2026 incluye 21 pruebas de backend,
pruebas de horarios, borradores y teléfonos, 53 páginas y 49 enlaces de interfaz,
controles de propuestas y asistencia, y compilación de producción. Las constancias
PDF se renderizan y revisan con nombres normales, largos y caracteres especiales.
La imagen final de producción también pasó las 21 pruebas de backend. La
La revisión interactiva en navegador sigue pendiente; la conexión al navegador
falló durante la sesión de implementación. Las comprobaciones de interfaz son
de renderizado y HTTP, no de interacción con clics en un navegador.

Antes de ejecutar esta versión en un entorno existente, instalar las dependencias
actualizadas del backend y ejecutar `alembic upgrade head`. La migracion
`b6d2c4e8f901` agrega el alcance por departamento y las plantillas de certificados.
En Docker, reconstruir backend incorpora las dependencias de renderizado PDF.

Para revisar flujos localmente, usa la guía de [uso local](uso-local.md) y la
verificación aislada de `scripts/verify-design-local.ps1`. Esta crea una base
temporal y cuentas sintéticas; no utiliza datos de desarrollo.
