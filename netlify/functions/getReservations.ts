import type { Config, Context } from '@netlify/functions';
import { requireHotelSession } from './_lib/auth';
import { withTenantTransaction } from './_lib/db';
import { handleError, json, methodNotAllowed } from './_lib/http';
import { reservationsListQuerySchema } from './_modules/reservations/reservations.schemas';
import { getReservations } from './_modules/reservations/reservations.service';

export default async (request: Request, context: Context) => {
  try {
    if (request.method !== 'GET') return methodNotAllowed(['GET']);
    const session = await requireHotelSession(request, [
      'admin',
      'hotel_admin',
      'receptionist',
      'recamarera',
      'housekeeping',
      'maintenance',
    ]);
    const url = new URL(request.url);
    const query = reservationsListQuerySchema.parse(Object.fromEntries(url.searchParams));
    return json(await withTenantTransaction(session.hotelId, () => getReservations(session, query)));
  } catch (error) {
    return handleError(error, context);
  }
};

export const config: Config = { path: '/api/getReservations' };
