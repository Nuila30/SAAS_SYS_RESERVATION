# SaaS Hotelero — React, Netlify Functions y Neon

Base monorepo para dos aplicaciones:

- `apps/hotel-web`: calendario y operación de cada hotel.
- `apps/admin-web`: administración global de clientes del SaaS.
- `netlify/functions`: API compartida y aislada por hotel.
- `packages/contracts`: contratos de datos compartidos.
- `database`: esquema normalizado y migraciones de Neon.

## Requisitos

- Node.js 22.12 o superior.
- Un proyecto Neon PostgreSQL.
- Netlify CLI para desarrollo local.

## Instalación

```bash
cp .env.example .env
npm install
```

En Windows PowerShell:

```powershell
Copy-Item .env.example .env
npm install
```

## Base de datos nueva

Ejecute en este orden:

```text
1. database/schema/001_neon_saas_hotel_normalizado.sql
2. database/migrations/002_platform_access.sql
3. database/migrations/003_hotel_api_ids_and_roles.sql
4. database/migrations/004_users_tenant_rls.sql
5. database/migrations/005_hotel_web_bootstrap.sql
6. database/roles/tenant_role_template.sql
```

No ejecute el archivo de `legacy/database` como esquema nuevo.

## Desarrollo

Panel del hotel, valor predeterminado:

```bash
npm run dev
```

Panel administrativo sin Netlify Functions:

```bash
npm run dev:admin
```

Para usar `netlify dev` con el panel administrativo:

```bash
APP_TARGET=admin npm run dev
```

En PowerShell:

```powershell
$env:APP_TARGET="admin"
npm run dev
```

## Build

```bash
npm run build
```

El script lee `APP_TARGET`:

- `hotel`: compila `apps/hotel-web`.
- `admin`: compila `apps/admin-web`.

El resultado se copia a `dist`, que es el directorio publicado por Netlify.

## Nuevos endpoints del panel del hotel

```text
GET  /api/session
GET  /api/hotel-bootstrap
GET  /api/getReservations?from=YYYY-MM-DD&to=YYYY-MM-DD
POST /api/saveReservation
POST /api/updateReservation
POST /api/deleteReservation
POST /api/login
POST /api/logout
```

`deleteReservation` conserva su nombre por compatibilidad, pero realiza una cancelación lógica.

## Variables de entorno

Consulte `.env.example`. Las más importantes son:

```text
DATABASE_URL
TENANT_DATABASE_URL
SESSION_TOKEN_PEPPER
SESSION_COOKIE_NAME
SESSION_TTL_HOURS
CRON_SECRET
HEALTHCHECK_TOKEN
NODE_ENV
APP_TARGET
```

## Archivos anteriores

Los archivos JavaScript, HTML y CSS del calendario original se guardaron dentro de `legacy/frontend`. La aplicación nueva no los carga. La equivalencia completa está documentada en `docs/FRONTEND_MIGRATION.md`.
