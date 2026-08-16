import { sql } from '../../_lib/db';

export interface LoginMembership {
  hotelId: string;
  hotelPublicId: string;
  hotelName: string;
  hotelStatus: string;
  membershipStatus: string;
  subscriptionStatus: string | null;
  roles: string[];
}

export interface LoginUserRow {
  id: string;
  public_id: string;
  username: string;
  email: string | null;
  password_hash: string;
  full_name: string;
  global_status: string;
  memberships: LoginMembership[];
  platform_roles: string[];
}

export async function findLoginUser(
  identifier: string,
  includePlatformRoles = false
): Promise<LoginUserRow | null> {

  // =========================================================
  // 1. USUARIO + HOTELES
  // No depende de las tablas administrativas del SaaS.
  // =========================================================
  const rows = await sql`
    SELECT
      u.id::text,
      u.public_id::text,
      u.username,
      u.email,
      u.password_hash,
      u.full_name,
      u.global_status,

      COALESCE(
        membership_data.memberships,
        '[]'::jsonb
      ) AS memberships

    FROM users u

    LEFT JOIN LATERAL (
      SELECT
        jsonb_agg(
          jsonb_build_object(
            'hotelId',
            membership.hotel_id,

            'hotelPublicId',
            membership.hotel_public_id,

            'hotelName',
            membership.hotel_name,

            'hotelStatus',
            membership.hotel_status,

            'membershipStatus',
            membership.membership_status,

            'subscriptionStatus',
            membership.subscription_status,

            'roles',
            membership.roles
          )
          ORDER BY membership.hotel_name
        ) AS memberships

      FROM (
        SELECT
          h.id::text AS hotel_id,
          h.public_id::text AS hotel_public_id,
          h.trade_name AS hotel_name,
          h.status AS hotel_status,

          hu.status AS membership_status,

          subscription.status
            AS subscription_status,

          COALESCE(
            role_data.roles,
            ARRAY[]::text[]
          ) AS roles

        FROM hotel_users hu

        JOIN hotels h
          ON h.id = hu.hotel_id

        LEFT JOIN LATERAL (
          SELECT
            array_agg(
              DISTINCT r.code
              ORDER BY r.code
            ) AS roles

          FROM hotel_user_roles hur

          JOIN roles r
            ON r.id = hur.role_id

          WHERE hur.hotel_id = hu.hotel_id
            AND hur.user_id = hu.user_id
        ) role_data
          ON TRUE

        LEFT JOIN LATERAL (
          SELECT
            hs.status

          FROM hotel_subscriptions hs

          WHERE hs.hotel_id = h.id

          ORDER BY hs.created_at DESC

          LIMIT 1
        ) subscription
          ON TRUE

        WHERE hu.user_id = u.id
      ) membership

    ) membership_data
      ON TRUE

    WHERE
      LOWER(u.username) = LOWER(${identifier})

      OR (
        u.email IS NOT NULL
        AND LOWER(u.email) = LOWER(${identifier})
      )

    LIMIT 1
  `;

  const user = rows[0] as
    | Omit<LoginUserRow, 'platform_roles'>
    | undefined;

  if (!user) {
    return null;
  }

  // =========================================================
  // 2. ROLES DE PLATAFORMA
  // Solo se consultan si estamos entrando al ADMIN del SaaS.
  // =========================================================
  let platformRoles: string[] = [];

  if (includePlatformRoles) {
    const roles = await sql`
      SELECT
        COALESCE(
          array_agg(
            DISTINCT pr.code
            ORDER BY pr.code
          ),
          ARRAY[]::text[]
        ) AS roles

      FROM platform_user_roles pur

      JOIN platform_roles pr
        ON pr.id = pur.role_id

      WHERE pur.user_id = ${user.id}::bigint
    `;

    platformRoles =
      (roles[0] as { roles?: string[] } | undefined)
        ?.roles ?? [];
  }

  return {
    ...user,
    platform_roles: platformRoles,
  };
}

export async function createSession(input: {
  userId: string;
  hotelId: string | null;
  tokenHash: string;
  ipAddress: string | null;
  userAgent: string | null;
  ttlHours: number;
}): Promise<void> {

  await sql`
    WITH new_session AS (

      INSERT INTO sessions (
        user_id,
        current_hotel_id,
        token_hash,
        ip_address,
        user_agent,
        expires_at
      )

      VALUES (
        ${input.userId}::bigint,

        ${input.hotelId}::bigint,

        ${input.tokenHash},

        NULLIF(
          ${input.ipAddress},
          ''
        )::inet,

        ${input.userAgent},

        NOW() + make_interval(
          hours => ${input.ttlHours}
        )
      )

      RETURNING user_id
    )

    UPDATE users

    SET
      last_login_at = NOW(),
      updated_at = NOW()

    WHERE id = (
      SELECT user_id
      FROM new_session
    )
  `;
}