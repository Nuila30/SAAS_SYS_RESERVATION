# Adaptación de funciones antiguas al SaaS multi-hotel

## Reglas aplicadas

1. `hotel_id` nunca llega desde React. Se obtiene de `sessions.current_hotel_id`.
2. Todas las consultas filtran por el hotel de la sesión.
3. Los roles ahora salen de `hotel_users`, `hotel_user_roles` y `roles`.
4. Las reservas usan `reservations`, `reservation_rooms`, `reservation_guests`, `guests` y `rate_plans`.
5. Las API exponen UUID (`public_id`), no los IDs BIGINT internos.
6. `deleteReservation` cancela de forma lógica; no elimina el historial.
7. La base de datos, mediante la restricción GiST, es la autoridad para evitar traslapes.
8. Los crons ya no cambian una reserva entre `preassigned` y `blocked`. El estado visual se deriva de las fechas y los crons solo sincronizan el estado físico de las habitaciones.
9. `getLoginUsers` devuelve HTTP 410. Publicar una lista de usuarios facilita la enumeración de cuentas.
10. Sesiones: cookie `saas_session`, token aleatorio y solo SHA-256 + pepper en Neon.

## Orden de instalación

1. Ejecutar el esquema normalizado principal.
2. Ejecutar `002_platform_access.sql`.
3. Ejecutar `003_hotel_api_ids_and_roles.sql`.
4. Ejecutar `004_users_tenant_rls.sql`.
5. Crear los planes/suscripciones iniciales.
6. Relacionar cada usuario con un hotel en `hotel_users`.
7. Asignar roles en `hotel_user_roles`.
8. Definir `DATABASE_URL`, `TENANT_DATABASE_URL`, `SESSION_TOKEN_PEPPER`, `CRON_SECRET` y `HEALTHCHECK_TOKEN` en Netlify.
9. Usar `database/roles/tenant_role_template.sql` para el rol de `TENANT_DATABASE_URL`.
10. Ejecutar `npm install`, `npm run typecheck` y `netlify dev`.

## Cambio necesario en el login React

Antes, la pantalla podía cargar todos los usuarios desde `getLoginUsers`. Ahora debe mostrar:

- Campo de usuario o correo.
- Campo de contraseña.
- Selector de hotel únicamente cuando el backend responde `requiresHotelSelection: true`.

## Compatibilidad temporal

Los endpoints de reservas todavía aceptan campos antiguos como `room_number`, `guest_name`, `rate_type`, `guests`, `original_room_number` y `original_check_in`. Para nuevas pantallas use:

- `reservationPublicId`
- `reservationRoomPublicId`
- `branchPublicId`
- `roomPublicId`
- `ratePlanPublicId`
- `guest.firstName`, `guest.lastName`, `guest.phone`, `guest.email`
- `adults` y `children`


## Dos conexiones a Neon

- `DATABASE_URL`: rol de servicio usado para login, administración global y cron. Debe poder consultar todas las organizaciones.
- `TENANT_DATABASE_URL`: rol restringido para las operaciones del hotel. Cada endpoint abre una transacción, ejecuta `set_config('app.hotel_id', ..., true)` y deja que RLS filtre las filas.

Si `TENANT_DATABASE_URL` no está definido, el sistema usa `DATABASE_URL` como respaldo. Los filtros explícitos por `hotel_id` siguen presentes, pero se pierde la segunda capa de protección RLS si ese rol es propietario de las tablas.
