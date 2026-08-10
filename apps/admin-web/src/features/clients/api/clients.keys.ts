import type { ClientsListQuery } from '@saas/contracts';

export const clientsKeys = {
  all: ['clients'] as const,
  lists: () => [...clientsKeys.all, 'list'] as const,
  list: (query: ClientsListQuery) => [...clientsKeys.lists(), query] as const,
  details: () => [...clientsKeys.all, 'detail'] as const,
  detail: (publicId: string) => [...clientsKeys.details(), publicId] as const,
};
