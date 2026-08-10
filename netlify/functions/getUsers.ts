import type { Config, Context } from '@netlify/functions';
import { requireHotelSession } from './_lib/auth';
import { withTenantTransaction } from './_lib/db';
import { handleError, json, methodNotAllowed } from './_lib/http';
import { listHotelUsers } from './_modules/users/users.service';

export default async (request: Request, context: Context) => {
  try {
    if (request.method !== 'GET') return methodNotAllowed(['GET']);
    const session = await requireHotelSession(request, ['admin', 'hotel_admin']);
    const users = await withTenantTransaction(session.hotelId, () => listHotelUsers(session));
    return json({ success: true, users });
  } catch (error) {
    return handleError(error, context);
  }
};

export const config: Config = { path: '/api/getUsers' };
