import type { Config, Context } from '@netlify/functions';
import { requireHotelSession } from './_lib/auth';
import { withTenantTransaction } from './_lib/db';
import { handleError, json, methodNotAllowed } from './_lib/http';
import { deleteReservationSchema } from './_modules/reservations/reservations.schemas';
import { deleteReservation } from './_modules/reservations/reservations.service';

export default async (request: Request, context: Context) => {
  try {
    if (!['POST', 'DELETE'].includes(request.method)) return methodNotAllowed(['POST', 'DELETE']);
    const session = await requireHotelSession(request, ['admin', 'hotel_admin', 'receptionist']);
    const input = deleteReservationSchema.parse(await request.json());
    return json(await withTenantTransaction(session.hotelId, () => deleteReservation(session, input)));
  } catch (error) {
    return handleError(error, context);
  }
};

export const config: Config = { path: '/api/deleteReservation' };
