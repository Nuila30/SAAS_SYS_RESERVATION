import type { Config, Context } from '@netlify/functions';
import { requireCronSecret } from './_lib/auth';
import { handleError, json, methodNotAllowed } from './_lib/http';
import { syncOccupiedRooms } from './_modules/jobs/reservation-jobs.service';

export default async (request: Request, context: Context) => {
  try {
    if (request.method !== 'POST') return methodNotAllowed(['POST']);
    requireCronSecret(request);
    const rooms = await syncOccupiedRooms();
    return json({
      success: true,
      message: 'Estados físicos de habitaciones ocupadas sincronizados.',
      updated: rooms.length,
      rooms,
    });
  } catch (error) {
    return handleError(error, context);
  }
};

export const config: Config = { path: '/api/cronBlockReservations' };
