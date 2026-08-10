import type { ClientSummary, ClientsListQuery, ClientsListResponse } from '@saas/contracts';

const clients: ClientSummary[] = [
  {
    publicId: 'bd1977db-51af-4e16-827d-a646ab970a84',
    name: 'Hotel Árbol de Fuego',
    legalName: 'Árbol de Fuego, S.A. de C.V.',
    logoUrl: null,
    email: 'administracion@hotel.com',
    phone: '+503 2200-1000',
    countryCode: 'SV',
    city: 'Antiguo Cuscatlán',
    plan: { code: 'premium', name: 'Premium' },
    subscriptionStatus: 'active',
    roomsCount: 19,
    usersCount: 8,
    renewalDate: '2026-09-15T00:00:00.000Z',
    createdAt: '2026-04-01T14:30:00.000Z',
  },
  {
    publicId: 'de1dc888-10be-4c3f-a958-7ef3475ce477',
    name: 'Montaña Verde',
    legalName: 'Montaña Verde, S.A. de C.V.',
    logoUrl: null,
    email: 'admin@montanaverde.test',
    phone: null,
    countryCode: 'SV',
    city: 'Apaneca',
    plan: { code: 'advanced', name: 'Avanzado' },
    subscriptionStatus: 'trial',
    roomsCount: 12,
    usersCount: 4,
    renewalDate: '2026-08-25T00:00:00.000Z',
    createdAt: '2026-08-01T12:00:00.000Z',
  },
];

export async function getMockClients(query: ClientsListQuery): Promise<ClientsListResponse> {
  await new Promise((resolve) => setTimeout(resolve, 250));
  const search = query.search.toLocaleLowerCase('es');
  const filtered = clients.filter((client) => {
    const matchesSearch = !search || `${client.name} ${client.legalName} ${client.email ?? ''} ${client.city ?? ''}`.toLocaleLowerCase('es').includes(search);
    const matchesStatus = !query.status || client.subscriptionStatus === query.status;
    return matchesSearch && matchesStatus;
  });
  const start = (query.page - 1) * query.pageSize;
  const data = filtered.slice(start, start + query.pageSize);
  return {
    success: true,
    data,
    meta: {
      page: query.page,
      pageSize: query.pageSize,
      total: filtered.length,
      totalPages: Math.ceil(filtered.length / query.pageSize),
    },
  };
}
