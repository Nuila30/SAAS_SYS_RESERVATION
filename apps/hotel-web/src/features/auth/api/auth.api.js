import { hotelSessionSchema, loginResponseSchema, } from '@saas/contracts';
import { httpClient } from '@/shared/api/httpClient';
export async function login(input) {
    const response = await httpClient('/login', {
        method: 'POST',
        body: { ...input, scope: 'hotel' },
    });
    return loginResponseSchema.parse(response);
}
export async function getSession() {
    const response = await httpClient('/session');
    return hotelSessionSchema.parse(response);
}
export async function logout() {
    await httpClient('/logout', { method: 'POST' });
}
