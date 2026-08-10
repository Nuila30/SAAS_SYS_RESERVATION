import { useQuery } from '@tanstack/react-query';
import type { ClientsListQuery } from '@saas/contracts';
import { getClients } from '../api/clients.api';
import { clientsKeys } from '../api/clients.keys';

export function useClients(query: ClientsListQuery) {
  return useQuery({
    queryKey: clientsKeys.list(query),
    queryFn: () => getClients(query),
    placeholderData: (previousData) => previousData,
  });
}
