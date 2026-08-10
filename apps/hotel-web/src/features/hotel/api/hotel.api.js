import { hotelBootstrapSchema } from '@saas/contracts';
import { httpClient } from '@/shared/api/httpClient';
export async function getHotelBootstrap() {
    const response = await httpClient('/hotel-bootstrap');
    return hotelBootstrapSchema.parse(response);
}
