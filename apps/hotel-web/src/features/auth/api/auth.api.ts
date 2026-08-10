import {
  hotelSessionSchema,
  loginResponseSchema,
  type HotelSessionResponse,
  type LoginResponse,
} from '@saas/contracts';
import { httpClient } from '@/shared/api/httpClient';

export interface LoginInput {
  identifier: string;
  password: string;
  hotelPublicId?: string;
}

export async function login(input: LoginInput): Promise<LoginResponse> {
  const response = await httpClient<unknown>('/login', {
    method: 'POST',
    body: { ...input, scope: 'hotel' },
  });
  return loginResponseSchema.parse(response);
}

export async function getSession(): Promise<HotelSessionResponse> {
  const response = await httpClient<unknown>('/session');
  return hotelSessionSchema.parse(response);
}

export async function logout(): Promise<void> {
  await httpClient('/logout', { method: 'POST' });
}
