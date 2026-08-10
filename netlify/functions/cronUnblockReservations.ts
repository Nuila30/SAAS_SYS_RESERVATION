import type { Config, Context } from '@netlify/functions';
import { requireCronSecret } from './_lib/auth';
import { handleError, json, methodNotAllowed } from './_lib/http';
import { releaseFinishedRooms } from './_modules/jobs/reservation-jobs.service';

export default async (request: Request, context: Context) => {
  try {
    if (request.method !== 'POST') return methodNotAllowed(['POST']);
    requireCronSecret(request);
    const rooms = await releaseFinishedRooms();
    return json({
      success: true,
      message: 'Habitaciones finalizadas enviadas a limpieza.',
      updated: rooms.length,
      rooms,
    });
  } catch (error) {
    return handleError(error, context);
  }
};

export const config: Config = { path: '/api/cronUnblockReservations' };
