import { clientsListResponseSchema, type ClientsListQuery, type ClientsListResponse } from '@saas/contracts';
import { env } from '@/app/config/env';
import { httpClient } from '@/shared/api/httpClient';
import { getMockClients } from './clients.mocks';

export async function getClients(query: ClientsListQuery): Promise<ClientsListResponse> {
  if (env.useMocks) return getMockClients(query);

  const params = new URLSearchParams({
    page: String(query.page),
    pageSize: String(query.pageSize),
    search: query.search,
  });
  if (query.status) params.set('status', query.status);

  const response = await httpClient<unknown>(`/admin-clients-list?${params}`);
  return clientsListResponseSchema.parse(response);
}
