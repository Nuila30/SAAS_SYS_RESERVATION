BEGIN;

-- Identificadores públicos: nunca exponer IDs BIGINT internos en React/API.
ALTER TABLE hotel_branches ADD COLUMN IF NOT EXISTS public_id UUID;
UPDATE hotel_branches SET public_id = gen_random_uuid() WHERE public_id IS NULL;
ALTER TABLE hotel_branches ALTER COLUMN public_id SET DEFAULT gen_random_uuid();
ALTER TABLE hotel_branches ALTER COLUMN public_id SET NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS uq_hotel_branches_public_id ON hotel_branches(public_id);

ALTER TABLE rooms ADD COLUMN IF NOT EXISTS public_id UUID;
UPDATE rooms SET public_id = gen_random_uuid() WHERE public_id IS NULL;
ALTER TABLE rooms ALTER COLUMN public_id SET DEFAULT gen_random_uuid();
ALTER TABLE rooms ALTER COLUMN public_id SET NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS uq_rooms_public_id ON rooms(public_id);

ALTER TABLE rate_plans ADD COLUMN IF NOT EXISTS public_id UUID;
UPDATE rate_plans SET public_id = gen_random_uuid() WHERE public_id IS NULL;
ALTER TABLE rate_plans ALTER COLUMN public_id SET DEFAULT gen_random_uuid();
ALTER TABLE rate_plans ALTER COLUMN public_id SET NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS uq_rate_plans_public_id ON rate_plans(public_id);

ALTER TABLE reservation_rooms ADD COLUMN IF NOT EXISTS public_id UUID;
UPDATE reservation_rooms SET public_id = gen_random_uuid() WHERE public_id IS NULL;
ALTER TABLE reservation_rooms ALTER COLUMN public_id SET DEFAULT gen_random_uuid();
ALTER TABLE reservation_rooms ALTER COLUMN public_id SET NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS uq_reservation_rooms_public_id ON reservation_rooms(public_id);

-- Roles compatibles con el sistema actual. Los códigos son los que valida el backend.
INSERT INTO roles (code, name, description, is_system)
VALUES
  ('admin', 'Administrador del hotel', 'Administra usuarios, reservas y configuración del hotel.', TRUE),
  ('receptionist', 'Recepción', 'Consulta, crea y actualiza reservas.', TRUE),
  ('recamarera', 'Limpieza', 'Consulta ocupación y tareas de habitaciones.', TRUE),
  ('maintenance', 'Mantenimiento', 'Consulta habitaciones y gestiona mantenimiento.', TRUE)
ON CONFLICT (code) DO UPDATE
SET name = EXCLUDED.name,
    description = EXCLUDED.description,
    is_system = TRUE;

CREATE INDEX IF NOT EXISTS idx_hotel_users_user_status
  ON hotel_users(user_id, status, hotel_id);

CREATE INDEX IF NOT EXISTS idx_user_branch_access_user
  ON user_branch_access(hotel_id, user_id, branch_id);

CREATE INDEX IF NOT EXISTS idx_reservation_rooms_public_lookup
  ON reservation_rooms(hotel_id, public_id);

COMMIT;
