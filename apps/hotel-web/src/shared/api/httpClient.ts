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

type RequestOptions =
  Omit<RequestInit, 'body'> & {
    body?: unknown;
  };

export async function httpClient<T>(
  path: string,
  options: RequestOptions = {},
): Promise<T> {
  const { body, ...rest } = options;

  const url = `${env.apiBaseUrl}${path}`;

  const config: RequestInit = {
    ...rest,

    credentials: 'include',

    headers: {
      Accept: 'application/json',

      ...(body !== undefined
        ? {
            'Content-Type': 'application/json',
          }
        : {}),

      ...options.headers,
    },
  };

  if (body !== undefined) {
    config.body = JSON.stringify(body);
  }

  console.log('[API REQUEST]', {
    url,
    method: config.method ?? 'GET',
  });

  let response: Response;

  try {
    response = await fetch(url, config);
  } catch (error) {
    console.error('[API NETWORK ERROR]', error);

    throw new HttpError(
      'No se pudo conectar con el servidor.',
      0,
      'NETWORK_ERROR',
      error,
    );
  }

  const text = await response.text();

  let data: any = null;

  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = null;
    }
  }

  console.log('[API RESPONSE]', {
    url,
    status: response.status,
    data,
    raw: data === null ? text : undefined,
  });

  if (!response.ok) {

    if (data?.error?.message) {
      throw new HttpError(
        data.error.message,
        response.status,
        data.error.code ?? 'API_ERROR',
        data.error.details,
      );
    }

    if (data?.message) {
      throw new HttpError(
        data.message,
        response.status,
        'API_ERROR',
      );
    }

    throw new HttpError(
      `Error ${response.status}: ${
        text || 'El servidor no devolvió información.'
      }`,
      response.status,
      'HTTP_ERROR',
      text,
    );
  }

  if (data === null) {
    throw new HttpError(
      `Respuesta inválida del servidor: ${text}`,
      response.status,
      'INVALID_RESPONSE',
      text,
    );
  }

  return data as T;
}