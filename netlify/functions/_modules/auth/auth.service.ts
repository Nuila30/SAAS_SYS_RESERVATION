import { createHash, randomBytes } from 'node:crypto';
import bcrypt from 'bcryptjs';

import { AppError } from '../../_lib/errors';
import { serverEnv } from '../../_lib/env';
import { getClientIp, getUserAgent } from '../../_lib/request';

import type { LoginInput } from './auth.schemas';

import {
  createSession,
  findLoginUser,
  type LoginMembership,
} from './auth.repository';

const allowedHotelSubscriptionStatuses = new Set([
  'trial',
  'active',
  'past_due',
]);

function hashToken(token: string): string {
  return createHash('sha256')
    .update(`${token}${serverEnv.SESSION_TOKEN_PEPPER}`)
    .digest('hex');
}

function isEligibleMembership(
  membership: LoginMembership,
): boolean {
  return (
    membership.hotelStatus === 'active' &&
    membership.membershipStatus === 'active' &&
    membership.roles.length > 0 &&
    membership.subscriptionStatus !== null &&
    allowedHotelSubscriptionStatuses.has(
      membership.subscriptionStatus,
    )
  );
}

export async function login(
  input: LoginInput,
  request: Request,
) {
  const user = await findLoginUser(
    input.identifier,
    input.scope === 'platform',
  );

  // Mismo mensaje para no revelar si el usuario existe.
  if (!user) {
    throw new AppError(
      401,
      'INVALID_CREDENTIALS',
      'Usuario o contraseña incorrectos.',
    );
  }

  // =========================================================
  // VALIDAR CONTRASEÑA
  // =========================================================
  const passwordMatches = await bcrypt.compare(
    input.password,
    user.password_hash,
  );

  if (!passwordMatches) {
    throw new AppError(
      401,
      'INVALID_CREDENTIALS',
      'Usuario o contraseña incorrectos.',
    );
  }

  // =========================================================
  // VALIDAR ESTADO GLOBAL
  // =========================================================
  if (user.global_status !== 'active') {
    throw new AppError(
      403,
      'USER_INACTIVE',
      'El usuario no está habilitado.',
    );
  }

  let currentHotelId: string | null = null;
  let selectedMembership: LoginMembership | null = null;

  // =========================================================
  // LOGIN DEL PANEL SAAS
  // =========================================================
  if (input.scope === 'platform') {
    if (user.platform_roles.length === 0) {
      throw new AppError(
        403,
        'PLATFORM_ACCESS_DENIED',
        'El usuario no tiene acceso a la plataforma SaaS.',
      );
    }
  }

  // =========================================================
  // LOGIN DEL HOTEL
  // =========================================================
  else {
    const eligibleMemberships =
      user.memberships.filter(
        isEligibleMembership,
      );

    // -------------------------------------------------------
    // Hotel elegido explícitamente
    // -------------------------------------------------------
    if (input.hotelPublicId) {
      selectedMembership =
        eligibleMemberships.find(
          (membership) =>
            membership.hotelPublicId ===
            input.hotelPublicId,
        ) ?? null;

      if (!selectedMembership) {
        throw new AppError(
          403,
          'HOTEL_ACCESS_DENIED',
          'El usuario no tiene acceso al hotel seleccionado.',
        );
      }
    }

    // -------------------------------------------------------
    // Solo tiene un hotel disponible
    // -------------------------------------------------------
    else if (eligibleMemberships.length === 1) {
      selectedMembership =
        eligibleMemberships[0] ?? null;
    }

    // -------------------------------------------------------
    // Tiene varios hoteles
    // -------------------------------------------------------
    else if (eligibleMemberships.length > 1) {
      return {
        success: false as const,

        requiresHotelSelection: true as const,

        hotels: eligibleMemberships.map(
          (membership) => ({
            publicId:
              membership.hotelPublicId,

            name:
              membership.hotelName,

            roles:
              membership.roles,

            subscriptionStatus:
              membership.subscriptionStatus,
          }),
        ),
      };
    }

    // -------------------------------------------------------
    // No tiene hoteles disponibles
    // -------------------------------------------------------
    else {
      throw new AppError(
        403,
        'NO_ACTIVE_HOTEL',
        'El usuario no tiene acceso a un hotel activo.',
      );
    }

    currentHotelId =
      selectedMembership?.hotelId ?? null;
  }

  // =========================================================
  // CREAR SESIÓN
  // =========================================================
  const rawToken = randomBytes(32).toString('hex');

  await createSession({
    userId: user.id,

    hotelId: currentHotelId,

    tokenHash:
      hashToken(rawToken),

    ipAddress:
      getClientIp(request),

    userAgent:
      getUserAgent(request),

    ttlHours:
      serverEnv.SESSION_TTL_HOURS,
  });

  // =========================================================
  // RESPUESTA
  // =========================================================
  return {
    success: true as const,

    token:
      rawToken,

    maxAgeSeconds:
      serverEnv.SESSION_TTL_HOURS *
      60 *
      60,

    user: {
      publicId:
        user.public_id,

      username:
        user.username,

      fullName:
        user.full_name,

      email:
        user.email,
    },

    scope:
      input.scope,

    hotel:
      selectedMembership
        ? {
            publicId:
              selectedMembership.hotelPublicId,

            name:
              selectedMembership.hotelName,

            roles:
              selectedMembership.roles,

            subscriptionStatus:
              selectedMembership.subscriptionStatus,
          }
        : null,

    platformRoles:
      input.scope === 'platform'
        ? user.platform_roles
        : [],
  };
}