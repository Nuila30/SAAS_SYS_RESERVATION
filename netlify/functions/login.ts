import type { Config, Context } from '@netlify/functions';

import { buildSessionCookie } from './_lib/cookies';
import {
  handleError,
  json,
  methodNotAllowed,
} from './_lib/http';

import { loginSchema } from './_modules/auth/auth.schemas';
import { login } from './_modules/auth/auth.service';

export default async function handler(
  request: Request,
  context: Context,
): Promise<Response> {
  try {
    if (request.method !== 'POST') {
      return methodNotAllowed(['POST']);
    }

    const rawBody = await request.json();

    const parsed = loginSchema.safeParse(rawBody);

    if (!parsed.success) {
      return json(
        {
          success: false,

          error: {
            code: 'VALIDATION_ERROR',
            message:
              'Usuario/correo y contraseña son requeridos.',

            details:
              parsed.error.flatten(),
          },
        },
        400,
      );
    }

    console.log('[LOGIN] Intento:', {
      identifier: parsed.data.identifier,
      scope: parsed.data.scope,
    });

    const result = await login(
      parsed.data,
      request,
    );

    // Si pertenece a varios hoteles
    if (!result.success) {
      return json(result, 200);
    }

    const {
      token,
      maxAgeSeconds,
      ...body
    } = result;

    console.log('[LOGIN] Correcto:', {
      username: body.user.username,
      scope: body.scope,
      hotel: body.hotel?.name ?? null,
    });

    return json(
      body,
      200,
      {
        'set-cookie':
          buildSessionCookie(
            token,
            maxAgeSeconds,
          ),
      },
    );
  } catch (error) {
    console.error(
      '[LOGIN] Error:',
      error,
    );

    return handleError(
      error,
      context,
    );
  }
}

export const config: Config = {
  path: '/api/login',
};