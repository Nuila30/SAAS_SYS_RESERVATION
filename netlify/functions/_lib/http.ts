import type { Context } from '@netlify/functions';
import { ZodError } from 'zod';
import { AppError } from './errors';

export const json = (data: unknown, status = 200, headers: HeadersInit = {}) =>
  new Response(JSON.stringify(data), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
      ...headers,
    },
  });

export function methodNotAllowed(allowed: string[]) {
  return json(
    { success: false, error: { code: 'METHOD_NOT_ALLOWED', message: 'Método no permitido.' } },
    405,
    { allow: allowed.join(', ') },
  );
}

export function handleError(error: unknown, context: Context) {
  if (error instanceof ZodError) {
    return json(
      {
        success: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: 'La solicitud contiene datos inválidos.',
          details: error.flatten(),
        },
      },
      400,
    );
  }

  if (error instanceof AppError) {
    return json(
      {
        success: false,
        error: { code: error.code, message: error.message, details: error.details },
      },
      error.status,
    );
  }

  context.log('Unhandled error', error);
  return json(
    { success: false, error: { code: 'INTERNAL_ERROR', message: 'Ocurrió un error interno.' } },
    500,
  );
}
