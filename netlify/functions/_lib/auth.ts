import { createHash, timingSafeEqual } from 'node:crypto';
import { sql } from './db';
import { AppError } from './errors';
import { serverEnv } from './env';
import { readCookie } from './cookies';
import { readBearerToken } from './request';

export interface PlatformSession {
  userId: string;
  userPublicId: string;
  fullName: string;
  roles: string[];
}

export interface HotelSession {
  userId: string;
  userPublicId: string;
  username: string;
  fullName: string;
  hotelId: string;
  hotelPublicId: string;
  hotelName: string;
  hotelTimezone: string;
  roles: string[];
  branchIds: string[];
  hasExplicitBranchRestrictions: boolean;
  subscriptionStatus: string | null;
}

interface SessionToken {
  raw: string;
  hash: string;
}

function hashToken(token: string): string {
  return createHash('sha256')
    .update(`${token}${serverEnv.SESSION_TOKEN_PEPPER}`)
    .digest('hex');
}

function extractToken(request: Request): SessionToken {
  const cookieToken = readCookie(request, serverEnv.SESSION_COOKIE_NAME);
  const raw = cookieToken ?? readBearerToken(request);
  if (!raw) throw new AppError(401, 'UNAUTHORIZED', 'La sesión no es válida.');
  return { raw, hash: hashToken(raw) };
}

function constantTimeMatches(left: string, right: string): boolean {
  const a = Buffer.from(left);
  const b = Buffer.from(right);
  return a.length === b.length && timingSafeEqual(a, b);
}

export function requireSecret(request: Request, expected: string, label: string): void {
  const supplied = readBearerToken(request) ?? request.headers.get('x-api-secret');
  if (!supplied || !constantTimeMatches(supplied, expected)) {
    throw new AppError(401, 'UNAUTHORIZED', `${label} no autorizado.`);
  }
}

export function requireCronSecret(request: Request): void {
  if (!serverEnv.CRON_SECRET) {
    throw new AppError(503, 'CRON_NOT_CONFIGURED', 'El secreto de tareas programadas no está configurado.');
  }
  requireSecret(request, serverEnv.CRON_SECRET, 'Cron');
}

export function requireHealthcheckSecret(request: Request): void {
  if (!serverEnv.HEALTHCHECK_TOKEN) {
    throw new AppError(503, 'HEALTHCHECK_NOT_CONFIGURED', 'El healthcheck no está configurado.');
  }
  requireSecret(request, serverEnv.HEALTHCHECK_TOKEN, 'Healthcheck');
}

export async function revokeCurrentSession(request: Request): Promise<void> {
  const token = extractToken(request);
  await sql`
    UPDATE sessions
       SET revoked_at = COALESCE(revoked_at, NOW()),
           last_activity_at = NOW()
     WHERE token_hash = ${token.hash}
       AND revoked_at IS NULL
  `;
}

export async function requirePlatformSession(
  request: Request,
  acceptedRoles: string[],
): Promise<PlatformSession> {
  const token = extractToken(request);

  const rows = await sql`
    SELECT
      u.id::text AS user_id,
      u.public_id::text AS user_public_id,
      u.full_name,
      COALESCE(
        array_agg(DISTINCT pr.code) FILTER (WHERE pr.code IS NOT NULL),
        ARRAY[]::text[]
      ) AS roles
    FROM sessions s
    JOIN users u ON u.id = s.user_id
    LEFT JOIN platform_user_roles pur ON pur.user_id = u.id
    LEFT JOIN platform_roles pr ON pr.id = pur.role_id
    WHERE s.token_hash = ${token.hash}
      AND s.revoked_at IS NULL
      AND s.expires_at > NOW()
      AND s.current_hotel_id IS NULL
      AND u.global_status = 'active'
    GROUP BY u.id, u.public_id, u.full_name
    LIMIT 1
  `;

  const row = rows[0] as
    | { user_id: string; user_public_id: string; full_name: string; roles: string[] }
    | undefined;

  if (!row) throw new AppError(401, 'UNAUTHORIZED', 'La sesión expiró o fue revocada.');
  if (!row.roles.some((role) => acceptedRoles.includes(role))) {
    throw new AppError(403, 'FORBIDDEN', 'No tiene permiso para realizar esta acción.');
  }

  return {
    userId: row.user_id,
    userPublicId: row.user_public_id,
    fullName: row.full_name,
    roles: row.roles,
  };
}

export async function requireHotelSession(
  request: Request,
  acceptedRoles: string[],
): Promise<HotelSession> {
  const token = extractToken(request);

  const rows = await sql`
    SELECT
      u.id::text AS user_id,
      u.public_id::text AS user_public_id,
      u.username,
      u.full_name,
      h.id::text AS hotel_id,
      h.public_id::text AS hotel_public_id,
      h.trade_name AS hotel_name,
      h.timezone AS hotel_timezone,
      COALESCE(role_data.roles, ARRAY[]::text[]) AS roles,
      COALESCE(branch_data.branch_ids, ARRAY[]::text[]) AS branch_ids,
      COALESCE(branch_data.has_restrictions, FALSE) AS has_explicit_branch_restrictions,
      subscription.status AS subscription_status
    FROM sessions s
    JOIN users u
      ON u.id = s.user_id
    JOIN hotels h
      ON h.id = s.current_hotel_id
    JOIN hotel_users hu
      ON hu.hotel_id = h.id
     AND hu.user_id = u.id
    LEFT JOIN LATERAL (
      SELECT array_agg(DISTINCT r.code ORDER BY r.code) AS roles
      FROM hotel_user_roles hur
      JOIN roles r ON r.id = hur.role_id
      WHERE hur.hotel_id = h.id
        AND hur.user_id = u.id
    ) role_data ON TRUE
    LEFT JOIN LATERAL (
      SELECT
        array_agg(uba.branch_id::text ORDER BY uba.branch_id) AS branch_ids,
        COUNT(*) > 0 AS has_restrictions
      FROM user_branch_access uba
      WHERE uba.hotel_id = h.id
        AND uba.user_id = u.id
    ) branch_data ON TRUE
    LEFT JOIN LATERAL (
      SELECT hs.status
      FROM hotel_subscriptions hs
      WHERE hs.hotel_id = h.id
      ORDER BY hs.created_at DESC
      LIMIT 1
    ) subscription ON TRUE
    WHERE s.token_hash = ${token.hash}
      AND s.revoked_at IS NULL
      AND s.expires_at > NOW()
      AND s.current_hotel_id IS NOT NULL
      AND u.global_status = 'active'
      AND hu.status = 'active'
      AND h.status = 'active'
    LIMIT 1
  `;

  const row = rows[0] as
    | {
        user_id: string;
        user_public_id: string;
        username: string;
        full_name: string;
        hotel_id: string;
        hotel_public_id: string;
        hotel_name: string;
        hotel_timezone: string;
        roles: string[];
        branch_ids: string[];
        has_explicit_branch_restrictions: boolean;
        subscription_status: string | null;
      }
    | undefined;

  if (!row) throw new AppError(401, 'UNAUTHORIZED', 'La sesión del hotel expiró o fue revocada.');

  const allowedSubscriptionStatuses = new Set(['trial', 'active', 'past_due']);
  if (!row.subscription_status || !allowedSubscriptionStatuses.has(row.subscription_status)) {
    throw new AppError(403, 'SUBSCRIPTION_INACTIVE', 'La suscripción del hotel no permite operar el sistema.');
  }

  if (acceptedRoles.length > 0 && !row.roles.some((role) => acceptedRoles.includes(role))) {
    throw new AppError(403, 'FORBIDDEN', 'No tiene permiso para realizar esta acción.');
  }

  return {
    userId: row.user_id,
    userPublicId: row.user_public_id,
    username: row.username,
    fullName: row.full_name,
    hotelId: row.hotel_id,
    hotelPublicId: row.hotel_public_id,
    hotelName: row.hotel_name,
    hotelTimezone: row.hotel_timezone,
    roles: row.roles,
    branchIds: row.branch_ids,
    hasExplicitBranchRestrictions: row.has_explicit_branch_restrictions,
    subscriptionStatus: row.subscription_status,
  };
}

export function canAccessBranch(session: HotelSession, branchId: string): boolean {
  if (!session.hasExplicitBranchRestrictions) return true;
  return session.branchIds.includes(branchId);
}

export function hasAnyRole(session: HotelSession, roles: string[]): boolean {
  return session.roles.some((role) => roles.includes(role));
}
