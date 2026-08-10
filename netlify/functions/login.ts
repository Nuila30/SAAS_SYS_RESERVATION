import type { Config, Context } from '@netlify/functions';
import { buildSessionCookie } from './_lib/cookies';
import { handleError, json, methodNotAllowed } from './_lib/http';
import { loginSchema } from './_modules/auth/auth.schemas';
import { login } from './_modules/auth/auth.service';

export default async (request: Request, context: Context) => {
  try {
    if (request.method !== 'POST') return methodNotAllowed(['POST']);
    const input = loginSchema.parse(await request.json());
    const result = await login(input, request);

    if (!result.success) return json(result);

    const { token, maxAgeSeconds, ...body } = result;
    return json(body, 200, {
      'set-cookie': buildSessionCookie(token, maxAgeSeconds),
    });
  } catch (error) {
    return handleError(error, context);
  }
};

export const config: Config = { path: '/api/login' };
