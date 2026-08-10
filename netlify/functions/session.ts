import type { Config, Context } from '@netlify/functions';
import { requireHotelSession } from './_lib/auth';
import { handleError, json, methodNotAllowed } from './_lib/http';
import { getHotelCapabilities } from './_modules/auth/capabilities';

export default async (request: Request, context: Context) => {
  try {
    if (request.method !== 'GET') return methodNotAllowed(['GET']);
    const session = await requireHotelSession(request, []);

    return json({
      success: true,
      user: {
        publicId: session.userPublicId,
        username: session.username,
        fullName: session.fullName,
      },
      hotel: {
        publicId: session.hotelPublicId,
        name: session.hotelName,
        timezone: session.hotelTimezone,
        subscriptionStatus: session.subscriptionStatus,
      },
      roles: session.roles,
      capabilities: getHotelCapabilities(session.roles),
    });
  } catch (error) {
    return handleError(error, context);
  }
};

export const config: Config = { path: '/api/session' };
