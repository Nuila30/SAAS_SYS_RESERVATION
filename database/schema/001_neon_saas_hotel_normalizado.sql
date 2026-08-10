-- ============================================================
-- SaaS HOTELERO / SISTEMA DE RESERVAS
-- NEON POSTGRESQL - INSTALACIÓN NUEVA
-- Modelo normalizado, multi-hotel, seguro y escalable.
-- Incluye imagen de perfil/logotipo del hotel para reportes.
-- Ejecutar una sola vez en una base de datos Neon vacía.
-- Basado en las tablas originales: roles, users, reservations y sessions.
-- ============================================================

BEGIN;

CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE EXTENSION IF NOT EXISTS btree_gist;

-- ============================================================
-- UTILIDADES
-- ============================================================

CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    NEW.updated_at := NOW();
    RETURN NEW;
END;
$$;

-- ============================================================
-- 1. PLANES DEL SaaS
-- ============================================================

CREATE TABLE saas_plans (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    code VARCHAR(30) NOT NULL UNIQUE,
    name VARCHAR(80) NOT NULL,
    description TEXT,
    monthly_price NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (monthly_price >= 0),
    yearly_price NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (yearly_price >= 0),
    max_hotels INTEGER CHECK (max_hotels IS NULL OR max_hotels > 0),
    max_branches INTEGER CHECK (max_branches IS NULL OR max_branches > 0),
    max_rooms INTEGER CHECK (max_rooms IS NULL OR max_rooms > 0),
    max_users INTEGER CHECK (max_users IS NULL OR max_users > 0),
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE saas_features (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    code VARCHAR(50) NOT NULL UNIQUE,
    name VARCHAR(100) NOT NULL,
    module VARCHAR(50) NOT NULL,
    description TEXT,
    is_active BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE plan_features (
    plan_id BIGINT NOT NULL REFERENCES saas_plans(id) ON DELETE CASCADE,
    feature_id BIGINT NOT NULL REFERENCES saas_features(id) ON DELETE CASCADE,
    enabled BOOLEAN NOT NULL DEFAULT TRUE,
    limit_value INTEGER CHECK (limit_value IS NULL OR limit_value >= 0),
    configuration JSONB NOT NULL DEFAULT '{}'::JSONB,
    PRIMARY KEY (plan_id, feature_id)
);

-- ============================================================
-- 2. HOTELES, SUCURSALES Y SUSCRIPCIONES
-- ============================================================

CREATE TABLE hotels (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    public_id UUID NOT NULL UNIQUE DEFAULT gen_random_uuid(),
    legal_name VARCHAR(150) NOT NULL,
    trade_name VARCHAR(150) NOT NULL,
    tax_id VARCHAR(50),
    email VARCHAR(150),
    phone VARCHAR(30),
    country_code CHAR(2) NOT NULL DEFAULT 'SV',
    currency_code CHAR(3) NOT NULL DEFAULT 'USD',
    timezone VARCHAR(60) NOT NULL DEFAULT 'America/El_Salvador',
    status VARCHAR(20) NOT NULL DEFAULT 'active'
        CHECK (status IN ('active', 'inactive', 'suspended')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX uq_hotels_tax_id
    ON hotels (tax_id)
    WHERE tax_id IS NOT NULL;

CREATE TABLE hotel_branches (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    hotel_id BIGINT NOT NULL REFERENCES hotels(id) ON DELETE CASCADE,
    code VARCHAR(30) NOT NULL,
    name VARCHAR(120) NOT NULL,
    email VARCHAR(150),
    phone VARCHAR(30),
    address_line1 VARCHAR(180),
    address_line2 VARCHAR(180),
    city VARCHAR(100),
    state_region VARCHAR(100),
    postal_code VARCHAR(20),
    country_code CHAR(2) NOT NULL DEFAULT 'SV',
    timezone VARCHAR(60),
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (hotel_id, code),
    UNIQUE (hotel_id, id)
);

CREATE TABLE hotel_settings (
    hotel_id BIGINT PRIMARY KEY REFERENCES hotels(id) ON DELETE CASCADE,
    default_check_in TIME NOT NULL DEFAULT '14:00',
    default_check_out TIME NOT NULL DEFAULT '12:00',
    booking_horizon_days INTEGER NOT NULL DEFAULT 730 CHECK (booking_horizon_days > 0),
    tax_percentage NUMERIC(5,2) NOT NULL DEFAULT 0 CHECK (tax_percentage BETWEEN 0 AND 100),
    locale VARCHAR(20) NOT NULL DEFAULT 'es-SV',
    settings JSONB NOT NULL DEFAULT '{}'::JSONB,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE hotel_policies (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    hotel_id BIGINT NOT NULL REFERENCES hotels(id) ON DELETE CASCADE,
    branch_id BIGINT,
    policy_type VARCHAR(30) NOT NULL
        CHECK (policy_type IN ('cancellation', 'payment', 'check_in', 'check_out', 'children', 'pets', 'other')),
    name VARCHAR(120) NOT NULL,
    description TEXT NOT NULL,
    rules JSONB NOT NULL DEFAULT '{}'::JSONB,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    valid_from DATE,
    valid_to DATE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT fk_policy_branch
        FOREIGN KEY (hotel_id, branch_id)
        REFERENCES hotel_branches(hotel_id, id),
    CONSTRAINT chk_policy_dates
        CHECK (valid_to IS NULL OR valid_from IS NULL OR valid_to >= valid_from)
);

CREATE TABLE hotel_subscriptions (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    hotel_id BIGINT NOT NULL REFERENCES hotels(id) ON DELETE CASCADE,
    plan_id BIGINT NOT NULL REFERENCES saas_plans(id),
    status VARCHAR(20) NOT NULL DEFAULT 'trial'
        CHECK (status IN ('trial', 'active', 'past_due', 'cancelled', 'expired')),
    starts_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    trial_ends_at TIMESTAMPTZ,
    current_period_start TIMESTAMPTZ,
    current_period_end TIMESTAMPTZ,
    cancelled_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX uq_active_subscription_per_hotel
    ON hotel_subscriptions (hotel_id)
    WHERE status IN ('trial', 'active', 'past_due');

CREATE TABLE subscription_payments (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    subscription_id BIGINT NOT NULL REFERENCES hotel_subscriptions(id) ON DELETE CASCADE,
    amount NUMERIC(12,2) NOT NULL CHECK (amount >= 0),
    currency_code CHAR(3) NOT NULL DEFAULT 'USD',
    payment_method VARCHAR(40),
    provider_reference VARCHAR(150),
    status VARCHAR(20) NOT NULL
        CHECK (status IN ('pending', 'paid', 'failed', 'refunded')),
    paid_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================
-- 3. SEGURIDAD, USUARIOS, ROLES Y SESIONES
-- ============================================================

CREATE TABLE users (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    public_id UUID NOT NULL UNIQUE DEFAULT gen_random_uuid(),
    username VARCHAR(50) NOT NULL,
    email VARCHAR(150),
    password_hash VARCHAR(255) NOT NULL,
    full_name VARCHAR(120) NOT NULL,
    global_status VARCHAR(20) NOT NULL DEFAULT 'active'
        CHECK (global_status IN ('active', 'inactive', 'blocked')),
    last_login_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX uq_users_username_ci ON users (LOWER(username));
CREATE UNIQUE INDEX uq_users_email_ci ON users (LOWER(email)) WHERE email IS NOT NULL;

CREATE TABLE roles (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    code VARCHAR(40) NOT NULL UNIQUE,
    name VARCHAR(80) NOT NULL,
    description VARCHAR(250),
    is_system BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE TABLE permissions (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    module VARCHAR(50) NOT NULL,
    action VARCHAR(50) NOT NULL,
    code VARCHAR(110) NOT NULL UNIQUE,
    description VARCHAR(250)
);

CREATE TABLE role_permissions (
    role_id BIGINT NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
    permission_id BIGINT NOT NULL REFERENCES permissions(id) ON DELETE CASCADE,
    PRIMARY KEY (role_id, permission_id)
);

CREATE TABLE hotel_users (
    hotel_id BIGINT NOT NULL REFERENCES hotels(id) ON DELETE CASCADE,
    user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    status VARCHAR(20) NOT NULL DEFAULT 'active'
        CHECK (status IN ('active', 'inactive', 'blocked')),
    joined_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (hotel_id, user_id)
);

CREATE TABLE hotel_user_roles (
    hotel_id BIGINT NOT NULL,
    user_id BIGINT NOT NULL,
    role_id BIGINT NOT NULL REFERENCES roles(id),
    assigned_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    assigned_by BIGINT REFERENCES users(id),
    PRIMARY KEY (hotel_id, user_id, role_id),
    FOREIGN KEY (hotel_id, user_id)
        REFERENCES hotel_users(hotel_id, user_id)
        ON DELETE CASCADE
);

CREATE TABLE user_branch_access (
    hotel_id BIGINT NOT NULL,
    user_id BIGINT NOT NULL,
    branch_id BIGINT NOT NULL,
    PRIMARY KEY (hotel_id, user_id, branch_id),
    FOREIGN KEY (hotel_id, user_id)
        REFERENCES hotel_users(hotel_id, user_id)
        ON DELETE CASCADE,
    FOREIGN KEY (hotel_id, branch_id)
        REFERENCES hotel_branches(hotel_id, id)
        ON DELETE CASCADE
);

CREATE TABLE sessions (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    current_hotel_id BIGINT REFERENCES hotels(id) ON DELETE SET NULL,
    token_hash CHAR(64) NOT NULL UNIQUE,
    ip_address INET,
    user_agent TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    expires_at TIMESTAMPTZ NOT NULL,
    last_activity_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    revoked_at TIMESTAMPTZ,
    CHECK (expires_at > created_at)
);

CREATE INDEX idx_sessions_user_active
    ON sessions (user_id, expires_at)
    WHERE revoked_at IS NULL;

CREATE TABLE audit_logs (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    hotel_id BIGINT REFERENCES hotels(id) ON DELETE SET NULL,
    user_id BIGINT REFERENCES users(id) ON DELETE SET NULL,
    module VARCHAR(50) NOT NULL,
    action VARCHAR(50) NOT NULL,
    entity_type VARCHAR(80),
    entity_id VARCHAR(100),
    old_values JSONB,
    new_values JSONB,
    ip_address INET,
    user_agent TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_audit_logs_hotel_date ON audit_logs (hotel_id, created_at DESC);
CREATE INDEX idx_audit_logs_entity ON audit_logs (entity_type, entity_id);


-- ============================================================
-- 4. IDENTIDAD VISUAL DEL HOTEL E IMAGEN PARA REPORTES
-- La imagen física se almacena en S3, Cloudinary, Supabase
-- Storage u otro servicio. PostgreSQL conserva la referencia.
-- ============================================================

CREATE TABLE hotel_media_assets (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    public_id UUID NOT NULL UNIQUE DEFAULT gen_random_uuid(),
    hotel_id BIGINT NOT NULL REFERENCES hotels(id) ON DELETE CASCADE,
    uploaded_by_user_id BIGINT REFERENCES users(id) ON DELETE SET NULL,
    original_file_name VARCHAR(255) NOT NULL,
    storage_provider VARCHAR(30) NOT NULL
        CHECK (storage_provider IN (
            's3', 'cloudinary', 'supabase', 'azure',
            'gcs', 'local', 'other'
        )),
    bucket_name VARCHAR(120),
    object_key VARCHAR(500) NOT NULL,
    public_url TEXT,
    mime_type VARCHAR(50) NOT NULL
        CHECK (mime_type IN (
            'image/jpeg', 'image/png', 'image/webp', 'image/svg+xml'
        )),
    file_size_bytes BIGINT NOT NULL
        CHECK (file_size_bytes > 0 AND file_size_bytes <= 10485760),
    width_px INTEGER CHECK (width_px IS NULL OR width_px > 0),
    height_px INTEGER CHECK (height_px IS NULL OR height_px > 0),
    checksum_sha256 CHAR(64)
        CHECK (checksum_sha256 IS NULL OR checksum_sha256 ~ '^[0-9A-Fa-f]{64}$'),
    alt_text VARCHAR(180),
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (hotel_id, object_key),
    UNIQUE (hotel_id, id)
);

CREATE TABLE hotel_branding (
    hotel_id BIGINT PRIMARY KEY REFERENCES hotels(id) ON DELETE CASCADE,
    profile_image_asset_id BIGINT,
    report_display_name VARCHAR(150),
    report_footer_text VARCHAR(250),
    primary_color CHAR(7),
    secondary_color CHAR(7),
    updated_by_user_id BIGINT REFERENCES users(id) ON DELETE SET NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT fk_hotel_branding_profile_image
        FOREIGN KEY (hotel_id, profile_image_asset_id)
        REFERENCES hotel_media_assets(hotel_id, id)
        ON DELETE RESTRICT,
    CONSTRAINT chk_hotel_branding_primary_color
        CHECK (primary_color IS NULL OR primary_color ~ '^#[0-9A-Fa-f]{6}$'),
    CONSTRAINT chk_hotel_branding_secondary_color
        CHECK (secondary_color IS NULL OR secondary_color ~ '^#[0-9A-Fa-f]{6}$')
);

CREATE INDEX idx_hotel_media_assets_active
    ON hotel_media_assets (hotel_id, created_at DESC)
    WHERE is_active = TRUE;

-- Vista que debe consultar el generador de reportes.
CREATE VIEW hotel_report_branding AS
SELECT
    h.id AS hotel_id,
    h.public_id AS hotel_public_id,
    COALESCE(hb.report_display_name, h.trade_name) AS report_hotel_name,
    hb.report_footer_text,
    hb.primary_color,
    hb.secondary_color,
    a.public_id AS image_public_id,
    a.storage_provider,
    a.bucket_name,
    a.object_key,
    a.public_url AS report_image_url,
    a.mime_type AS report_image_mime_type,
    a.alt_text AS report_image_alt_text,
    a.width_px AS report_image_width_px,
    a.height_px AS report_image_height_px
FROM hotels h
LEFT JOIN hotel_branding hb
    ON hb.hotel_id = h.id
LEFT JOIN hotel_media_assets a
    ON a.hotel_id = hb.hotel_id
   AND a.id = hb.profile_image_asset_id
   AND a.is_active = TRUE
WHERE h.id = NULLIF(current_setting('app.hotel_id', TRUE), '')::BIGINT;

-- ============================================================
-- 5. HABITACIONES, TIPOS Y AMENIDADES
-- ============================================================

CREATE TABLE room_types (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    public_id UUID NOT NULL UNIQUE DEFAULT gen_random_uuid(),
    hotel_id BIGINT NOT NULL REFERENCES hotels(id) ON DELETE CASCADE,
    code VARCHAR(30) NOT NULL,
    name VARCHAR(100) NOT NULL,
    description TEXT,
    max_adults SMALLINT NOT NULL DEFAULT 1 CHECK (max_adults >= 0),
    max_children SMALLINT NOT NULL DEFAULT 0 CHECK (max_children >= 0),
    max_occupancy SMALLINT NOT NULL CHECK (max_occupancy > 0),
    base_price NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (base_price >= 0),
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (hotel_id, code),
    UNIQUE (hotel_id, id),
    CHECK (max_occupancy >= max_adults),
    CHECK (max_occupancy >= max_children)
);

CREATE TABLE amenities (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    hotel_id BIGINT NOT NULL REFERENCES hotels(id) ON DELETE CASCADE,
    code VARCHAR(40) NOT NULL,
    name VARCHAR(100) NOT NULL,
    description TEXT,
    UNIQUE (hotel_id, code),
    UNIQUE (hotel_id, id)
);

CREATE TABLE room_type_amenities (
    hotel_id BIGINT NOT NULL,
    room_type_id BIGINT NOT NULL,
    amenity_id BIGINT NOT NULL,
    quantity SMALLINT NOT NULL DEFAULT 1 CHECK (quantity > 0),
    PRIMARY KEY (room_type_id, amenity_id),
    FOREIGN KEY (hotel_id, room_type_id)
        REFERENCES room_types(hotel_id, id)
        ON DELETE CASCADE,
    FOREIGN KEY (hotel_id, amenity_id)
        REFERENCES amenities(hotel_id, id)
        ON DELETE CASCADE
);

CREATE TABLE rooms (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    hotel_id BIGINT NOT NULL,
    branch_id BIGINT NOT NULL,
    room_type_id BIGINT NOT NULL,
    room_number VARCHAR(20) NOT NULL,
    floor VARCHAR(20),
    status VARCHAR(20) NOT NULL DEFAULT 'vacant'
        CHECK (status IN ('vacant', 'occupied', 'cleaning', 'maintenance', 'out_of_service')),
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (branch_id, room_number),
    UNIQUE (hotel_id, id),
    FOREIGN KEY (hotel_id, branch_id)
        REFERENCES hotel_branches(hotel_id, id),
    FOREIGN KEY (hotel_id, room_type_id)
        REFERENCES room_types(hotel_id, id)
);

CREATE TABLE room_amenities (
    hotel_id BIGINT NOT NULL,
    room_id BIGINT NOT NULL,
    amenity_id BIGINT NOT NULL,
    quantity SMALLINT NOT NULL DEFAULT 1 CHECK (quantity > 0),
    PRIMARY KEY (room_id, amenity_id),
    FOREIGN KEY (hotel_id, room_id)
        REFERENCES rooms(hotel_id, id)
        ON DELETE CASCADE,
    FOREIGN KEY (hotel_id, amenity_id)
        REFERENCES amenities(hotel_id, id)
        ON DELETE CASCADE
);

CREATE INDEX idx_rooms_hotel_branch_status
    ON rooms (hotel_id, branch_id, status)
    WHERE is_active = TRUE;

-- ============================================================
-- 6. TARIFAS, TEMPORADAS Y REGLAS
-- ============================================================

CREATE TABLE rate_plans (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    hotel_id BIGINT NOT NULL REFERENCES hotels(id) ON DELETE CASCADE,
    code VARCHAR(40) NOT NULL,
    name VARCHAR(100) NOT NULL,
    description TEXT,
    currency_code CHAR(3) NOT NULL DEFAULT 'USD',
    refundable BOOLEAN NOT NULL DEFAULT TRUE,
    includes_breakfast BOOLEAN NOT NULL DEFAULT FALSE,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (hotel_id, code),
    UNIQUE (hotel_id, id)
);

CREATE TABLE rate_seasons (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    hotel_id BIGINT NOT NULL REFERENCES hotels(id) ON DELETE CASCADE,
    branch_id BIGINT,
    name VARCHAR(100) NOT NULL,
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    priority SMALLINT NOT NULL DEFAULT 0,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    FOREIGN KEY (hotel_id, branch_id)
        REFERENCES hotel_branches(hotel_id, id),
    CHECK (end_date >= start_date),
    UNIQUE (hotel_id, name, start_date, end_date),
    UNIQUE (hotel_id, id)
);

CREATE TABLE rate_rules (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    hotel_id BIGINT NOT NULL,
    rate_plan_id BIGINT NOT NULL,
    room_type_id BIGINT NOT NULL,
    season_id BIGINT,
    price_per_night NUMERIC(12,2) NOT NULL CHECK (price_per_night >= 0),
    min_nights SMALLINT NOT NULL DEFAULT 1 CHECK (min_nights > 0),
    max_nights SMALLINT CHECK (max_nights IS NULL OR max_nights >= min_nights),
    min_guests SMALLINT NOT NULL DEFAULT 1 CHECK (min_guests >= 0),
    max_guests SMALLINT CHECK (max_guests IS NULL OR max_guests >= min_guests),
    valid_from DATE,
    valid_to DATE,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    FOREIGN KEY (hotel_id, rate_plan_id)
        REFERENCES rate_plans(hotel_id, id),
    FOREIGN KEY (hotel_id, room_type_id)
        REFERENCES room_types(hotel_id, id),
    FOREIGN KEY (hotel_id, season_id)
        REFERENCES rate_seasons(hotel_id, id),
    CHECK (valid_to IS NULL OR valid_from IS NULL OR valid_to >= valid_from)
);

CREATE TABLE rate_rule_weekdays (
    rate_rule_id BIGINT NOT NULL REFERENCES rate_rules(id) ON DELETE CASCADE,
    weekday SMALLINT NOT NULL CHECK (weekday BETWEEN 0 AND 6),
    PRIMARY KEY (rate_rule_id, weekday)
);

CREATE INDEX idx_rate_rules_lookup
    ON rate_rules (hotel_id, room_type_id, rate_plan_id, valid_from, valid_to)
    WHERE is_active = TRUE;

-- ============================================================
-- 7. HUÉSPEDES
-- ============================================================

CREATE TABLE guests (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    hotel_id BIGINT NOT NULL REFERENCES hotels(id) ON DELETE CASCADE,
    public_id UUID NOT NULL UNIQUE DEFAULT gen_random_uuid(),
    first_name VARCHAR(80) NOT NULL,
    last_name VARCHAR(80),
    email VARCHAR(150),
    phone VARCHAR(30),
    country_code CHAR(2),
    document_type VARCHAR(30),
    document_number VARCHAR(80),
    birth_date DATE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (hotel_id, id)
);

CREATE UNIQUE INDEX uq_guests_document
    ON guests (hotel_id, document_type, document_number)
    WHERE document_number IS NOT NULL;

CREATE INDEX idx_guests_name ON guests (hotel_id, last_name, first_name);
CREATE INDEX idx_guests_phone ON guests (hotel_id, phone) WHERE phone IS NOT NULL;

CREATE TABLE guest_preferences (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    hotel_id BIGINT NOT NULL,
    guest_id BIGINT NOT NULL,
    preference_key VARCHAR(60) NOT NULL,
    preference_value TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    FOREIGN KEY (hotel_id, guest_id)
        REFERENCES guests(hotel_id, id)
        ON DELETE CASCADE,
    UNIQUE (guest_id, preference_key)
);

CREATE TABLE guest_notes (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    hotel_id BIGINT NOT NULL,
    guest_id BIGINT NOT NULL,
    note TEXT NOT NULL,
    created_by BIGINT REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    FOREIGN KEY (hotel_id, guest_id)
        REFERENCES guests(hotel_id, id)
        ON DELETE CASCADE
);

-- ============================================================
-- 8. CANALES DE RESERVA
-- ============================================================

CREATE TABLE booking_channels (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    code VARCHAR(40) NOT NULL UNIQUE,
    name VARCHAR(100) NOT NULL,
    channel_type VARCHAR(30) NOT NULL
        CHECK (channel_type IN ('direct', 'ota', 'agency', 'corporate', 'other')),
    is_active BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE channel_connections (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    hotel_id BIGINT NOT NULL REFERENCES hotels(id) ON DELETE CASCADE,
    branch_id BIGINT,
    channel_id BIGINT NOT NULL REFERENCES booking_channels(id),
    external_property_id VARCHAR(150),
    credentials_encrypted BYTEA,
    last_sync_at TIMESTAMPTZ,
    status VARCHAR(20) NOT NULL DEFAULT 'active'
        CHECK (status IN ('active', 'inactive', 'error')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    FOREIGN KEY (hotel_id, branch_id)
        REFERENCES hotel_branches(hotel_id, id)
);

CREATE TABLE channel_sync_logs (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    hotel_id BIGINT NOT NULL REFERENCES hotels(id) ON DELETE CASCADE,
    channel_connection_id BIGINT NOT NULL REFERENCES channel_connections(id) ON DELETE CASCADE,
    direction VARCHAR(10) NOT NULL CHECK (direction IN ('inbound', 'outbound')),
    operation VARCHAR(40) NOT NULL,
    status VARCHAR(20) NOT NULL CHECK (status IN ('success', 'warning', 'error')),
    message TEXT,
    payload JSONB,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================
-- 9. RESERVAS
-- ============================================================

CREATE TABLE reservations (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    public_id UUID NOT NULL UNIQUE DEFAULT gen_random_uuid(),
    hotel_id BIGINT NOT NULL,
    branch_id BIGINT NOT NULL,
    channel_id BIGINT REFERENCES booking_channels(id),
    external_reference VARCHAR(150),
    confirmation_code VARCHAR(40) NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'preassigned'
        CHECK (status IN ('draft', 'preassigned', 'confirmed', 'checked_in', 'checked_out', 'cancelled', 'no_show')),
    currency_code CHAR(3) NOT NULL DEFAULT 'USD',
    notes TEXT,
    booked_by_user_id BIGINT REFERENCES users(id) ON DELETE SET NULL,
    cancelled_at TIMESTAMPTZ,
    cancellation_reason TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (hotel_id, confirmation_code),
    UNIQUE (hotel_id, id),
    FOREIGN KEY (hotel_id, branch_id)
        REFERENCES hotel_branches(hotel_id, id)
);

CREATE TABLE reservation_rooms (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    hotel_id BIGINT NOT NULL,
    reservation_id BIGINT NOT NULL,
    room_id BIGINT NOT NULL,
    rate_plan_id BIGINT,
    check_in DATE NOT NULL,
    check_out DATE NOT NULL,
    adults SMALLINT NOT NULL DEFAULT 1 CHECK (adults >= 0),
    children SMALLINT NOT NULL DEFAULT 0 CHECK (children >= 0),
    quoted_nightly_rate NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (quoted_nightly_rate >= 0),
    subtotal NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (subtotal >= 0),
    taxes NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (taxes >= 0),
    discount NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (discount >= 0),
    total_amount NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (total_amount >= 0),
    status VARCHAR(20) NOT NULL DEFAULT 'preassigned'
        CHECK (status IN ('preassigned', 'confirmed', 'occupied', 'completed', 'cancelled', 'no_show')),
    stay DATERANGE GENERATED ALWAYS AS (daterange(check_in, check_out, '[)')) STORED,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (hotel_id, id),
    FOREIGN KEY (hotel_id, reservation_id)
        REFERENCES reservations(hotel_id, id)
        ON DELETE CASCADE,
    FOREIGN KEY (hotel_id, room_id)
        REFERENCES rooms(hotel_id, id),
    FOREIGN KEY (hotel_id, rate_plan_id)
        REFERENCES rate_plans(hotel_id, id),
    CHECK (check_out > check_in),
    CHECK ((adults + children) >= 1),
    CHECK (total_amount = GREATEST(subtotal + taxes - discount, 0))
);

-- Impide reservas solapadas para una misma habitación.
ALTER TABLE reservation_rooms
ADD CONSTRAINT ex_reservation_room_no_overlap
EXCLUDE USING GIST (
    room_id WITH =,
    stay WITH &&
)
WHERE (status IN ('preassigned', 'confirmed', 'occupied'));

CREATE TABLE reservation_room_nights (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    hotel_id BIGINT NOT NULL,
    reservation_room_id BIGINT NOT NULL,
    stay_date DATE NOT NULL,
    base_rate NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (base_rate >= 0),
    taxes NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (taxes >= 0),
    discount NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (discount >= 0),
    total NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (total >= 0),
    FOREIGN KEY (hotel_id, reservation_room_id)
        REFERENCES reservation_rooms(hotel_id, id)
        ON DELETE CASCADE,
    UNIQUE (reservation_room_id, stay_date),
    CHECK (total = GREATEST(base_rate + taxes - discount, 0))
);

CREATE TABLE reservation_guests (
    hotel_id BIGINT NOT NULL,
    reservation_id BIGINT NOT NULL,
    guest_id BIGINT NOT NULL,
    is_primary BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (reservation_id, guest_id),
    FOREIGN KEY (hotel_id, reservation_id)
        REFERENCES reservations(hotel_id, id)
        ON DELETE CASCADE,
    FOREIGN KEY (hotel_id, guest_id)
        REFERENCES guests(hotel_id, id)
);

CREATE UNIQUE INDEX uq_reservation_primary_guest
    ON reservation_guests (reservation_id)
    WHERE is_primary = TRUE;

CREATE TABLE reservation_status_history (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    hotel_id BIGINT NOT NULL,
    reservation_id BIGINT NOT NULL,
    old_status VARCHAR(20),
    new_status VARCHAR(20) NOT NULL,
    changed_by BIGINT REFERENCES users(id) ON DELETE SET NULL,
    reason TEXT,
    changed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    FOREIGN KEY (hotel_id, reservation_id)
        REFERENCES reservations(hotel_id, id)
        ON DELETE CASCADE
);

CREATE TABLE reservation_notes (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    hotel_id BIGINT NOT NULL,
    reservation_id BIGINT NOT NULL,
    note TEXT NOT NULL,
    created_by BIGINT REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    FOREIGN KEY (hotel_id, reservation_id)
        REFERENCES reservations(hotel_id, id)
        ON DELETE CASCADE
);

CREATE INDEX idx_reservations_hotel_branch_status
    ON reservations (hotel_id, branch_id, status, created_at DESC);

CREATE UNIQUE INDEX uq_reservations_external_reference
    ON reservations (hotel_id, channel_id, external_reference)
    WHERE external_reference IS NOT NULL;

CREATE INDEX idx_reservation_rooms_calendar
    ON reservation_rooms (hotel_id, room_id, check_in, check_out)
    WHERE status IN ('preassigned', 'confirmed', 'occupied');

CREATE INDEX idx_reservation_guests_guest
    ON reservation_guests (hotel_id, guest_id);

-- ============================================================
-- 10. PAGOS, REEMBOLSOS Y FACTURACIÓN
-- ============================================================

CREATE TABLE payment_methods (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    hotel_id BIGINT REFERENCES hotels(id) ON DELETE CASCADE,
    code VARCHAR(40) NOT NULL,
    name VARCHAR(100) NOT NULL,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    UNIQUE (hotel_id, code)
);

CREATE TABLE payments (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    public_id UUID NOT NULL UNIQUE DEFAULT gen_random_uuid(),
    hotel_id BIGINT NOT NULL,
    reservation_id BIGINT NOT NULL,
    payment_method_id BIGINT REFERENCES payment_methods(id),
    amount NUMERIC(12,2) NOT NULL CHECK (amount > 0),
    currency_code CHAR(3) NOT NULL DEFAULT 'USD',
    status VARCHAR(20) NOT NULL DEFAULT 'pending'
        CHECK (status IN ('pending', 'authorized', 'paid', 'failed', 'cancelled', 'partially_refunded', 'refunded')),
    provider_reference VARCHAR(150),
    paid_at TIMESTAMPTZ,
    created_by BIGINT REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (hotel_id, id),
    FOREIGN KEY (hotel_id, reservation_id)
        REFERENCES reservations(hotel_id, id)
);

CREATE TABLE refunds (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    hotel_id BIGINT NOT NULL,
    payment_id BIGINT NOT NULL,
    amount NUMERIC(12,2) NOT NULL CHECK (amount > 0),
    reason TEXT,
    status VARCHAR(20) NOT NULL DEFAULT 'pending'
        CHECK (status IN ('pending', 'processed', 'failed')),
    processed_by BIGINT REFERENCES users(id) ON DELETE SET NULL,
    processed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    FOREIGN KEY (hotel_id, payment_id)
        REFERENCES payments(hotel_id, id)
);

CREATE TABLE invoices (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    hotel_id BIGINT NOT NULL,
    reservation_id BIGINT NOT NULL,
    invoice_number VARCHAR(50) NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'draft'
        CHECK (status IN ('draft', 'issued', 'paid', 'void')),
    subtotal NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (subtotal >= 0),
    tax_amount NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (tax_amount >= 0),
    total_amount NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (total_amount >= 0),
    issued_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (hotel_id, invoice_number),
    UNIQUE (hotel_id, id),
    FOREIGN KEY (hotel_id, reservation_id)
        REFERENCES reservations(hotel_id, id)
);

CREATE TABLE invoice_items (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    hotel_id BIGINT NOT NULL,
    invoice_id BIGINT NOT NULL,
    description VARCHAR(250) NOT NULL,
    quantity NUMERIC(10,2) NOT NULL DEFAULT 1 CHECK (quantity > 0),
    unit_price NUMERIC(12,2) NOT NULL CHECK (unit_price >= 0),
    tax_amount NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (tax_amount >= 0),
    total_amount NUMERIC(12,2) NOT NULL CHECK (total_amount >= 0),
    FOREIGN KEY (hotel_id, invoice_id)
        REFERENCES invoices(hotel_id, id)
        ON DELETE CASCADE
);

CREATE INDEX idx_payments_reservation ON payments (hotel_id, reservation_id, status);
CREATE INDEX idx_invoices_reservation ON invoices (hotel_id, reservation_id);

-- ============================================================
-- 11. LIMPIEZA, BLOQUEOS Y MANTENIMIENTO
-- ============================================================

CREATE TABLE room_blocks (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    hotel_id BIGINT NOT NULL,
    room_id BIGINT NOT NULL,
    block_type VARCHAR(30) NOT NULL
        CHECK (block_type IN ('maintenance', 'cleaning', 'manual', 'owner_use', 'other')),
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    reason TEXT,
    status VARCHAR(20) NOT NULL DEFAULT 'active'
        CHECK (status IN ('active', 'completed', 'cancelled')),
    stay DATERANGE GENERATED ALWAYS AS (daterange(start_date, end_date, '[)')) STORED,
    created_by BIGINT REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    FOREIGN KEY (hotel_id, room_id)
        REFERENCES rooms(hotel_id, id),
    CHECK (end_date > start_date)
);

-- Impide dos bloqueos activos solapados para una misma habitación.
ALTER TABLE room_blocks
ADD CONSTRAINT ex_room_blocks_no_overlap
EXCLUDE USING GIST (
    room_id WITH =,
    stay WITH &&
)
WHERE (status = 'active');

-- Valida capacidad y cruces entre reservas y bloqueos operativos.
CREATE OR REPLACE FUNCTION validate_reservation_room_inventory()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
    allowed_occupancy SMALLINT;
    selected_room_branch_id BIGINT;
    reservation_branch_id BIGINT;
BEGIN
    PERFORM pg_advisory_xact_lock(NEW.room_id);

    SELECT
        rt.max_occupancy,
        r.branch_id,
        res.branch_id
      INTO
        allowed_occupancy,
        selected_room_branch_id,
        reservation_branch_id
      FROM rooms r
      JOIN room_types rt
        ON rt.id = r.room_type_id
       AND rt.hotel_id = r.hotel_id
      JOIN reservations res
        ON res.id = NEW.reservation_id
       AND res.hotel_id = NEW.hotel_id
     WHERE r.id = NEW.room_id
       AND r.hotel_id = NEW.hotel_id;

    IF allowed_occupancy IS NULL THEN
        RAISE EXCEPTION 'Habitación o reserva inválida para el hotel indicado';
    END IF;

    IF selected_room_branch_id <> reservation_branch_id THEN
        RAISE EXCEPTION 'La habitación y la reserva pertenecen a sucursales diferentes';
    END IF;

    IF (NEW.adults + NEW.children) > allowed_occupancy THEN
        RAISE EXCEPTION 'La ocupación solicitada (%) supera la capacidad de la habitación (%)',
            (NEW.adults + NEW.children), allowed_occupancy;
    END IF;

    IF NEW.status IN ('preassigned', 'confirmed', 'occupied')
       AND EXISTS (
            SELECT 1
              FROM room_blocks rb
             WHERE rb.room_id = NEW.room_id
               AND rb.status = 'active'
               AND daterange(rb.start_date, rb.end_date, '[)')
                   && daterange(NEW.check_in, NEW.check_out, '[)')
       ) THEN
        RAISE EXCEPTION 'La habitación está bloqueada en el rango solicitado';
    END IF;

    RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION validate_room_block_inventory()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    PERFORM pg_advisory_xact_lock(NEW.room_id);

    IF NEW.status = 'active'
       AND EXISTS (
            SELECT 1
              FROM reservation_rooms rr
             WHERE rr.room_id = NEW.room_id
               AND rr.status IN ('preassigned', 'confirmed', 'occupied')
               AND daterange(rr.check_in, rr.check_out, '[)')
                   && daterange(NEW.start_date, NEW.end_date, '[)')
       ) THEN
        RAISE EXCEPTION 'No se puede bloquear una habitación con una reserva activa en ese rango';
    END IF;

    RETURN NEW;
END;
$$;

CREATE TRIGGER trg_validate_reservation_room_inventory
BEFORE INSERT OR UPDATE OF hotel_id, room_id, check_in, check_out, adults, children, status
ON reservation_rooms
FOR EACH ROW EXECUTE FUNCTION validate_reservation_room_inventory();

CREATE TRIGGER trg_validate_room_block_inventory
BEFORE INSERT OR UPDATE OF room_id, start_date, end_date, status
ON room_blocks
FOR EACH ROW EXECUTE FUNCTION validate_room_block_inventory();

CREATE TABLE housekeeping_tasks (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    hotel_id BIGINT NOT NULL,
    room_id BIGINT NOT NULL,
    reservation_id BIGINT,
    assigned_to BIGINT REFERENCES users(id) ON DELETE SET NULL,
    task_date DATE NOT NULL,
    task_type VARCHAR(30) NOT NULL
        CHECK (task_type IN ('cleaning', 'inspection', 'linen_change', 'deep_cleaning', 'other')),
    priority VARCHAR(15) NOT NULL DEFAULT 'normal'
        CHECK (priority IN ('low', 'normal', 'high', 'urgent')),
    status VARCHAR(20) NOT NULL DEFAULT 'pending'
        CHECK (status IN ('pending', 'in_progress', 'completed', 'cancelled')),
    notes TEXT,
    completed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    FOREIGN KEY (hotel_id, room_id)
        REFERENCES rooms(hotel_id, id),
    FOREIGN KEY (hotel_id, reservation_id)
        REFERENCES reservations(hotel_id, id)
);

CREATE TABLE maintenance_tickets (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    hotel_id BIGINT NOT NULL,
    room_id BIGINT NOT NULL,
    reported_by BIGINT REFERENCES users(id) ON DELETE SET NULL,
    assigned_to BIGINT REFERENCES users(id) ON DELETE SET NULL,
    category VARCHAR(40),
    title VARCHAR(150) NOT NULL,
    description TEXT,
    priority VARCHAR(15) NOT NULL DEFAULT 'normal'
        CHECK (priority IN ('low', 'normal', 'high', 'urgent')),
    status VARCHAR(20) NOT NULL DEFAULT 'open'
        CHECK (status IN ('open', 'assigned', 'in_progress', 'resolved', 'cancelled')),
    resolved_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    FOREIGN KEY (hotel_id, room_id)
        REFERENCES rooms(hotel_id, id)
);

CREATE INDEX idx_housekeeping_daily
    ON housekeeping_tasks (hotel_id, task_date, status, assigned_to);

CREATE INDEX idx_maintenance_open
    ON maintenance_tickets (hotel_id, status, priority, created_at DESC);

-- ============================================================
-- 12. NOTIFICACIONES
-- ============================================================

CREATE TABLE notification_templates (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    hotel_id BIGINT REFERENCES hotels(id) ON DELETE CASCADE,
    code VARCHAR(50) NOT NULL,
    channel VARCHAR(20) NOT NULL
        CHECK (channel IN ('email', 'sms', 'whatsapp', 'push', 'internal')),
    subject VARCHAR(180),
    body TEXT NOT NULL,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (hotel_id, code, channel)
);

CREATE TABLE notifications (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    hotel_id BIGINT NOT NULL REFERENCES hotels(id) ON DELETE CASCADE,
    user_id BIGINT REFERENCES users(id) ON DELETE CASCADE,
    reservation_id BIGINT,
    template_id BIGINT REFERENCES notification_templates(id) ON DELETE SET NULL,
    channel VARCHAR(20) NOT NULL
        CHECK (channel IN ('email', 'sms', 'whatsapp', 'push', 'internal')),
    recipient VARCHAR(180) NOT NULL,
    subject VARCHAR(180),
    message TEXT NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'pending'
        CHECK (status IN ('pending', 'queued', 'sent', 'delivered', 'failed', 'read')),
    scheduled_at TIMESTAMPTZ,
    sent_at TIMESTAMPTZ,
    read_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    FOREIGN KEY (hotel_id, reservation_id)
        REFERENCES reservations(hotel_id, id)
);

CREATE TABLE notification_logs (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    notification_id BIGINT NOT NULL REFERENCES notifications(id) ON DELETE CASCADE,
    status VARCHAR(20) NOT NULL,
    provider_response JSONB,
    error_message TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_notifications_pending
    ON notifications (hotel_id, scheduled_at)
    WHERE status IN ('pending', 'queued');

-- ============================================================
-- TRIGGERS DE updated_at
-- ============================================================

CREATE TRIGGER trg_saas_plans_updated_at
BEFORE UPDATE ON saas_plans
FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TRIGGER trg_hotels_updated_at
BEFORE UPDATE ON hotels
FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TRIGGER trg_hotel_branches_updated_at
BEFORE UPDATE ON hotel_branches
FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TRIGGER trg_hotel_subscriptions_updated_at
BEFORE UPDATE ON hotel_subscriptions
FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TRIGGER trg_users_updated_at
BEFORE UPDATE ON users
FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TRIGGER trg_hotel_media_assets_updated_at
BEFORE UPDATE ON hotel_media_assets
FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TRIGGER trg_hotel_branding_updated_at
BEFORE UPDATE ON hotel_branding
FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TRIGGER trg_room_types_updated_at
BEFORE UPDATE ON room_types
FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TRIGGER trg_rooms_updated_at
BEFORE UPDATE ON rooms
FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TRIGGER trg_rate_plans_updated_at
BEFORE UPDATE ON rate_plans
FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TRIGGER trg_guests_updated_at
BEFORE UPDATE ON guests
FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TRIGGER trg_channel_connections_updated_at
BEFORE UPDATE ON channel_connections
FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TRIGGER trg_reservations_updated_at
BEFORE UPDATE ON reservations
FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TRIGGER trg_reservation_rooms_updated_at
BEFORE UPDATE ON reservation_rooms
FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TRIGGER trg_room_blocks_updated_at
BEFORE UPDATE ON room_blocks
FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TRIGGER trg_housekeeping_updated_at
BEFORE UPDATE ON housekeeping_tasks
FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TRIGGER trg_maintenance_updated_at
BEFORE UPDATE ON maintenance_tickets
FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TRIGGER trg_notification_templates_updated_at
BEFORE UPDATE ON notification_templates
FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ============================================================
-- SEGURIDAD MULTI-TENANT CON ROW LEVEL SECURITY
-- Neon usa PgBouncer en modo transacción para conexiones pooled.
-- La aplicación debe abrir una transacción y ejecutar dentro de ella:
--
--     SET LOCAL app.hotel_id = '1';
--
-- Luego realiza las consultas y cierra con COMMIT o ROLLBACK.
-- Use un rol de aplicación distinto al propietario de las tablas,
-- porque el propietario normalmente puede omitir las políticas RLS.
-- ============================================================

CREATE OR REPLACE FUNCTION app_current_hotel_id()
RETURNS BIGINT
LANGUAGE SQL
STABLE
AS $$
    SELECT NULLIF(current_setting('app.hotel_id', TRUE), '')::BIGINT;
$$;

ALTER TABLE hotels ENABLE ROW LEVEL SECURITY;
CREATE POLICY hotels_tenant_policy ON hotels
USING (id = app_current_hotel_id())
WITH CHECK (id = app_current_hotel_id());

-- Tablas que tienen hotel_id obligatorio o cuyos registros NULL
-- deben quedar reservados para tareas administrativas.
DO $$
DECLARE
    tenant_table TEXT;
BEGIN
    FOREACH tenant_table IN ARRAY ARRAY[
        'hotel_branches',
        'hotel_settings',
        'hotel_policies',
        'hotel_subscriptions',
        'hotel_users',
        'hotel_user_roles',
        'user_branch_access',
        'audit_logs',
        'hotel_media_assets',
        'hotel_branding',
        'room_types',
        'amenities',
        'room_type_amenities',
        'rooms',
        'room_amenities',
        'rate_plans',
        'rate_seasons',
        'rate_rules',
        'guests',
        'guest_preferences',
        'guest_notes',
        'channel_connections',
        'channel_sync_logs',
        'reservations',
        'reservation_rooms',
        'reservation_room_nights',
        'reservation_guests',
        'reservation_status_history',
        'reservation_notes',
        'payments',
        'refunds',
        'invoices',
        'invoice_items',
        'room_blocks',
        'housekeeping_tasks',
        'maintenance_tickets',
        'notifications'
    ]
    LOOP
        EXECUTE format(
            'ALTER TABLE %I ENABLE ROW LEVEL SECURITY',
            tenant_table
        );

        EXECUTE format(
            'CREATE POLICY %I ON %I '
            'USING (hotel_id = app_current_hotel_id()) '
            'WITH CHECK (hotel_id = app_current_hotel_id())',
            tenant_table || '_tenant_policy',
            tenant_table
        );
    END LOOP;
END;
$$;

-- Catálogos que admiten registros globales (hotel_id NULL).
ALTER TABLE payment_methods ENABLE ROW LEVEL SECURITY;
CREATE POLICY payment_methods_select_policy ON payment_methods
FOR SELECT
USING (hotel_id IS NULL OR hotel_id = app_current_hotel_id());

CREATE POLICY payment_methods_write_policy ON payment_methods
FOR ALL
USING (hotel_id = app_current_hotel_id())
WITH CHECK (hotel_id = app_current_hotel_id());

ALTER TABLE notification_templates ENABLE ROW LEVEL SECURITY;
CREATE POLICY notification_templates_select_policy ON notification_templates
FOR SELECT
USING (hotel_id IS NULL OR hotel_id = app_current_hotel_id());

CREATE POLICY notification_templates_write_policy ON notification_templates
FOR ALL
USING (hotel_id = app_current_hotel_id())
WITH CHECK (hotel_id = app_current_hotel_id());

-- Tablas dependientes que no almacenan hotel_id directamente.
ALTER TABLE subscription_payments ENABLE ROW LEVEL SECURITY;
CREATE POLICY subscription_payments_tenant_policy ON subscription_payments
USING (
    EXISTS (
        SELECT 1
        FROM hotel_subscriptions hs
        WHERE hs.id = subscription_payments.subscription_id
          AND hs.hotel_id = app_current_hotel_id()
    )
)
WITH CHECK (
    EXISTS (
        SELECT 1
        FROM hotel_subscriptions hs
        WHERE hs.id = subscription_payments.subscription_id
          AND hs.hotel_id = app_current_hotel_id()
    )
);

ALTER TABLE rate_rule_weekdays ENABLE ROW LEVEL SECURITY;
CREATE POLICY rate_rule_weekdays_tenant_policy ON rate_rule_weekdays
USING (
    EXISTS (
        SELECT 1
        FROM rate_rules rr
        WHERE rr.id = rate_rule_weekdays.rate_rule_id
          AND rr.hotel_id = app_current_hotel_id()
    )
)
WITH CHECK (
    EXISTS (
        SELECT 1
        FROM rate_rules rr
        WHERE rr.id = rate_rule_weekdays.rate_rule_id
          AND rr.hotel_id = app_current_hotel_id()
    )
);

ALTER TABLE notification_logs ENABLE ROW LEVEL SECURITY;
CREATE POLICY notification_logs_tenant_policy ON notification_logs
USING (
    EXISTS (
        SELECT 1
        FROM notifications n
        WHERE n.id = notification_logs.notification_id
          AND n.hotel_id = app_current_hotel_id()
    )
)
WITH CHECK (
    EXISTS (
        SELECT 1
        FROM notifications n
        WHERE n.id = notification_logs.notification_id
          AND n.hotel_id = app_current_hotel_id()
    )
);

COMMIT;

-- ============================================================
-- NOTAS DE IMPLEMENTACIÓN
-- ============================================================
-- 1. Nunca guarde el token de sesión original: guarde SHA-256(token).
-- 2. Las credenciales de canales se almacenan cifradas en BYTEA.
-- 3. La disponibilidad se consulta en reservation_rooms, no en reservations.
-- 4. La tabla reservation_room_nights permite precios distintos por noche.
-- 5. La capacidad, la sucursal y los bloqueos se validan mediante triggers.
-- 6. Para gran volumen, particione audit_logs, channel_sync_logs,
--    notification_logs y reservation_room_nights por fecha.
-- 7. Las tablas operativas están protegidas con RLS por hotel.
-- 8. Use una conexión pooled para la aplicación y una conexión directa para
--    migraciones largas o herramientas administrativas.
-- 9. No exponga DATABASE_URL en el navegador; úsela únicamente en backend.
-- 10. Para generar reportes consulte hotel_report_branding dentro de la misma
--     transacción donde se estableció app.hotel_id.


-- ============================================================
-- EJEMPLO: CONFIGURAR IMAGEN DE PERFIL DEL HOTEL
-- Reemplace los valores antes de ejecutar.
-- ============================================================
-- BEGIN;
-- SET LOCAL app.hotel_id = '1';
--
-- INSERT INTO hotel_media_assets (
--     hotel_id,
--     uploaded_by_user_id,
--     original_file_name,
--     storage_provider,
--     bucket_name,
--     object_key,
--     public_url,
--     mime_type,
--     file_size_bytes,
--     width_px,
--     height_px,
--     alt_text
-- ) VALUES (
--     1,
--     NULL,
--     'logo-hotel.png',
--     'cloudinary',
--     NULL,
--     'hoteles/1/logo-hotel.png',
--     'https://ejemplo.com/logo-hotel.png',
--     'image/png',
--     250000,
--     800,
--     800,
--     'Logotipo del hotel'
-- ) RETURNING id;
--
-- INSERT INTO hotel_branding (
--     hotel_id,
--     profile_image_asset_id,
--     report_display_name,
--     report_footer_text,
--     primary_color,
--     secondary_color
-- ) VALUES (
--     1,
--     1,
--     'Nombre comercial del hotel',
--     'Reporte generado por el sistema de reservas',
--     '#2F4A3C',
--     '#F2E9DC'
-- )
-- ON CONFLICT (hotel_id) DO UPDATE SET
--     profile_image_asset_id = EXCLUDED.profile_image_asset_id,
--     report_display_name = EXCLUDED.report_display_name,
--     report_footer_text = EXCLUDED.report_footer_text,
--     primary_color = EXCLUDED.primary_color,
--     secondary_color = EXCLUDED.secondary_color,
--     updated_at = NOW();
--
-- SELECT * FROM hotel_report_branding;
-- COMMIT;
