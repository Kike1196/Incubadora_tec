# Enlaces Institucionales ITS

Conectando ideas, generando oportunidades. Portal de Incubadora de Empresas, InnovaTec, Vinculación y Eventos del Instituto Tecnológico de Saltillo.

## Documentación vigente

Consulta la [guía de administración](docs/GUIA_ADMINISTRACION_ENLACES.md) para los flujos del portal. La guía de uso local, los módulos por actor, el modelo de datos y los documentos se describen en las secciones siguientes.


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
| Base de datos | PostgreSQL |
| ORM / Migraciones | SQLAlchemy + Alembic |
| Autenticación | JWT (python-jose) + bcrypt (passlib) |
| Almacenamiento de archivos | PostgreSQL local |
| Frontend | React + Tailwind CSS |
| Gráficas | Recharts |
| Generación de Excel | pandas / openpyxl |
| Generación de PDF | WeasyPrint / ReportLab |
| Pagos | Stripe / Mercado Pago (sandbox) — Quentli como opción institucional a futuro |
| Ejecución | Local con Docker Compose |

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

Backend corriendo en `http://127.0.0.1:8000` — docs automáticas en `http://127.0.0.1:8000/docs`.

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

- Backend: `http://127.0.0.1:8000` (docs en `/docs`)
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

> El `Dockerfile` del frontend usa Vite con recarga en caliente para desarrollo local.

## 🔐 Variables de entorno

### Backend (`.env`)

```
DATABASE_URL=
JWT_SECRET=
JWT_ALGORITHM=HS256
JWT_EXPIRATION_MINUTES=60
STRIPE_SECRET_KEY=
```

### Frontend (`.env`)

```
VITE_API_URL=http://127.0.0.1:8000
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
- [x] Módulo de documentos con revisión y almacenamiento local en PostgreSQL
- [x] Reportes exportables a CSV para Excel
- [x] Constancias PDF de eventos con asistencia verificada por coordinación (sin firmas ni sellos institucionales)
- [x] Dashboard y reportes para coordinadoras
- [x] Portada institucional con logotipos oficiales ITS y TecNM
- [x] Boletín público de noticias, avisos, convocatorias y eventos vigentes; gestión desde coordinación
- [x] Galerías de imágenes y flyers en noticias y eventos, con ampliación, descripción accesible y almacenamiento local
- [ ] Integración de pagos (sandbox)

Consulta [documentos y anexos privados](docs/documentos.md) para conocer el
almacenamiento local, aplicar migraciones y usar el flujo de revisión.

## 📄 Licencia

Proyecto académico — Residencia Profesional, Tecnológico Nacional de México campus Saltillo.

## 👤 Autor

Carlos Gabriel Vázquez Vélez — Jose Enrique Vazquez Garcia - Mariana Nahomi Reyes Esparza
