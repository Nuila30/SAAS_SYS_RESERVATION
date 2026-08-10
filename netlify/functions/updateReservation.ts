import type { Config, Context } from '@netlify/functions';
import { requireHotelSession } from './_lib/auth';
import { withTenantTransaction } from './_lib/db';
import { handleError, json, methodNotAllowed } from './_lib/http';
import { updateReservationSchema } from './_modules/reservations/reservations.schemas';
import { updateReservation } from './_modules/reservations/reservations.service';

export default async (request: Request, context: Context) => {
  try {
    if (!['POST', 'PATCH'].includes(request.method)) return methodNotAllowed(['POST', 'PATCH']);
    const session = await requireHotelSession(request, ['admin', 'hotel_admin', 'receptionist']);
    const input = updateReservationSchema.parse(await request.json());
    return json(await withTenantTransaction(session.hotelId, () => updateReservation(session, input)));
  } catch (error) {
    return handleError(error, context);
  }
};

export const config: Config = { path: '/api/updateReservation' };
