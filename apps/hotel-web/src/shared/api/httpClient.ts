import { apiErrorSchema } from '@saas/contracts';
import { env } from '@/app/config/env';

export class HttpError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly code: string,
    public readonly details?: unknown,
  ) {
    super(message);
    this.name = 'HttpError';
  }
}

type RequestOptions = Omit<RequestInit, 'body'> & { body?: unknown };

export async function httpClient<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { body, ...requestOptions } = options;
  const requestInit: RequestInit = {
    ...requestOptions,
    credentials: 'include',
    headers: {
      Accept: 'application/json',
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...options.headers,
    },
  };
  if (body !== undefined) requestInit.body = JSON.stringify(body);

  const response = await fetch(`${env.apiBaseUrl}${path}`, requestInit);

  const payload: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const parsed = apiErrorSchema.safeParse(payload);
    if (parsed.success) {
      throw new HttpError(
        parsed.data.error.message,
        response.status,
        parsed.data.error.code,
        parsed.data.error.details,
      );
    }
    throw new HttpError('No fue posible completar la solicitud.', response.status, 'HTTP_ERROR');
  }

  return payload as T;
}
