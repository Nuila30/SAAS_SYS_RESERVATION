import { hotelBootstrapSchema, type HotelBootstrap } from '@saas/contracts';
import { httpClient } from '@/shared/api/httpClient';

export async function getHotelBootstrap(): Promise<HotelBootstrap> {
  const response = await httpClient<unknown>('/hotel-bootstrap');
  return hotelBootstrapSchema.parse(response);
}
