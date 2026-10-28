# Enlaces Institucionales ITS

Conectando ideas, generando oportunidades. Portal de Incubadora de Empresas, InnovaTec, Vinculación y Eventos del Instituto Tecnológico de Saltillo.

## Rediseño institucional por fases

La Fase A conserva las rutas, API, autenticación, roles y base de datos existentes. Coordinador y Emprendedor usan la barra de menú como navegación global y una bienvenida sin tarjetas ni resúmenes de módulos. Las fases B, C y D extienden InnovaTec, Incubadora y encuestas; la fase E integra difusión, eventos y vinculación. Las funciones que requieren contenido institucional aprobado conservan sus pendientes explícitos. La fase F incorpora perfiles complementarios, asesoría asignada, auditoría y SEO, con verificación local completada. Las fases B–F están desplegadas en AWS; resultados y pendientes en el [informe de publicación](docs/PUBLICACION_ENLACES_B_F.md).

- [Auditoría inicial y plan](docs/AUDITORIA_ENLACES_PASO_1.md).
- [Cambios, capturas, pruebas y guía de Fase A](docs/FASE_A_ENLACES.md).
- [Fase B: InnovaTec](docs/FASE_B_ENLACES.md), [Fase C: Incubadora](docs/FASE_C_ENLACES.md), [Fase D: encuestas](docs/FASE_D_ENLACES.md) y [Fase E: difusión y vinculación](docs/FASE_E_ENLACES.md).
- [Fase F: perfiles, auditoría, SEO y resultados de verificación](docs/FASE_F_ENLACES.md). [Guía de administración](docs/GUIA_ADMINISTRACION_ENLACES.md).
- Tokens únicos: `frontend/src/shared/design/tokens.css`; colores anteriores resueltos mediante aliases, sin cambiar selectores que otros módulos utilizan.
- Marca completa: `BrandImage.jsx`, con WebP/JPEG, alt institucional y despeje proporcional. Encabezado: `InstitutionalBrand.jsx`, recorte exacto más texto HTML; 72/56 px, símbolo 48/40 px y margen compacto aprobado. No se muestran escudos separados junto a la nueva marca.
- Fuentes autoalojadas Cormorant Garamond/Montserrat, licencias en `frontend/public/fonts`, `font-display: swap`; no paquetes nuevos.
- Menús por perfil: orden y rutas actuales conservados; Difusión bajo Gestionar noticias, Inactivos bajo Seguimiento, Indicadores bajo Reportes; Encuestas, Catálogo y Gestión InnovaTec añadidos solo a Coordinador. El destino actual interno de InnovaTecNM se conserva hasta recibir una URL externa oficial.
- Variables existentes: `VITE_API_URL`, `DATABASE_URL`, `JWT_SECRET`, `DOCUMENT_STORAGE` y configuración AWS documentada en `.env.example`/guías existentes. Para compilar como producción, usar `VITE_API_URL=/api`; no poner secretos en el frontend. La Fase A no añade variables ni migraciones y no modifica `.env`.

Pruebas y build: `npm test --prefix frontend`, `npm run build --prefix frontend`, suite Python existente con PostgreSQL aislado. Prueba reproducible de diseño y formularios en Chrome: `./scripts/verify-design-local.ps1` (Docker y Chrome requeridos; puerto local 8091). Crea su propia red/BD y cuentas sintéticas, conserva capturas en `.local/design-test-*` y elimina los recursos temporales al terminar. `-SkipBuild` reutiliza la imagen local ya construida. No usa RDS ni datos de producción. Lint/formatter/typecheck no están configurados; no se declaran aprobados.

Las instrucciones originales de instalación y módulos se conservan a continuación.


> Plataforma para digitalizar y sistematizar los procesos de la incubadora del Tecnológico de Saltillo, sustituyendo el manejo manual actual (correos, PDFs, impresión) por un sistema centralizado con roles.

## 📋 Descripción

Actualmente las coordinadoras de la incubadora gestionan todo de forma manual: reciben correos con información en PDF, imprimen documentos y dan seguimiento a estudiantes/proyectos sin un sistema centralizado. Este proyecto busca sistematizar ese flujo mediante una plataforma web con tres roles:

- **Coordinadoras (admin):** dashboard de seguimiento, generación de reportes y Excel, gestión de documentos, comunicación con estudiantes.
- **Estudiantes:** registro, subida de documentos, descarga de formatos/constancias, seguimiento de su estatus.
- **Externos:** (definir alcance específico — empresas, mentores, etc.)

## 🛠️ Stack tecnológico

| Capa | Tecnología |
|---|---|
| Backend | FastAPI (Python) |
| Base de datos | PostgreSQL (Amazon RDS) |
| ORM / Migraciones | SQLAlchemy + Alembic |
| Autenticación | JWT (python-jose) + bcrypt (passlib) |
| Almacenamiento de archivos | Amazon S3 |
| Frontend | React + Tailwind CSS |
| Gráficas | Recharts |
| Generación de Excel | pandas / openpyxl |
| Generación de PDF | WeasyPrint / ReportLab |
| Pagos | Stripe / Mercado Pago (sandbox) — Quentli como opción institucional a futuro |
| Hosting backend | Amazon ECS Express Gateway Service (Fargate, HTTPS) |
| Hosting frontend | Compilación Vite servida por el mismo servicio ECS; API bajo `/api` |

> Ver `docs/stack-tecnologico.md` para el detalle de alternativas consideradas y justificación de cada decisión.

## 📁 Estructura del proyecto

```text
.
├── backend/
│   ├── app/
│   │   ├── main.py
│   │   ├── modules/
│   │   │   ├── autenticacion/
│   │   │   ├── coordinacion/
│   │   │   ├── estudiantes/
│   │   │   ├── externos/
│   │   │   └── compartido/
│   │   ├── models/            # Entidades comunes a los actores
│   │   ├── schemas/           # Validación de datos
│   │   ├── auth/              # JWT y autorización
│   │   ├── database.py
│   │   └── config.py
│   ├── alembic/
│   └── tests/
├── frontend/
│   ├── src/
│   │   ├── App.jsx            # Composición de rutas
│   │   ├── modules/
│   │   │   ├── autenticacion/
│   │   │   ├── coordinacion/
│   │   │   ├── estudiantes/
│   │   │   ├── externos/
│   │   │   ├── innovacion/
│   │   │   └── publico/
│   │   └── shared/            # API, portal y procesos entre actores
│   └── scripts/               # Verificación de interfaces
├── docs/
│   ├── modulos-por-actor.md
│   ├── uso-local.md
│   ├── modelo-de-datos.md
│   └── datos-demo.md
└── docker-compose.yml
```

Consulta [la organización por actores](docs/modulos-por-actor.md) para conocer
las responsabilidades, las dependencias compartidas y dónde agregar funciones.

## 🚀 Instalación y ejecución local

El portal autenticado ya guarda los módulos en PostgreSQL. Consulta
[la guía de uso local](docs/uso-local.md) para iniciar los servicios, cargar
cuentas de muestra y recorrer los flujos. Las vistas previas son independientes
y los pagos locales son de prueba, sin cobros reales.

### Requisitos previos

- Python 3.11+
- Node.js 18+
- PostgreSQL 15+ (o Docker)
- Cuenta de AWS (para S3, opcional en desarrollo local)

### Backend

```bash
cd backend
python -m venv venv
source venv/bin/activate  # En Windows: venv\Scripts\activate
pip install -r requirements.txt

cp .env.example .env
# Edita .env con tus credenciales locales

alembic upgrade head        # Aplica migraciones
uvicorn app.main:app --reload
```

Backend corriendo en `http://localhost:8000` — docs automáticas en `http://localhost:8000/docs`.

### Frontend

```bash
cd frontend
npm install

cp .env.example .env
# Edita .env con la URL del backend

npm run dev
```

Frontend corriendo en `http://localhost:5173`.

## 🐳 Ejecución con Docker (recomendado)

En vez de instalar Python/Node/Postgres localmente, puedes levantar todo con Docker Compose.

### Requisitos

- Docker y Docker Compose instalados

### Pasos

```bash
# 1. Copia los archivos de ejemplo de variables de entorno
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env

# 2. Levanta todo (Postgres + backend + frontend)
docker compose up --build

# 3. En otra terminal, aplica las migraciones (primera vez o tras cambios de modelo)
docker compose exec backend alembic upgrade head
```

- Backend: `http://localhost:8000` (docs en `/docs`)
- Frontend: `http://localhost:5173`
- Postgres en Docker: `127.0.0.1:5433` desde Windows/VS Code (usuario/clave definidos en `docker-compose.yml`, SSL desactivado). Entre contenedores se usa `db:5432`.

### Comandos útiles

```bash
docker compose down                     # Apaga los servicios
docker compose down -v                  # Apaga y borra también el volumen de la BD (reset total)
docker compose logs -f backend          # Ver logs del backend en vivo
docker compose exec backend bash        # Entrar a la terminal del contenedor backend
docker compose exec db psql -U incubadora_user -d incubadora_db  # Entrar a psql directo
```

### Estructura de archivos Docker

```
.
├── docker-compose.yml
├── backend/
│   ├── Dockerfile
│   └── .dockerignore
└── frontend/
    ├── Dockerfile
    └── .dockerignore
```

> El `Dockerfile` del frontend tiene dos etapas: `dev` (usada por `docker-compose.yml`, con hot-reload) y `production` (build optimizado servido por nginx, usada al desplegar en AWS).

## 🔐 Variables de entorno

### Backend (`.env`)

```
DATABASE_URL=
JWT_SECRET=
JWT_ALGORITHM=HS256
JWT_EXPIRATION_MINUTES=60
AWS_ACCESS_KEY_ID=
AWS_SECRET_ACCESS_KEY=
AWS_S3_BUCKET=
STRIPE_SECRET_KEY=
```

### Frontend (`.env`)

```
VITE_API_URL=http://localhost:8000
```

> ⚠️ Nunca commitear el `.env` real. Está incluido en `.gitignore`.

## 👥 Roles y permisos

| Rol | Permisos |
|---|---|
| Admin (coordinadora) | Acceso total: gestión de estudiantes, proyectos, documentos, reportes, configuración |
| Estudiante | Registro propio, subida/descarga de sus documentos, ver su estatus |
| Externo | Eventos, pagos de prueba y solicitud de ingreso |

## 📊 Roadmap

- [x] Modelo de datos y migraciones
- [x] Autenticación y autorización por rol
- [x] Gestión de usuarios, proyectos y seguimiento con PostgreSQL
- [x] Módulo de documentos con revisión e integración S3 configurable (validado en AWS)
- [x] Reportes exportables a CSV para Excel
- [x] Constancias PDF de eventos con asistencia verificada por coordinación (sin firmas ni sellos institucionales)
- [x] Dashboard y reportes para coordinadoras
- [x] Portada institucional con logotipos oficiales ITS y TecNM
- [x] Boletín público de noticias, avisos, convocatorias y eventos vigentes; gestión desde coordinación
- [x] Galerías de imágenes y flyers en noticias y eventos, con ampliación, descripción accesible y almacenamiento privado en S3
- [x] Boletín visual en la portada y en todos los perfiles, con noticias en el inicio, búsqueda, filtros y lectura completa
- [ ] Integración de pagos (sandbox)
- [x] Deploy en AWS con HTTPS, RDS privada y documentos S3; actualización verificada el 6 de octubre de 2026

Consulta [documentos y anexos privados](docs/documentos.md) para configurar
S3, aplicar la migración y usar el flujo de revisión y correcciones.

## 📄 Licencia

Proyecto académico — Residencia Profesional, Tecnológico Nacional de México campus Saltillo.

## 👤 Autor

Carlos Gabriel Vázquez Vélez — Jose Enrique Vazquez Garcia - Mariana Nahomi Reyes Esparza
