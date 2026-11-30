# Auditoría y plan de evolución de Incubadora en Línea

## Alcance revisado

La auditoría es de lectura y se realizó sobre el estado actual del repositorio. Se revisaron el stack y despliegue, modelos y migraciones, autenticación y permisos, rutas React, los flujos de registro, almacenamiento de archivos y pruebas existentes. También se leyó `Registro_simplificado_incubadora.docx` como referencia funcional. No se modificó código ni se aplicaron migraciones durante esta etapa.

## Estado actual

- **Stack:** frontend React 18, React Router 6, Vite y Tailwind; backend FastAPI, Pydantic 2 y SQLAlchemy 2; PostgreSQL y Alembic; documentos almacenados localmente en PostgreSQL. El repositorio ya tiene `mysql2` y controladores Node heredados, pero la aplicación actual usa PostgreSQL. No se debe diseñar esta evolución para MySQL.
- **Identidad:** `usuarios` reúne nombre, correo, hash de contraseña, especialidad y un único rol (`admin`, `estudiante`, `externo`). No hay entidad `Persona` separada. El inicio de sesión emite JWT y las rutas React y API validan roles/perfiles.
- **Permisos de asesoría existentes:** el perfil complementario `asesor` se consulta en base de datos, puede revocarse y accede a expedientes asignados. `expedientes_incubadora.asesor_id` representa una asignación a un asesor por expediente. Este perfil no equivale a un rol docente.
- **Proyectos:** `proyectos.usuario_id` identifica al propietario; `integrantes_proyecto` guarda miembros como usuarios existentes, con clave compuesta proyecto/usuario. Proyectos, documentos e historial tienen autorización de propiedad/rol en backend. El flujo genérico crea proyectos como `Pendiente`, no como borrador.
- **InnovaTec:** `equipos_innovatec` representa la participación y puede enlazarse a un proyecto cuando se canaliza. `integrantes_innovatec` guarda asesor como integrante de tipo `asesor` con nombre/correo libres; no lo relaciona a una cuenta docente.
- **Registro institucional:** `registros_iniciales` ya guarda borradores, estado, datos, anexos e historial en backend; el servidor asigna fecha/folio, valida envíos y autoriza acceso. El frontend además conserva texto temporal en `sessionStorage`; los archivos sin guardar requieren volver a seleccionarse. Este formato es más amplio que el DOCX simplificado.
- **Registro de Incubadora:** `DiagnosticForm` crea actualmente un proyecto y su diagnóstico en una sola operación; no tiene guardado de borrador. El diagnóstico JSON y el consentimiento versionado ya están persistidos, y existe exportación PDF. La captura contiene teléfono, tipo de usuario, carrera, etapa, descripción y necesidades, pero no captura por separado giro, equipo, clientes, diferenciador, objetivo ni una constancia nominal de firma.
- **Componentes de flujo:** existe `Stepper`, formularios compartidos y validación reutilizable, pero no una arquitectura común de Wizard con pasos validados y persistencia progresiva.
- **Verificación:** frontend define `npm test`, `npm run build` y `test:browser`; backend tiene pruebas `unittest`, pruebas PostgreSQL aisladas y pruebas de migraciones. El README indica que no hay formatter, linter ni typecheck configurados.

## Hallazgos y riesgos

1. Hay dos caminos de registro de proyectos con propósitos y contratos distintos (formato institucional y registro/diagnóstico de Incubadora). El Wizard nuevo debe reutilizar entidades y conservar su vínculo de origen para evitar proyectos duplicados.
2. Añadir `docente` cambia un enum PostgreSQL y afecta registros, administración, resolutores de ruta, menús, vistas previas y validaciones de dominio. Un downgrade que elimine el valor no es seguro si existen cuentas docentes.
3. El asesor libre de InnovaTec y el perfil complementario de asesoría de Incubadora no son identidades equivalentes. La asociación nueva debe ser aditiva y no inferir cuentas docentes desde nombres/correos históricos.
4. Los datos del formato simplificado deben validarse en servidor y conservarse en el JSON del diagnóstico o en entidades existentes. Una migración no es necesaria para ampliar el JSON; sí sería necesaria para columnas estructuradas del Wizard o relaciones docentes.
5. El esquema actual tiene relaciones aptas para integrantes, propietario, equipo InnovaTec y documentos. Antes de decidir una relación docente-proyecto hay que mantener el asesor InnovaTec separado del seguimiento de Incubadora; las asignaciones históricas no se pueden reconstruir de forma segura.

## Plan priorizado

### P0 — Contrato y arquitectura de registro

1. Acordar internamente el flujo canónico entre el registro institucional aprobado, el formato simplificado de Incubadora y la creación de proyecto; preservar los endpoints actuales durante transición.
2. Añadir un componente Wizard compartido con navegación, progreso derivado de datos válidos, errores por etapa, resumen y envío protegido contra duplicados. Mantenerlo dentro del diseño institucional existente.
3. Convertir la captura del proyecto a borrador persistente en backend y recuperar por propietario; no depender de `localStorage`/`sessionStorage` para la fuente de verdad.
4. Mapear la información solicitada a campos ya existentes (`nombre`, `descripcion`, `producto_servicio`, teléfono, carrera/especialidad, integrante) y al diagnóstico JSON para atributos específicos. No convertirla automáticamente en un registro InnovaTec.
5. Actualizar PDF y vista administrativa para mostrar las respuestas nuevas sin exponer datos a cuentas ajenas.

### P1 — Actor Docente y asignaciones

1. Incorporar el rol único `docente` mediante migración PostgreSQL aditiva; habilitarlo solo para alta administrativa, sin permitir autoasignación pública.
2. Reutilizar `usuarios` como identidad y agregar únicamente el perfil institucional mínimo que se defina; no crear una tabla persona duplicada.
3. Modelar la asignación docente a proyecto/equipo de InnovaTec con FK, estado, fecha y unicidad. Mantener `integrantes_innovatec` histórico sin inferencias automáticas.
4. Añadir autorización API, resolución de ruta y pantalla neutra de módulo pendiente. No crear dashboard ni capacidades de docente sin requisitos.

### P2 — Preparación gradual de otros flujos

Reutilizar el Wizard compartido para administración de eventos, inscripción y alta de usuarios solo cuando las reglas existentes permitan desglosar esos formularios sin alterar cupos, pagos, roles o estados. No implementar esos flujos completos en esta entrega inicial.

### Orden de implementación

1. Pruebas de contratos actuales y migraciones; mantener compatibilidad.
2. Contrato de borrador de proyecto y validación de servidor.
3. Componente Wizard y flujo del registro de proyecto basado en el DOCX simplificado.
4. PDF, resumen y recuperación.
5. Migración y autorización de rol docente.
6. Perfil y asignaciones con datos nuevos; sin backfill especulativo.
7. Verificación frontend/backend, build, migraciones y regresión de autorización.
8. Actualizar modelo de datos y guía operativa con comandos reales.

## Archivos y módulos previstos

- Frontend: `frontend/src/modules/incubadora/Incubation.jsx`, estilos del módulo, nuevos componentes compartidos bajo `frontend/src/shared/portal/`, `App.jsx`, `PortalLayout.jsx`, `data.js`, formularios/rutas de coordinación y administración de usuarios.
- Backend: `backend/app/models/usuario.py`, modelos Incubadora/InnovaTec, esquemas correspondientes, rutas de Incubadora/autenticación/coordinación, validaciones de propietario y serialización.
- Migraciones: una revisión Alembic nueva y aditiva para enum docente y relaciones de asignación, con rollback que no borre cuentas ni asignaciones.
- Documentación: `docs/modelo-de-datos.md`, guía de uso local y esta auditoría/plan.
- Pruebas: suites existentes `backend/tests/test_portal.py`, `backend/tests/test_migraciones.py` y `frontend/scripts/`; ampliar con aislamiento de borradores, pasos, permisos de docente y ausencia de duplicados.

## Decisiones y dependencias institucionales

- Confirmar si los docentes asesoran equipos InnovaTec antes de su canalización, proyectos de Incubadora después de canalización o ambos. El esquema actual distingue ambos procesos.
- Definir si se requiere número de empleado/departamento y quién puede editar esos datos.
- Confirmar si la firma del formato simplificado es captura nominal o requiere firma electrónica/autógrafa. No se asumirá que un nombre escrito equivale a firma legal.
- Confirmar si el registro simplificado reemplaza el formato institucional extenso o inicia un proceso distinto; hasta entonces se conservarán ambos.

## Riesgos y mitigaciones

- **Compatibilidad API:** conservar las rutas existentes y aceptar los diagnósticos históricos; introducir rutas/campos opcionales o versionados.
- **Migraciones:** inspeccionar el enum y revisar el SQL antes de desplegar; no aplicar cambios a producción en esta tarea.
- **Privacidad:** aislar borradores por el usuario autenticado, versionar consentimiento y evitar incluir datos personales en logs o listados públicos.
- **Alcance docente:** mantener una pantalla neutra hasta que se aprueben funciones y permisos.

## Estado tras auditoría

| Área | Estado actual | Próximo estado esperado |
| --- | --- | --- |
| Stack y arquitectura | Implementados | Conservar |
| Registro institucional completo | Implementado con borrador backend | Conservar y enlazar |
| Registro simplificado Incubadora | Implementado | Wizard por pasos con borrador servidor por titular y confirmación final protegida |
| Wizard reutilizable | Parcial | Shell accesible aplicado al registro institucional completo y al registro simplificado de Incubadora |
| Borrador del registro institucional | Implementado previamente | Ahora también persiste el último paso y reanuda desde él |
| Borrador de proyecto de Incubadora | Implementado localmente | Persistencia por cuenta de emprendedor, control de versión y migración Alembic aditiva pendiente de aplicación |
| Rol docente | Implementado | Rol único protegido; coordinación lo asigna y administra |
| Perfil docente | Parcial | Reutiliza cuenta (nombre, correo y especialidad); sin datos institucionales no definidos |
| Asignación de asesor InnovaTec | Implementado | FK aditiva sobre el asesor existente, asignación manual por coordinación |
| Otros Wizards | Pendiente | Preparar reutilización sin reemplazar módulos |

## Avance de implementación posterior a la auditoría

- Se añadió `Wizard` compartido con navegación, progreso, validación por paso, bloqueo de envíos repetidos y acciones de guardado/envío configurables. Se aplicó al registro institucional completo y se agregó persistencia del paso actual mediante una migración Alembic aditiva (`a139e9c23c11`).
- El formato simplificado ahora recoge sector/categoría, integrantes, problema, necesidad, clientes/beneficiarios, diferenciador, objetivo de incubación, modelo de negocio y confirmación nominal. El servidor valida que el nombre coincida con la cuenta titular; el PDF identifica esa confirmación como no equivalente a una firma electrónica o autógrafa.
- El borrador público del registro simplificado se conserva en backend por cuenta y paso; no se añadió carga de documentos específica a ese flujo.
- Se incorporó `docente` como rol único. El registro público no permite autoasignarlo; coordinación puede crear la cuenta y vincularla a un asesor capturado. El vínculo requiere correo coincidente, rol docente, fila de asesor vigente y es único por equipo. No se asignaron cuentas a integrantes históricos automáticamente.
- Los docentes consultan información institucional InnovaTecNM, convocatorias/archivos publicados y equipos vinculados a su cuenta. Las operaciones de coordinación y la edición del participante siguen restringidas. No se añadió dashboard docente ni campos como número de empleado/departamento.
- Migración pendiente de aplicación en producción: `b25e6f7a9012_docente_asesor_innovatec.py`. Añade el valor enum y la FK/índice/restricción sin modificar filas. El downgrade elimina la relación, pero conserva el valor enum `docente` para evitar reversión destructiva cuando ya existan cuentas.
- Verificación observada: la migración `b25e6f7a9012` se aplicó en base temporal. La ejecución de Chrome pasó el recorrido de convocatoria publicada, creación de cuenta DOCENTE por administración, asignación, aislamiento de equipos, lectura y rechazo de operaciones de escritura. `npm test`, `npm run build`, `git diff --check` y `node --check` pasaron localmente.
- La suite backend tuvo una primera regresión de contrato (403 frente al 422 esperado por una aserción nueva); se preservó la respuesta 403 histórica y se actualizó la expectativa. La repetición completa pasó: 45 pruebas.
- La migración no se ha aplicado. Revisar el estado actual y respaldar la base antes de ejecutar `alembic upgrade head` según el proyecto.
- El registro simplificado público ahora usa `Wizard`, recupera y guarda el borrador por titular en `borradores_registro_incubadora`, y elimina el borrador al confirmar el proyecto. La migración `c63d2108ef44` crea esta tabla con una fila por cuenta y el paso actual. No se aplicó la migración ni se desplegó a AWS.
