import type { Config, Context } from '@netlify/functions';
import { revokeCurrentSession } from './_lib/auth';
import { buildExpiredSessionCookie } from './_lib/cookies';
import { AppError } from './_lib/errors';
import { handleError, json, methodNotAllowed } from './_lib/http';

export default async (request: Request, context: Context) => {
  try {
    if (request.method !== 'POST') return methodNotAllowed(['POST']);

    try {
      await revokeCurrentSession(request);
    } catch (error) {
      if (!(error instanceof AppError) || error.status !== 401) throw error;
    }

    return json(
      { success: true, message: 'Sesión cerrada correctamente.' },
      200,
      { 'set-cookie': buildExpiredSessionCookie() },
    );
  } catch (error) {
    return handleError(error, context);
  }
};

export const config: Config = { path: '/api/logout' };
