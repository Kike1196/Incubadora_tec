# Auditoría técnica de formularios

## Alcance y arquitectura revisada

Se revisaron las páginas activas de `frontend/`, los scripts compartidos e incrustados, todos los routers montados en `backend/server.js`, sus controladores, los manifiestos npm, la conexión MySQL y el esquema SQL del repositorio. El stack sigue siendo HTML/CSS/JavaScript, Express 5, CommonJS, `mysql2` y MySQL 8. No se añadieron frameworks, ORM ni dependencias.

El flujo es: controles HTML → JSON mediante `FormTools.fetch` → comprobación de origen → sesión persistente → autorización por operación/recurso → validación del DTO específico → consultas parametrizadas/transacciones → restricciones SQL → respuesta → actualización de interfaz. Los archivos viajan como base64 y se almacenan como BLOB; no se utilizan nombres o rutas del navegador para escribir archivos.

El esquema SQL está reconstruido desde las consultas; no constituye evidencia de la estructura efectiva de producción. Las pruebas utilizaron un MySQL temporal independiente, con verificación de `@@datadir` antes de ejecutar SQL. No se consultaron ni modificaron datos de producción, archivos `.env`, infraestructura o historial de Git. Se conservaron las modificaciones y eliminaciones que ya existían al iniciar la tarea.

## Formularios revisados

| Página | Controles y operaciones | Flujo persistente |
|---|---|---|
| `frontend/auth/login.html` | Correo y contraseña; inicio de sesión | `POST /api/login` → usuarios/persona/rol/sesiones |
| `frontend/auth/registroE.html` | Datos personales, domicilio, datos económicos, RFC, CURP, número de control, especialidad y contraseña | `POST /api/registro` → persona y usuarios en una transacción |
| `frontend/coordinador/gestionUsuarios.html` | Búsqueda, creación, edición y eliminación de cuentas; catálogos y rol | `/api/usuarios/*` → persona/usuarios/rol/especialidad |
| `frontend/coordinador/roles.html` | Nombre, permiso, búsqueda, creación, edición y eliminación de roles | `/api/roles`, `/api/usuarios-con-rol`, `/api/buscar-usuario` |
| `frontend/coordinador/eventos/crudtipodeventos.html` | Nombre, búsqueda de eventos, creación, edición y eliminación de tipos | `/api/tipos-eventos`, `/api/eventos-con-tipo/*` |
| `frontend/coordinador/eventos/CRUDEventos.html` | Nombre, encargado, tipo, fecha, cupo, descripción, búsqueda y CRUD | `/api/eventos/*` → eventos/usuarios/tipos_eventos |
| `frontend/coordinador/eventos/gestioninscripcioneventos.html` | Búsqueda, selección de evento, consulta de asistentes y cancelación autorizada | `/api/inscripciones/evento/:id_evento`, `DELETE /api/inscripciones` → persona_has_eventos/persona |
| `frontend/emprendedor/inscripcionaeventos.html` | Búsqueda, selección, inscripción y cancelación propias | `/api/eventos`, `/api/inscripciones`, `/api/inscripciones/persona/:id_persona` |
| `frontend/emprendedor/crearproyecto.html` | Nombre, descripción, archivo, búsqueda/selección de socios, guardar/limpiar y descargar formato | `/api/crearProyecto`, `/api/usuarios` → proyecto/persona_has_proyecto |
| `frontend/emprendedor/proyectos.html` | Consulta, filtros, aprobación/rechazo y descarga | `/api/proyectos/:id_usuario`, `/api/proyectos/estatus`, `/api/archivo/:id` |
| `frontend/coordinador/seguimientoProyectos.html` | Proyecto, nombre/estado de tarea y crear/editar/eliminar | `/api/seguimiento/*` → proyecto/tarea |
| `frontend/coordinador/avancesProyectoC.html` | Búsqueda, comentario, progreso y exportación | `/api/reportes/*` → proyecto/avances/tarea |
| `frontend/emprendedor/avancesMiProyecto.html` | Búsqueda propia, hito, notas, comentario y exportación | `/api/reportes/proyectos/*` → proyecto/avances |
| `frontend/coordinador/tutorias/disponibilidad.html` | Mes, tutor, día, rango horario, selección de rango guardado y CRUD | `/api/tutorias/disponibilidad` → disponibilidad_tuto |
| `frontend/coordinador/tutorias/tutorias.html` | Mes, emprendedor, proyecto, tutor, fecha, horas y CRUD | `/api/tutorias/registrar` → tutoria/proyecto/usuarios/disponibilidad_tuto |
| `frontend/emprendedor/tutorias/tutorias_E.html` | Proyecto, fecha, hora inicial/final, solicitud y cancelación propia | `/api/tutorias/registrar`, `/api/tutorias/tutorias/usuario/:id_usuario` |
| `frontend/coordinador/tutorias/historial.html` | Mes y selección de fecha; historial | `/api/tutorias/tutorias-listado` |
| `frontend/emprendedor/tutorias/historial_E.html` | Mes y selección de fecha; historial propio | `/api/tutorias/tutorias/usuario/:id_usuario` |
| `frontend/coordinador/reportes/reporteEmprendedoresC.html` | Búsqueda local y exportación del reporte | `/api/reportes/emprendedores` |
| `frontend/coordinador/reportes/reporteProyectosC.html` | Búsqueda local y exportación del reporte | `/api/reportes/proyectos` |
| `frontend/coordinador/reportes/reportesC.html` | Búsqueda de reportes y navegación | Filtra enlaces existentes; no escribe en BD |
| `frontend/coordinador/reportes/estadisticasC.html` | Recarga, selección de gráfica y exportación | `/api/reportes/estadisticas`; sin DTO de escritura |
| `frontend/coordinador/inicioC.html`, `frontend/emprendedor/inicioE.html` | Navegación y cierre de sesión | `POST /api/logout` revoca la sesión en el servidor |

No hay un flujo persistente de borradores ni checkboxes de negocio activos. Los radios de los historiales pertenecían a filas de ejemplo; fueron reemplazados por los registros reales. Los módulos vacíos y las rutas de inscripción antiguas no montadas se identificaron como código inactivo y no se utilizaron como evidencia de funcionalidad. Los directorios de respaldo ya estaban eliminados antes de la auditoría.

## Problemas encontrados y soluciones implementadas

| Archivo(s) | Problema comprobado | Riesgo | Solución |
|---|---|---|---|
| `backend/server.js`, routers montados | APIs accesibles sin sesión; roles e IDs confiados al navegador | Crítico | Sesiones aleatorias persistentes, autorización y comprobación de propiedad antes de acceder a recursos |
| `loginController.js`, `registrocontrolador.js`, `gestionUsuariosController.js` | Contraseñas en texto plano y mensajes distintos para cuenta inexistente/contraseña errónea | Crítico | Hash scrypt con salt aleatorio, comparación segura, respuesta de autenticación uniforme, migración compatible y límite de intentos |
| `loginController.js`, `frontend/auth/login.html` | No se devolvía id_persona; el navegador lo sustituía por id_usuario | Alto | Devolver y guardar ambos IDs reales; probarlos con valores distintos |
| `frontend/auth/registroE.html` | Enviaba `dependientes` mientras el servidor esperaba `dependientes_eco`; eliminaba espacios de contraseñas | Alto | Contrato y tipos corregidos; contraseñas preservadas exactamente |
| Registro y gestión de usuarios | Guardado de persona/usuario en operaciones independientes; duplicados e inconsistencias entre roles/especialidades | Alto | Transacciones, FKs existentes, verificación de catálogos, unicidad normalizada y exclusión del registro editado |
| Gestión de usuarios y roles | Asignación de privilegios sin autorización; modificación de roles base podía alterar la interpretación del acceso | Crítico | Sólo administradores gestionan roles; coordinadores no gestionan cuentas administradoras; protección de los tres roles base |
| `proyectoController.js` | Proyectos/socios no atómicos, socios inexistentes ignorados, ID del autor manipulable | Alto | Autor autenticado, lista validada y sin repeticiones, transacción que revierte todos los cambios ante fallo |
| `proyectoController.js`, `lib/uploads.js` | Base64 permisivo; cualquier ZIP considerado DOCX; tamaño medido sobre texto codificado; archivo completo impreso en logs | Crítico | Codificación canónica, límite de 10 MB decodificados, firmas de contenido y directorio ZIP acotado para DOCX, eliminación de logs sensibles |
| Descarga de archivos | Archivo accesible por ID sin propiedad; nombre de proyecto interpolado en cabecera HTTP | Crítico | Acceso del propietario/socio/personal autorizado, nombre de descarga numérico seguro, attachment y nosniff |
| Formato de registro y descarga | Archivo `.docx` realmente OLE Word `.doc` | Medio | Conservar URL y servir descarga con MIME y extensión verdaderos |
| `eventosControlador.js`, `lib/event-writes.js` | Validaciones mínimas; inexistencias aparentaban éxito; reducción de cupo por debajo de inscritos | Alto | DTO validado, catálogos reales, 404/409 y cupo consistente |
| Inscripciones | Consulta de cupo y alta sin bloqueo permitía exceder la capacidad; persona manipulable | Crítico | Bloqueo de la fila del evento dentro de la transacción y control de identidad/duplicados |
| `frontend/emprendedor/inscripcionaeventos.html` | Pantalla mostraba asistentes y no permitía inscripción | Alto | Consulta de eventos e inscripción/cancelación propias; listado personal protegido; asistentes reservado al personal autorizado |
| `tutoriasControlador.js`, `lib/tutoring.js` | Horas comparadas sin comprobar formato; proyecto ajeno aceptado; disponibilidad no comprobada; choques concurrentes | Crítico | Fechas/horas reales, proyecto del emprendedor, tutor con rol correcto, disponibilidad y bloqueos para evitar solapamientos |
| Edición de tutorías | Comentario `//` incrustado en SQL producía error; actualizaciones de disponibilidad por día afectaban múltiples rangos | Alto | Consultas corregidas y selección inequívoca de rango; compatibilidad por tutor/día sólo cuando existe un único registro |
| `frontend/emprendedor/tutorias/tutorias_E.html` | Usaba `hora` en vez de `hora_inicio/hora_fin`; fecha autocompletada antes de generar días | Alto | Contrato de rango completo, generación de opciones y orden correcto de actualización de fecha |
| Tutorías del coordinador | Horas fijas y sólo primer rango de disponibilidad | Alto | Opciones generadas desde todos los rangos existentes y selector de disponibilidad guardada |
| Historias de tutorías | Radios/filas de ejemplo sin conexión a la API | Alto | Datos persistentes reales, filtro por mes/fecha y control de acceso |
| `seguimientoController.js` | Rol de consulta enviado por usuario; estado arbitrario y tipos no comprobados | Crítico/Alto | Rol real de la sesión, DTO validado, estado permitido, proyecto existente y relaciones verificadas |
| `reportesController.js` | Variable inexistente `id_usuario-usuario`, ID de progreso leído de una ruta sin ese parámetro, exportación incompatible entre rutas | Alto | Variables/IDs normalizados conservando las rutas existentes |
| Reportes y avances | Desestructuración incorrecta del helper `query`, autores manipulables y progreso no entero | Alto | Resultado correcto, autor de sesión y entero 0–100; acceso al proyecto antes de consultar/escribir/exportar |
| Templates HTML en páginas activas | Datos introducidos directamente en innerHTML y nombres dentro de handlers JavaScript | Crítico | Escape en el punto de renderizado y eventos DOM para tarjetas de eventos; datos válidos se conservan sin eliminar HTML de la BD |
| Scripts de envío | Éxito mostrado sin comprobar HTTP, repetición de solicitudes y campos borrados tras fallos | Alto/Medio | Transporte compartido que comprueba HTTP antes de ejecutar el flujo de éxito, bloqueo de botones, feedback y conservación de datos |
| Formularios y navegación | Localhost fijo, filtros sin conexión, descarga sin acción, controles con labels incompletos y edición de eventos históricos bloqueada | Medio | URLs del mismo origen, filtros conectados, descarga funcional, nombres accesibles, mensajes aria-live y selectores que conservan la fecha original al editar |
| Fechas entre MySQL y navegador | DATE serializado como instante podía cambiar de día | Medio | DATE/DATETIME como strings y presentación de fechas civiles sin conversión UTC accidental |
| Errores y logs | Respuestas con err.message, SQL/datos privados y cuerpos completos en consola | Alto | Errores controlados 400/401/403/404/409/413/429; 500 reservado a fallos internos; diagnóstico sin payloads |

## Validaciones agregadas

| Campo/grupo | Regla |
|---|---|
| nombre/apellido | Texto requerido, 1–100 caracteres Unicode, trim y espacios internos normalizados; letras, marcas combinadas, apóstrofes y guiones; sin números |
| correo | Requerido, máximo 150, formato básico, trim y minúsculas; unicidad con normalización y sin falso duplicado al editar |
| teléfono | Opcional en administración, requerido en registro; hasta 20 caracteres, mínimo 10 dígitos; dígitos, prefijo +, espacios, paréntesis y guiones |
| fecha_nacimiento | Fecha real YYYY-MM-DD y no futura. El registro conserva el rango del selector existente: desde 1950 |
| ingresos | Valor finito no negativo con máximo dos decimales; compatible con DECIMAL(10,2). Administración hasta 99,999,999.99; registro conserva máximo 1,000,000 |
| dependientes_eco | Entero no negativo; 0 se conserva correctamente; el formato entero decimal de los selectores antiguos se convierte explícitamente |
| RFC/CURP | Opcionales en administración, requeridos en registro; formato, longitud 12–13/18, mayúsculas y segmento de fecha real. No certifican existencia ante SAT/RENAPO |
| colonia/calle/CP | Trim y límites 100/150; CP de cinco dígitos, conserva ceros iniciales. Se permiten números/caracteres válidos del domicilio |
| número de control | Administración hasta 20 caracteres; registro conserva 8–10 dígitos. No se añadió unicidad sin requisito comprobado |
| género/estado civil/jornada | Registro usa sus opciones existentes. Administración acepta los catálogos actuales y los valores históricos presentes, evitando bloquear su edición legítima |
| contraseña | Nuevas/cambiadas: 8–128, sin trim. Login admite contraseñas antiguas más cortas para migrarlas. Hash, salt y comparación segura; nunca se devuelven hashes ni contraseñas |
| especialidad/rol/encargado/tutor | IDs enteros positivos existentes; permiso de uso y rol real comprobados; rol del registro obtenido por nombre Emprendedor, no por ID fijo |
| nombre_proyecto/evento/tarea/hito | Texto no vacío con máximo 150; tipo de evento 100 y rol 30 |
| descripciones/notas/comentarios | Texto, máximo 16,000; comentarios e hitos obligatorios cuando la operación los necesita; valores opcionales vacíos se convierten a NULL |
| cupo/progreso | Enteros finitos; cupo no negativo y no menor que inscritos; progreso 0–100. Se rechazan booleanos, NaN, Infinity, exponentes y conversiones ambiguas |
| fecha_evento/tutoría | Fechas reales. Alta de evento y programación de tutoría no permiten días pasados según America/Mexico_City |
| horarios | HH:MM o HH:MM:SS reales; fin posterior al inicio; disponibilidad efectiva y ausencia de choques del tutor y del emprendedor |
| socios | Arreglo máximo de 100, IDs reales sin repetición; nombres auxiliares no se guardan como datos de persona |
| archivo | Opcional, base64 canónico, no vacío si enviado y máximo 10 MB; firmas PDF/DOC y estructura DOCX; ZIP cifrado, expansiones excesivas, traversal y ciertos contenidos activos rechazados |
| DTOs | Campos permitidos por operación; objetos/arrays/booleanos rechazados cuando no corresponden; no se acepta una entidad completa como cuerpo de solicitud |

## Cambios de tipos

Los IDs, dependientes, cupo y progreso se transmiten como números desde el cliente y se validan como enteros. Para compatibilidad, el servidor admite sólo strings decimales canónicos de selectores, con conversión explícita. No se usa Number indiscriminadamente ni se interpreta `"false"` como true. Los importes están acotados a dos decimales y se almacenan como DECIMAL. CP, RFC, CURP y número de control conservan su naturaleza de texto. Las fechas civiles son strings y los adjuntos se convierten a Buffer. El proyecto sigue siendo JavaScript; no se introdujeron `any`, supresiones de TypeScript ni cambios de lenguaje.

## Cambios de backend y archivos

Se modificaron los controladores de login, registro, gestión de usuarios, proyectos, roles, tipos de evento, eventos, tutorías, seguimiento y reportes. Los routers activos validan parámetros de ID. `server.js` monta autenticación, autorización, origen, límites y errores; conserva los endpoints previos y añade `/api/session` y `/api/logout`.

Se añadieron `backend/lib/{validation,errors,passwords,auth,accounts,transaction,api-guard,uploads,rate-limit,event-writes,tutoring}.js`. Mantienen el patrón router/controlador existente y concentran reglas repetidas, seguridad y transacciones.

En frontend se añadió `js/form-tools.js` para transporte/feedback; `event-enrollment.js`, `tutoring-history.js` y `availability-picker.js` completan flujos existentes. Las páginas activas consumidoras fueron alineadas con estos contratos. Las pantallas de inicio utilizan el cierre de sesión real.

La verificación vive en `backend/tests/` y `backend/scripts/`. `backend/package.json` ahora declara `check`, `test` y `test:integration`. El script `migrate-passwords.cjs` convierte contraseñas heredadas sin imprimirlas; por defecto sólo informa el número pendiente. No se instaló ninguna dependencia.

## Cambios de base de datos

1. `001_form_security.sql`: columna de contraseña VARCHAR(255) y tabla sesiones con token SHA-256, FK a usuarios, expiración e índice. Los tokens aleatorios sólo se envían como cookie HttpOnly/SameSite=Strict/Secure en producción.
2. `002_form_integrity.sql`: columnas generadas e índices únicos normalizados para correo/evento; CHECK para nombres no vacíos, ingresos/dependientes no negativos y estados de tarea. Incluye preflight de duplicados y advertencias de rollback/DDL no transaccional.
3. Se mantienen las PK de asociaciones, FKs, CHECK de progreso y rangos horarios que declara el esquema original. No se agregaron unicidades para RFC, CURP, matrículas o nombres de proyecto sin requisito existente.

Para una base nueva aislada: ejecutar `schema.sql` y luego `002_form_integrity.sql`. Para una base existente: primero contrastar SHOW CREATE TABLE con el esquema, identificar datos incompatibles y ejecutar 001/002 en staging, con respaldo y control de versiones de migraciones. No ejecutar `schema.sql` completo sobre producción. Las migraciones no se ejecutan automáticamente al arrancar.

## Cambios de seguridad

La sesión sustituye a localStorage como prueba de identidad; localStorage queda para presentación. La sesión se revoca en logout y al actualizar una cuenta. La administración de roles y cuentas administradoras queda protegida; los roles base no se renombran/eliminan. Los endpoints no confían en los IDs de autor, propietarios ni roles recibidos. Las consultas siguen parametrizadas. Las descargas y reportes verifican acceso. Los textos se escapan al generar HTML y los comentarios se guardan sin sanitizaciones destructivas. Se comprueba origen y no se habilita CORS comodín con credenciales. Los cuerpos normales tienen límite de 64 KB; sólo el upload existente permite 15 MB de JSON. Las respuestas de API no se cachean.

La protección de intentos es local a cada proceso. `TRUST_PROXY` permite definir CIDRs de proxies verificados para identificar correctamente al cliente, sin confiar globalmente en X-Forwarded-For. Su configuración debe corresponder a la red real.

La criptografía utiliza las APIs nativas documentadas de [Node.js](https://nodejs.org/download/release/v22.20.0/docs/api/crypto.html). Los bloqueos se aplican dentro de transacciones según las [lecturas con bloqueo de MySQL](https://dev.mysql.com/doc/refman/8.0/en/innodb-locking-reads.html).

## Tests realizados

Desde `backend/`: `npm run check`, `npm test` y `npm run test:integration`.

Las pruebas unitarias cubren tipos estrictos, Unicode, strings vacíos, límites, fechas imposibles, importes, enums, DTOs, contraseñas y archivos hasta el límite exacto de 10 MB. La integración usa un MySQL real aislado y verifica cuentas, edición, duplicados, restricciones SQL, migración de contraseñas, roles, CSRF, IDOR, proyectos, socios, descargas, avances, tareas, progreso, reportes y concurrencia de cupos/tutorías. Chrome headless recorre login, renderizado de texto malicioso, proyectos, eventos, historial, solicitud/cancelación de tutoría, logout y registro con doble envío.

| Comando | Resultado final |
|---|---|
| `npm run check` | Código 0; 71 archivos/bloques JavaScript con sintaxis válida |
| `npm test` | Código 0; 5 pruebas unitarias aprobadas. La integración se omite aquí deliberadamente y se ejecuta en el siguiente comando |
| `npm run test:integration` | Código 0; 11 escenarios aprobados más el test contenedor (12/12, ninguna omisión); MySQL y Chrome reales |
| `git diff --check -- backend frontend docs` (con cr-at-eol para Windows) | Sin errores de whitespace |

Durante la verificación se detectaron y corrigieron referencias residuales de horarios, selección de fecha, inicialización de filtros y limpieza de procesos temporales. El recorrido del coordinador comprueba también la edición de una fecha histórica, cancelación de inscripción y posterior eliminación del evento. No hay herramientas de lint, TypeScript, formatter o build configuradas; `check` verifica sintaxis del backend, scripts compartidos y scripts incrustados, sin presentarse como sustituto de esos análisis.

## Problemas pendientes y límites de la entrega

Debe contrastarse el esquema efectivo y ejecutarse las migraciones en staging antes de desplegar. El código requiere la tabla sesiones; no debe desplegarse sobre una base sin 001. Los datos antiguos incompatibles no se eliminan ni corrigen automáticamente. Para eliminar inmediatamente todas las contraseñas antiguas en texto plano, ejecutar el script de conversión con `--apply` sobre el entorno autorizado después de validar 001; mientras tanto se migran en el siguiente login correcto.

No se hizo un despliegue ni una auditoría contra producción. La verificación de contenido de documentos no es un análisis antivirus ni certifica ausencia de exploits; archivos ya almacenados que no cumplan la comprobación se rechazan al descargarlos, sin destruirlos. No se hizo un barrido automatizado de cada archivo histórico.

Si se utilizan varias réplicas, la limitación de intentos debe complementarse con un control compartido/ingress. En producción se requiere HTTPS para la cookie Secure y configurar correctamente NODE_ENV/TRUST_PROXY. No se alteró infraestructura para imponer estas condiciones.

No se inventaron reglas sobre consentimiento de socios, unicidad de RFC/CURP/número de control o nuevas transiciones de estados. Los nuevos roles personalizados no adquieren privilegios administrativos por tener un nombre de permiso; una política granular adicional necesita requisitos de negocio. Las reglas formales existentes y el acceso a recursos quedaron protegidos y comprobados en el entorno aislado.
