import type { Config, Context } from '@netlify/functions';
import { requireHealthcheckSecret } from './_lib/auth';
import { sql } from './_lib/db';
import { handleError, json, methodNotAllowed } from './_lib/http';

export default async (request: Request, context: Context) => {
  try {
    if (request.method !== 'GET') return methodNotAllowed(['GET']);
    requireHealthcheckSecret(request);
    await sql`SELECT 1 AS ok`;
    return json({ success: true, status: 'ok' });
  } catch (error) {
    return handleError(error, context);
  }
};

export const config: Config = { path: '/api/testConnection' };
