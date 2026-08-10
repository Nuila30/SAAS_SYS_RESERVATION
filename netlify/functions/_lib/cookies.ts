import { serverEnv } from './env';

export function readCookie(request: Request, name: string): string | null {
  const cookieHeader = request.headers.get('cookie') ?? '';
  for (const part of cookieHeader.split(';')) {
    const [key, ...value] = part.trim().split('=');
    if (key === name) return decodeURIComponent(value.join('='));
  }
  return null;
}

export function buildSessionCookie(token: string, maxAgeSeconds: number): string {
  const attributes = [
    `${serverEnv.SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'HttpOnly',
    'Path=/',
    'SameSite=Lax',
    `Max-Age=${maxAgeSeconds}`,
  ];

  if (serverEnv.NODE_ENV === 'production') attributes.push('Secure');
  return attributes.join('; ');
}

export function buildExpiredSessionCookie(): string {
  const attributes = [
    `${serverEnv.SESSION_COOKIE_NAME}=`,
    'HttpOnly',
    'Path=/',
    'SameSite=Lax',
    'Max-Age=0',
  ];

  if (serverEnv.NODE_ENV === 'production') attributes.push('Secure');
  return attributes.join('; ');
}
