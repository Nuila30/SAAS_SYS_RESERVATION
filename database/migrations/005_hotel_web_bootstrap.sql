BEGIN;

-- Identificador público para los tipos de habitación utilizados por React.
ALTER TABLE room_types ADD COLUMN IF NOT EXISTS public_id UUID;
UPDATE room_types SET public_id = gen_random_uuid() WHERE public_id IS NULL;
ALTER TABLE room_types ALTER COLUMN public_id SET DEFAULT gen_random_uuid();
ALTER TABLE room_types ALTER COLUMN public_id SET NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS uq_room_types_public_id ON room_types(public_id);

-- Índices para la carga inicial del calendario por hotel/sucursal.
CREATE INDEX IF NOT EXISTS idx_rooms_bootstrap
  ON rooms(hotel_id, branch_id, is_active, room_number);

CREATE INDEX IF NOT EXISTS idx_rate_plans_active
  ON rate_plans(hotel_id, is_active, name);

CREATE INDEX IF NOT EXISTS idx_rate_rules_bootstrap
  ON rate_rules(hotel_id, room_type_id, rate_plan_id, is_active);

-- RLS de defensa en profundidad para catálogos usados por el frontend del hotel.
ALTER TABLE hotels ENABLE ROW LEVEL SECURITY;
ALTER TABLE hotel_branches ENABLE ROW LEVEL SECURITY;
ALTER TABLE hotel_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE hotel_media_assets ENABLE ROW LEVEL SECURITY;
ALTER TABLE hotel_branding ENABLE ROW LEVEL SECURITY;
ALTER TABLE room_types ENABLE ROW LEVEL SECURITY;
ALTER TABLE rate_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE rate_seasons ENABLE ROW LEVEL SECURITY;
ALTER TABLE rate_rules ENABLE ROW LEVEL SECURITY;


DROP POLICY IF EXISTS hotels_tenant_policy ON hotels;
CREATE POLICY hotels_tenant_policy ON hotels
USING (id = NULLIF(current_setting('app.hotel_id', TRUE), '')::BIGINT)
WITH CHECK (id = NULLIF(current_setting('app.hotel_id', TRUE), '')::BIGINT);

DROP POLICY IF EXISTS hotel_branches_tenant_policy ON hotel_branches;
CREATE POLICY hotel_branches_tenant_policy ON hotel_branches
USING (hotel_id = NULLIF(current_setting('app.hotel_id', TRUE), '')::BIGINT)
WITH CHECK (hotel_id = NULLIF(current_setting('app.hotel_id', TRUE), '')::BIGINT);

DROP POLICY IF EXISTS hotel_settings_tenant_policy ON hotel_settings;
CREATE POLICY hotel_settings_tenant_policy ON hotel_settings
USING (hotel_id = NULLIF(current_setting('app.hotel_id', TRUE), '')::BIGINT)
WITH CHECK (hotel_id = NULLIF(current_setting('app.hotel_id', TRUE), '')::BIGINT);

DROP POLICY IF EXISTS hotel_media_assets_tenant_policy ON hotel_media_assets;
CREATE POLICY hotel_media_assets_tenant_policy ON hotel_media_assets
USING (hotel_id = NULLIF(current_setting('app.hotel_id', TRUE), '')::BIGINT)
WITH CHECK (hotel_id = NULLIF(current_setting('app.hotel_id', TRUE), '')::BIGINT);

DROP POLICY IF EXISTS hotel_branding_tenant_policy ON hotel_branding;
CREATE POLICY hotel_branding_tenant_policy ON hotel_branding
USING (hotel_id = NULLIF(current_setting('app.hotel_id', TRUE), '')::BIGINT)
WITH CHECK (hotel_id = NULLIF(current_setting('app.hotel_id', TRUE), '')::BIGINT);

DROP POLICY IF EXISTS room_types_tenant_policy ON room_types;
CREATE POLICY room_types_tenant_policy ON room_types
USING (hotel_id = NULLIF(current_setting('app.hotel_id', TRUE), '')::BIGINT)
WITH CHECK (hotel_id = NULLIF(current_setting('app.hotel_id', TRUE), '')::BIGINT);

DROP POLICY IF EXISTS rate_plans_tenant_policy ON rate_plans;
CREATE POLICY rate_plans_tenant_policy ON rate_plans
USING (hotel_id = NULLIF(current_setting('app.hotel_id', TRUE), '')::BIGINT)
WITH CHECK (hotel_id = NULLIF(current_setting('app.hotel_id', TRUE), '')::BIGINT);

DROP POLICY IF EXISTS rate_seasons_tenant_policy ON rate_seasons;
CREATE POLICY rate_seasons_tenant_policy ON rate_seasons
USING (hotel_id = NULLIF(current_setting('app.hotel_id', TRUE), '')::BIGINT)
WITH CHECK (hotel_id = NULLIF(current_setting('app.hotel_id', TRUE), '')::BIGINT);

DROP POLICY IF EXISTS rate_rules_tenant_policy ON rate_rules;
CREATE POLICY rate_rules_tenant_policy ON rate_rules
USING (hotel_id = NULLIF(current_setting('app.hotel_id', TRUE), '')::BIGINT)
WITH CHECK (hotel_id = NULLIF(current_setting('app.hotel_id', TRUE), '')::BIGINT);

-- La vista usa los privilegios y RLS del usuario que la consulta.
CREATE OR REPLACE VIEW hotel_report_branding
WITH (security_invoker = true)
AS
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

COMMIT;
