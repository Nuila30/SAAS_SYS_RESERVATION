import type { Config, Context } from '@netlify/functions';
import { requireHotelSession } from './_lib/auth';
import { withTenantTransaction } from './_lib/db';
import { handleError, json, methodNotAllowed } from './_lib/http';
import { saveReservationSchema } from './_modules/reservations/reservations.schemas';
import { saveReservation } from './_modules/reservations/reservations.service';

export default async (request: Request, context: Context) => {
  try {
    if (request.method !== 'POST') return methodNotAllowed(['POST']);
    const session = await requireHotelSession(request, ['admin', 'hotel_admin', 'receptionist']);
    const input = saveReservationSchema.parse(await request.json());
    return json(await withTenantTransaction(session.hotelId, () => saveReservation(session, input)), 201);
  } catch (error) {
    return handleError(error, context);
  }
};

export const config: Config = { path: '/api/saveReservation' };
