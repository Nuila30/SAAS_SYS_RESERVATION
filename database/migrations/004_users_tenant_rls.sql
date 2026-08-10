BEGIN;

-- Los usuarios son globales, pero un rol tenant solo puede ver usuarios
-- vinculados al hotel activo de la transacción.
ALTER TABLE users ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS users_tenant_select_policy ON users;
CREATE POLICY users_tenant_select_policy ON users
FOR SELECT
USING (
  EXISTS (
    SELECT 1
    FROM hotel_users hu
    WHERE hu.user_id = users.id
      AND hu.hotel_id = app_current_hotel_id()
  )
);

COMMIT;
