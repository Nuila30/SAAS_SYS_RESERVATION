import type { Config, Context } from '@netlify/functions';
import { requireHotelSession } from './_lib/auth';
import { withTenantTransaction } from './_lib/db';
import { handleError, json, methodNotAllowed } from './_lib/http';
import { getHotelBootstrap } from './_modules/hotel/hotel-bootstrap.service';

export default async (request: Request, context: Context) => {
  try {
    if (request.method !== 'GET') return methodNotAllowed(['GET']);
    const session = await requireHotelSession(request, []);
    return json(
      await withTenantTransaction(session.hotelId, () => getHotelBootstrap(session)),
    );
  } catch (error) {
    return handleError(error, context);
  }
};

export const config: Config = { path: '/api/hotel-bootstrap' };
