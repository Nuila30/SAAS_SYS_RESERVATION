import { apiErrorSchema } from '@saas/contracts';
import { env } from '@/app/config/env';
export class HttpError extends Error {
    status;
    code;
    details;
    constructor(message, status, code, details) {
        super(message);
        this.status = status;
        this.code = code;
        this.details = details;
        this.name = 'HttpError';
    }
}
export async function httpClient(path, options = {}) {
    const { body, ...requestOptions } = options;
    const requestInit = {
        ...requestOptions,
        credentials: 'include',
        headers: {
            Accept: 'application/json',
            ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
            ...options.headers,
        },
    };
    if (body !== undefined)
        requestInit.body = JSON.stringify(body);
    const response = await fetch(`${env.apiBaseUrl}${path}`, requestInit);
    const payload = await response.json().catch(() => null);
    if (!response.ok) {
        const parsed = apiErrorSchema.safeParse(payload);
        if (parsed.success) {
            throw new HttpError(parsed.data.error.message, response.status, parsed.data.error.code, parsed.data.error.details);
        }
        throw new HttpError('No fue posible completar la solicitud.', response.status, 'HTTP_ERROR');
    }
    return payload;
}
