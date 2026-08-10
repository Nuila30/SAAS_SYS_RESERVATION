import { useQuery } from '@tanstack/react-query';
import { getHotelBootstrap } from '../api/hotel.api';
export const hotelBootstrapKey = ['hotel-bootstrap'];
export function useHotelBootstrap() {
    return useQuery({
        queryKey: hotelBootstrapKey,
        queryFn: getHotelBootstrap,
        staleTime: 5 * 60_000,
    });
}
