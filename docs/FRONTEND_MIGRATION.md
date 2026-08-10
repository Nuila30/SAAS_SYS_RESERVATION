# Migración del frontend antiguo a React

## Correspondencia de archivos

| Archivo anterior | Nueva ubicación |
|---|---|
| `app-login.js` | `apps/hotel-web/src/features/auth/` |
| `app-login-redirect.js` | `apps/hotel-web/src/app/routes/ProtectedRoute.tsx` |
| `login.html` | `apps/hotel-web/src/features/auth/pages/LoginPage.tsx` |
| `index.html` | `apps/hotel-web/index.html` + rutas de React |
| `app.js` | `apps/hotel-web/src/features/reservations/` |
| `style.css` y `responsive_style.css` | `apps/hotel-web/src/shared/styles/` |
| `netlify.toml` | `netlify.toml` en la raíz del monorepo |
| `package.json` | `package.json` raíz + paquetes de cada workspace |
| `BD_SAAS.sql` | `database/schema/` y `database/migrations/` |

Los archivos originales se conservaron en `legacy/` para consulta, pero no participan en el build.

## Cambios de seguridad

- React ya no considera `localStorage` como fuente de autenticación.
- La sesión se valida con `GET /api/session` y una cookie HttpOnly.
- El frontend no envía `hotel_id`; el backend lo obtiene de la sesión.
- Las habitaciones, sucursales, tarifas y marca se cargan desde Neon.
- Los permisos visuales vienen del servidor mediante `capabilities`.
- El selector público de usuarios del login fue eliminado.
- “Eliminar reserva” se convirtió en cancelación lógica para conservar historial.

## Funcionalidad migrada

- Login por usuario o correo y selección de hotel cuando corresponde.
- Vista diaria, semanal y mensual.
- Búsqueda por huésped, habitación, teléfono, tipo o confirmación.
- Crear, editar, mover y cancelar reservas según permisos.
- Tarifa sugerida a partir de planes y reglas de Neon.
- Resumen responsive de habitaciones.
- Mensaje de WhatsApp para entradas preasignadas del día.
- Reporte diario imprimible con el logotipo y pie de reporte del hotel.
- Filtro por sucursal.

## Decisiones de arquitectura

El calendario ya no contiene catálogos fijos como `ROOMS` o `TARIFAS_DATA`. Estos datos pertenecen a cada tenant y se obtienen mediante `/api/hotel-bootstrap`.

El frontend está dividido en módulos:

```text
features/auth
features/hotel
features/reservations
shared/api
shared/components
shared/lib
shared/styles
```

Las validaciones críticas de solapamiento, capacidad, hotel y permisos siguen siendo responsabilidad del backend y PostgreSQL.
