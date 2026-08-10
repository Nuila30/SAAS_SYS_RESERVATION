BEGIN;

-- Los roles de plataforma están separados de los roles internos de cada hotel.
CREATE TABLE IF NOT EXISTS platform_roles (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    code VARCHAR(40) NOT NULL UNIQUE,
    name VARCHAR(80) NOT NULL,
    description VARCHAR(250),
    is_system BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS platform_user_roles (
    user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    role_id BIGINT NOT NULL REFERENCES platform_roles(id) ON DELETE RESTRICT,
    assigned_by BIGINT REFERENCES users(id) ON DELETE SET NULL,
    assigned_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (user_id, role_id)
);

CREATE INDEX IF NOT EXISTS idx_platform_user_roles_user
    ON platform_user_roles(user_id);

INSERT INTO platform_roles (code, name, description)
VALUES
    ('super_admin', 'Superadministrador', 'Control total de la plataforma.'),
    ('support_admin', 'Soporte', 'Consulta clientes y brinda soporte autorizado.'),
    ('billing_admin', 'Facturación', 'Gestiona planes, suscripciones y pagos.')
ON CONFLICT (code) DO NOTHING;

COMMIT;
