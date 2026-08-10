-- EJECUTAR COMO PROPIETARIO DE LAS TABLAS.
-- Reemplace saas_tenant_login por el rol de Neon usado en TENANT_DATABASE_URL.
-- El rol NO debe ser propietario de las tablas ni tener BYPASSRLS.

GRANT USAGE ON SCHEMA public TO saas_tenant_login;

-- Lectura necesaria para el módulo de reservas y usuarios del hotel.
GRANT SELECT ON
  hotels,
  hotel_branches,
  hotel_settings,
  hotel_media_assets,
  hotel_branding,
  hotel_report_branding,
  users,
  roles,
  hotel_users,
  hotel_user_roles,
  user_branch_access,
  room_types,
  rooms,
  rate_plans,
  rate_rules,
  rate_rule_weekdays,
  guests,
  reservations,
  reservation_rooms,
  reservation_guests,
  reservation_status_history,
  reservation_notes,
  room_blocks,
  audit_logs
TO saas_tenant_login;

-- Escritura transaccional del módulo de reservas.
GRANT INSERT, UPDATE ON
  guests,
  reservations,
  reservation_rooms,
  reservation_guests,
  reservation_status_history,
  reservation_notes,
  audit_logs
TO saas_tenant_login;

GRANT UPDATE ON rooms TO saas_tenant_login;

-- Los IDENTITY usan secuencias internamente.
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO saas_tenant_login;

-- Necesario para triggers y funciones de validación de inventario.
GRANT EXECUTE ON FUNCTION app_current_hotel_id() TO saas_tenant_login;
GRANT EXECUTE ON FUNCTION validate_reservation_room_inventory() TO saas_tenant_login;
GRANT EXECUTE ON FUNCTION validate_room_block_inventory() TO saas_tenant_login;
GRANT EXECUTE ON FUNCTION set_updated_at() TO saas_tenant_login;

-- No se otorgan permisos sobre sessions, platform_roles,
-- platform_user_roles ni tablas de otros módulos administrativos.
