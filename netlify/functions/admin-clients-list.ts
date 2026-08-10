import type { Config, Context } from '@netlify/functions';
import { clientsListQuerySchema } from '@saas/contracts';
import { requirePlatformSession } from './_lib/auth';
import { handleError, json } from './_lib/http';
import { listClients } from './_modules/clients/clients.service';

export default async (request: Request, context: Context) => {
  try {
    if (request.method !== 'GET') return json({ success: false, error: { code: 'METHOD_NOT_ALLOWED', message: 'Método no permitido.' } }, 405);
    await requirePlatformSession(request, ['super_admin', 'support_admin', 'billing_admin']);
    const url = new URL(request.url);
    const query = clientsListQuerySchema.parse(Object.fromEntries(url.searchParams));
    return json(await listClients(query));
  } catch (error) {
    return handleError(error, context);
  }
};

export const config: Config = {
  path: '/api/admin-clients-list',
};
