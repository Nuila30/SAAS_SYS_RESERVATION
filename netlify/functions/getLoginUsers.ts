import type { Config } from '@netlify/functions';
import { json, methodNotAllowed } from './_lib/http';

export default async (request: Request) => {
  if (request.method !== 'GET') return methodNotAllowed(['GET']);
  return json(
    {
      success: false,
      error: {
        code: 'ENDPOINT_DEPRECATED',
        message: 'Por seguridad, el SaaS no publica la lista de usuarios. El login debe usar un campo de usuario o correo.',
      },
    },
    410,
  );
};

export const config: Config = { path: '/api/getLoginUsers' };
