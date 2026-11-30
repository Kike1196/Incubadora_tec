# Legacy Architecture Snapshot — IncubadoraEnLinea

> Historical notes for the original Node.js/MySQL implementation. The current
> application is React/Vite, FastAPI and PostgreSQL; see the root README and
> `docs/uso-local.md` for the maintained setup.

## Purpose

**IncubadoraEnLinea** is a web-based management platform designed for the **Centro de Emprendurismo y Negocios** at the **Instituto Tecnológico de Saltillo (ITS)**. The system provides digital management and tracking for incubation workflows, connecting two primary user roles:
- **Coordinador (Administrator / Coordinator)**: Manages users, roles, project submissions, task tracking, event scheduling, attendance, mentorship sessions, and analytics/reporting.
- **Emprendedor (Entrepreneur)**: Registers new accounts, submits business incubation projects with registration documents, tracks progress milestones, books mentorship appointments with coordinators, and enrolls in events and workshops.

---

## 1. Technology Stack

### Frontend
- **Architecture**: Multi-Page Application (MPA) rendered directly by the browser.
- **Languages**: HTML5, CSS3, Vanilla JavaScript (ES6+).
- **Styling**: Custom CSS stylesheets (`frontend/css/estilos.css`, `frontend/css/normalize.css`, and modular styling under `frontend/css/tutorias/`).
- **Icons & Fonts**: Font Awesome 6.5.0 (loaded via CDN) and system typography (`Segoe UI`, Tahoma, Geneva, Verdana, sans-serif).
- **State Management**: Browser `window.localStorage` (storing `id_usuario`, `id_persona`, `nombre`, `apellido`, `correo`, `rol`, `tipo`, `usuario`, `rolUsuario`).
- **Network Layer**: Native browser `fetch()` API.
- **Build Tool / Bundler**: None. No transpiler, bundler (Webpack/Vite), or frontend framework (React/Vue/Angular) is configured.

### Backend
- **Runtime**: Node.js (CommonJS module system).
- **Framework**: Express.js (`v5.1.0` declared in `backend/package.json`).
- **Middlewares**:
  - `cors` (`^2.8.5`): Cross-Origin Resource Sharing.
  - `express.json({ limit: "50mb" })`: JSON body parsing with large payload limit to support base64 file uploads.
  - `express.urlencoded({ extended: true, limit: "50mb" })`: Form-encoded body parsing.
  - `express.static`: Serves static assets and HTML pages directly from the `frontend/` directory.
- **Environment Management**: `dotenv` (`^17.2.3`).
- **Reporting / Export**: `exceljs` (`^4.4.0`) (declared in root `package.json`, used in `backend/controladores/reportesController.js`).
- **API Style**: RESTful HTTP endpoints returning JSON responses (plus binary file download endpoints).

### Database
- **Engine**: MySQL 8.x (`InnoDB` engine, `utf8mb4_unicode_ci` collation).
- **Database Driver**: `mysql2` (`^3.15.3`), using `mysql2/promise` connection pooling (`connectionLimit: 10`).
- **Hosting / Environment**: Azure Database for MySQL (`incubadoraenlineatec.mysql.database.azure.com` referenced in environment variables).
- **ORM / Query Builder**: None. Direct parameterized SQL queries executed via `mysql2/promise` (`pool.execute` / `pool.query`).

### Infrastructure & Tooling
- **Containerization**: None (no `Dockerfile` or `docker-compose.yml` present).
- **CI/CD**: None (no GitHub Actions or CI configuration present).
- **Package Management**: npm (`package.json` at root and in `backend/`).

---

## 2. Frontend Architecture

The frontend follows a traditional static Multi-Page Application (MPA) structure served directly by the Express backend at the root path (`/`).

### Directory Layout
```
frontend/
├── index.html                     # Public landing page (Misión, Visión, Valores, Directorio)
├── auth/                          # Authentication views
│   ├── login.html                 # Login form and role redirection
│   └── registroE.html             # Entrepreneur registration form
├── coordinador/                   # Views accessible to Coordinators / Administrators
│   ├── inicioC.html               # Coordinator dashboard
│   ├── gestionUsuarios.html       # User administration & catalog viewing
│   ├── roles.html                 # Role administration & permissions
│   ├── seguimientoProyectos.html  # Project tracking & task manager
│   ├── avancesProyectoC.html      # Project progress & milestone reviews
│   ├── eventos/                   # Event management subviews
│   │   ├── CRUDEventos.html
│   │   ├── crudtipodeventos.html
│   │   └── gestioninscripcioneventos.html
│   ├── reportes/                  # Reporting subviews
│   │   ├── estadisticasC.html
│   │   ├── reporteEmprendedoresC.html
│   │   ├── reporteProyectosC.html
│   │   └── reportesC.html
│   └── tutorias/                  # Mentorship management subviews
│       ├── disponibilidad.html
│       ├── historial.html
│       └── tutorias.html
├── emprendedor/                   # Views accessible to Entrepreneurs
│   ├── inicioE.html               # Entrepreneur dashboard
│   ├── crearproyecto.html         # Project creation form with file upload
│   ├── proyectos.html             # Project list & detail view
│   ├── avancesMiProyecto.html     # Milestone and comment tracking
│   ├── inscripcionaeventos.html   # Event browsing and registration
│   └── tutorias/                  # Mentorship subviews
│       ├── historial_E.html
│       └── tutorias_E.html
├── css/                           # Global and modular CSS stylesheets
├── js/                            # Shared client-side scripts (e.g., tutorias.js)
├── images/                        # Static UI images and institutional logos
└── documentos/                    # Downloadable templates (Formato_de_Registro.docx)
```

### Key Frontend Patterns & Behaviors
1. **Inline Embedded Scripts**: The vast majority of frontend business logic, event listeners, and API interactions reside in `<script>` tags located directly within each individual HTML file.
2. **Client-Side Session State**: User identification (`id_usuario`, `id_persona`, `rol`, `nombre`) is stored in `window.localStorage` upon login. Page-level scripts inspect these keys to personalize headers or enforce basic redirects.
3. **Hardcoded API URLs**: Frontend fetch calls overwhelmingly target hardcoded absolute URLs (`http://localhost:3001/api/...`), comprising 38 occurrences across HTML files.
4. **File Handling**: Uploads (e.g. project registration documents) are read as Base64 strings using the browser's `FileReader` API and transmitted in the JSON request body to the backend.

---

## 3. Backend Architecture

The backend is organized as a monolithic Express.js service following a Route-Controller pattern.

### Entry Point (`backend/server.js`)
- Initializes Express application, CORS, JSON and URL-encoded body parsers with a 50MB payload limit.
- Serves static frontend files via `express.static(path.join(__dirname, "..", "frontend"))`.
- Serves `frontend/index.html` on `GET /`.
- Provides a database connectivity diagnostic route: `GET /test-db`.
- Mounts modular routers under `/api`, `/api/seguimiento`, `/api/tutorias`, and `/api/reportes`.
- Listens on `PORT` from environment (`process.env.PORT || 3001`).

### Directory Layout
```
backend/
├── server.js                      # Main application entry point & middleware setup
├── config/
│   └── database.js                # MySQL2 promise connection pool & query helper
├── controladores/                 # Request handlers and business logic
│   ├── eventosControlador.js
│   ├── gestionInscripcionesController.js  # (Empty file)
│   ├── gestionUsuariosController.js
│   ├── inscripcioneventoControlador.js
│   ├── loginController.js
│   ├── proyectoController.js
│   ├── registrocontrolador.js
│   ├── reportesController.js
│   ├── rolControlador.js
│   ├── seguimientoController.js
│   ├── tipoeventocontrolador.js
│   └── tutoriasControlador.js
├── database/
│   └── schema.sql                 # Complete relational schema (12 tables + indexes)
├── routes/                        # Express router definitions
│   ├── eventosRoutes.js
│   ├── gestionInscripcionesRoutes.js      # (Empty file)
│   ├── gestionUsuariosRoutes.js
│   ├── inscripcioneventoRoutes.js         # (Orphaned / not mounted in server.js)
│   ├── loginRoutes.js
│   ├── proyectoRoutes.js
│   ├── registroRoutes.js
│   ├── reportesRoutes.js
│   ├── rolRoutes.js
│   ├── seguimientoRoutes.js
│   ├── tipo_eventoRoutes.js
│   └── tutoriasRoutes.js
├── proyectosAPI.js                # Orphaned client-side fetch helper file in backend
├── package.json
└── .env
```

### Data Access Layer (`backend/config/database.js`)
- Exports `pool` (an instance of `mysql2/promise.createPool`).
- Exports a helper function `query(sql, params)` which executes `pool.execute(sql, params)` and returns the resulting `rows`.
- Controllers demonstrate mixed usage: some import and invoke `query()`, while others directly invoke `pool.query()`.

---

## 4. Database Architecture

The persistence layer is modeled in `backend/database/schema.sql` targeting MySQL 8.x with 12 core tables:

### Entity Relationship Model

```
       +-----------------+
       |       rol       |
       +--------+--------+
                | 1
                |
                | N
+---------------+---------------+          +--------------------+
|            persona            |          |    especialidad    |
+---------------+---------------+          +---------+----------+
| id_persona (PK)               |                    | 1
| id_especialidad (FK) ---------+--------------------+
| id_rol (FK)                   |
| nombre, apellido, correo (UQ) |
| telefono, rfc, curp, etc.     |
+---------------+---------------+
                | 1
                |
                | 1
+---------------+---------------+
|           usuarios            |
+---------------+---------------+
| id_usuario (PK)               |
| id_persona (FK, UQ)           |
| id_rol (FK)                   |
| id_especialidad (FK)          |
| contrasena (Plain text)       |
+-------+---------------+-------+
        | 1             | 1
        |               +-----------------------+
        | N                                     | N
+-------+-------+                       +-------+-------+
|   proyecto    |                       |    eventos    |
+-------+-------+                       +-------+-------+
| id_proyecto   |                       | id_evento     |
| id_usuario    |                       | id_usuario    |
| formato_reg   | (LONGBLOB)            | id_tipos_eve  |-----+ N
| progreso (0-100)                      | cupo          |     |
+---+---+---+---+                       +-------+-------+     | 1
    |   |   |                                   |             |  +--------------------+
    |   |   +-------------------+               |             +->|    tipos_eventos   |
    |   |                       |               |                +--------------------+
    |   | N                     | N             | N
    |   |                       |               |
    |   | +-------------------+ | +-----------+ | +----------------------+
    |   +-| persona_has_proy  | | |  avances  | +-| persona_has_eventos  |
    |     +-------------------+ | +-----------+   +----------------------+
    |                           |
    |                           | N
    |                     +-----+-----+
    |                     |   tarea   |
    |                     +-----------+
    |
    | N
+---+---------------------------+
|            tutoria            |
+-------------------------------+
| id_tutoria (PK)               |
| id_usuario (FK - Emprendedor) |
| id_tutor (FK - Coordinador)   |
| id_proyecto (FK)              |
| fecha, hora_inicio, hora_fin  |
+-------------------------------+

+-------------------------------+
|      disponibilidad_tuto      |
+-------------------------------+
| id_disponibilidad (PK)        |
| id_usuario (FK - Coordinador) |
| dia, hora_inicio, hora_fin    |
+-------------------------------+
```

### Table Definitions
1. **`rol`**: Catalog of access roles (`Administrador`, `Emprendedor`, `Coordinador`).
2. **`especialidad`**: Academic/technical majors catalog.
3. **`tipos_eventos`**: Event classification catalog.
4. **`persona`**: Personal demographics (name, email, phone, CURP, RFC, socio-economic details).
5. **`usuarios`**: Authentication accounts mapped 1:1 to `persona`. Stores `contrasena`.
6. **`proyecto`**: Incubation projects. Contains `formato_registro` as `LONGBLOB` (binary file upload) and `progreso` (`TINYINT UNSIGNED`, constrained between 0 and 100).
7. **`persona_has_proyecto`**: Association table linking projects with team members / partners (`socios`).
8. **`avances`**: Project milestones and progress notes.
9. **`tarea`**: Actionable tasks assigned to a project.
10. **`eventos`**: Workshops, conferences, and incubation events with seating capacity.
11. **`persona_has_eventos`**: Association table recording event attendees.
12. **`disponibilidad_tuto`**: Time slots made available by coordinators for mentorship.
13. **`tutoria`**: Scheduled mentorship sessions linking entrepreneur, coordinator/tutor, and project.

### Database Constraints and Integrity
- **Foreign Keys**: Configured with explicit `ON DELETE CASCADE` (e.g. project tasks, user profiles) and `ON DELETE SET NULL` (e.g. optional event coordinators).
- **CHECK Constraints**:
  - `chk_progreso`: Ensures project progress remains between 0 and 100.
  - `chk_disp_horas`: Enforces `hora_fin > hora_inicio` in availability schedules.
  - `chk_tutoria_horas`: Enforces `hora_fin > hora_inicio` in scheduled tutoring sessions.

---

## 5. Authentication and Authorization System

### Current Implementation Details
- **Registration (`POST /api/registro`)**:
  - Validates email uniqueness (`SELECT id_persona FROM persona WHERE correo = ?`).
  - Creates record in `persona` and `usuarios`.
  - **Passwords are stored in plain text**: Password is saved directly to `usuarios.contrasena` without cryptographic hashing (`bcrypt`, `argon2`).
- **Login (`POST /api/login`)**:
  - Queries `usuarios` joined with `persona` and `rol` by email.
  - Compares submitted password using plain string equality (`if (password !== user.contrasena)`).
  - Returns raw user details: `{ success: true, id_usuario, nombre, apellido, correo, rol, tipo }`.
- **Session & Token Management**:
  - **No tokens are issued**: No JWT tokens, session IDs, or HTTP cookies are generated upon login.
  - While `JWT_SECRET` is defined in `.env.example` and `backend/.env`, it is **completely unused** anywhere in the application code.
- **Client-Side Authorization**:
  - Successful login leads to saving user identity and role in browser `localStorage`.
  - Navigation guards in the frontend merely check if `localStorage.getItem("usuario")` exists; if missing, they trigger an `alert()` and redirect to `login.html`.
- **Server-Side Authorization**:
  - **Nonexistent**: None of the backend API routes enforce authentication or authorization middleware.
  - Endpoints that perform administrative or data-destructive operations (such as `DELETE /api/eliminarProyecto/:id`, `DELETE /api/usuarios/:id`, `POST /api/roles`) are completely open to unauthenticated HTTP requests.
  - Multi-tenant data filtering relies on unvalidated client-supplied query parameters (e.g. `req.query.id_rol == 2 ? ... : ...` in `seguimientoController.js`).

---

## 6. Major Modules

| Module | Primary Frontend Views | Backend Routes | Controllers | Main Entities |
|---|---|---|---|---|
| **1. Autenticación y Registro** | `auth/login.html`<br>`auth/registroE.html` | `routes/loginRoutes.js`<br>`routes/registroRoutes.js` | `loginController.js`<br>`registrocontrolador.js` | `persona`, `usuarios`, `rol` |
| **2. Gestión de Usuarios y Roles** | `coordinador/gestionUsuarios.html`<br>`coordinador/roles.html` | `routes/gestionUsuariosRoutes.js`<br>`routes/rolRoutes.js` | `gestionUsuariosController.js`<br>`rolControlador.js` | `usuarios`, `persona`, `rol`, `especialidad` |
| **3. Gestión de Proyectos** | `emprendedor/crearproyecto.html`<br>`emprendedor/proyectos.html`<br>`coordinador/seguimientoProyectos.html` | `routes/proyectoRoutes.js` | `proyectoController.js` | `proyecto`, `persona_has_proyecto` |
| **4. Seguimiento y Tareas** | `coordinador/seguimientoProyectos.html` | `routes/seguimientoRoutes.js` | `seguimientoController.js` | `tarea`, `proyecto` |
| **5. Tutorías y Disponibilidad** | `coordinador/tutorias/*`<br>`emprendedor/tutorias/*` | `routes/tutoriasRoutes.js` | `tutoriasControlador.js` | `disponibilidad_tuto`, `tutoria` |
| **6. Eventos y Asistencia** | `coordinador/eventos/*`<br>`emprendedor/inscripcionaeventos.html` | `routes/tipo_eventoRoutes.js`<br>`routes/eventosRoutes.js` | `tipoeventocontrolador.js`<br>`eventosControlador.js` | `eventos`, `tipos_eventos`, `persona_has_eventos` |
| **7. Reportes y Avances** | `coordinador/reportes/*`<br>`emprendedor/avancesMiProyecto.html` | `routes/reportesRoutes.js` | `reportesController.js` | `avances`, `proyecto`, `tarea` |

---

## 7. Build and Test Commands

### Build Commands
- **Frontend**: No build or compilation step exists. Raw HTML, CSS, and JS files are served statically.
- **Backend**: No compilation or transpilation step exists.

### Execution Commands
- **Backend Application Execution**:
  - Direct execution:
    ```bash
    cd backend
    node server.js
    ```
  - Note: `backend/package.json` does **not** declare an `npm start` script.

### Test Commands
- **Current State**:
  - `npm test` inside `backend/` executes:
    ```bash
    echo "Error: no test specified" && exit 1
    ```
  - There are **no unit tests, integration tests, or end-to-end test files** anywhere in the repository.
  - Root `package.json` contains no scripts.

### Lint and Format Commands
- No linters (ESLint) or formatters (Prettier) are configured in either `package.json`.

---

## 8. Potential Architectural Risks

### Critical Security Risks
1. **Plain-Text Password Storage**:
   - `usuarios.contrasena` stores cleartext passwords.
   - Any database breach immediately exposes user credentials.
   - Passwords must be hashed using an adaptive hashing function (`bcrypt` or `argon2`).
2. **Missing Backend Authentication and Authorization (Broken Access Control)**:
   - Zero API endpoints validate sessions, tokens, or caller permissions.
   - Anyone on the network can invoke endpoints to delete projects (`DELETE /api/eliminarProyecto/:id`), delete users (`DELETE /api/usuarios/:id`), or elevate roles (`POST /api/roles`).
   - `JWT_SECRET` exists as dead configuration.
3. **Database Secrets in Version Control**:
   - Production database credentials were documented in configuration files (as detailed in `GUIA_DESPLIEGUE_Y_MEJORAS.md`).
4. **Stored Cross-Site Scripting (XSS)**:
   - Text fields (`descripcion`, `notas`, `hitos`) are stored without server-side HTML sanitization and rendered on the frontend using DOM `innerHTML`, allowing persistent XSS.

### Scalability and Performance Risks
5. **Database BLOB Storage for Files**:
   - Uploaded documents (`formato_registro`) are saved as `LONGBLOB` in MySQL.
   - Handled via Base64 in JSON (`express.json({ limit: "50mb" })`), causing large memory overhead in Node.js buffer conversions and rapid database bloat.
6. **Unbounded Queries (Lack of Pagination)**:
   - Endpoints like `obtenerProyectos`, `obtenerEventos`, `obtenerUsuarios`, and `obtenerTodasTutorias` execute unpaginated `SELECT *` queries. As rows increase, response sizes and latency will degrade significantly.

### Reliability and Maintainability Risks
7. **Hardcoded URLs in Frontend**:
   - 38 instances of `http://localhost:3001` are hardcoded across frontend HTML files.
   - Deploying behind a domain, reverse proxy, or on another port causes all client requests to fail unless modified.
8. **Dependency Hierarchy Anomaly**:
   - `exceljs` is listed in root `package.json`, whereas `express` and `mysql2` are in `backend/package.json`. Running `npm install` exclusively within `backend/` leaves `exceljs` uninstalled, causing runtime crashes in `reportesController.js`.
9. **Route Shadowing in `reportesRoutes.js`**:
   - `router.get('/proyectos', reportesController.getReporteProyectos)` and `router.get('/proyectos', reportesController.getProyectosFiltrados)` are registered on the exact same HTTP verb and route. Express matches only the first route, rendering `getProyectosFiltrados` completely unreachable.
10. **Dead and Orphaned Code**:
    - `backend/proyectosAPI.js` is an unreferenced frontend script located in the backend folder.
    - `routes/inscripcioneventoRoutes.js` duplicates `routes/eventosRoutes.js` and is never imported or mounted in `server.js`.
    - `routes/gestionInscripcionesRoutes.js` and `controladores/gestionInscripcionesController.js` are empty files.
11. **Database Client Result Destructuring Inconsistency**:
    - In `reportesController.js`, queries using the `query()` wrapper (which already returns the `rows` array) are destructured again as `const [proyectos] = await query(...)`, mistakenly assigning only the first row to the variable instead of the full result set.
