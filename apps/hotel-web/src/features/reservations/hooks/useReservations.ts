import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  cancelReservation,
  createReservation,
  getReservationsWindow,
  moveReservation,
  updateReservation,
  type ReservationRangeQuery,
} from '../api/reservations.api';
import { reservationsKeys } from '../api/reservations.keys';

export function useReservations(query: ReservationRangeQuery) {
  return useQuery({
    queryKey: reservationsKeys.window(query),
    queryFn: () => getReservationsWindow(query),
    placeholderData: (previous) => previous,
  });
}

export function useReservationMutations() {
  const queryClient = useQueryClient();
  const invalidate = () => queryClient.invalidateQueries({ queryKey: reservationsKeys.all });

  return {
    create: useMutation({ mutationFn: createReservation, onSuccess: invalidate }),
    update: useMutation({ mutationFn: updateReservation, onSuccess: invalidate }),
    move: useMutation({ mutationFn: moveReservation, onSuccess: invalidate }),
    cancel: useMutation({ mutationFn: cancelReservation, onSuccess: invalidate }),
  };
}
