import { clientSummarySchema, type ClientsListQuery, type ClientsListResponse } from '@saas/contracts';
import { findClients } from './clients.repository';

const toIso = (value: string | Date) => new Date(value).toISOString();

export async function listClients(query: ClientsListQuery): Promise<ClientsListResponse> {
  const { rows, total } = await findClients(query);
  const data = rows.map((row) => clientSummarySchema.parse({
    publicId: row.public_id,
    name: row.trade_name,
    legalName: row.legal_name,
    logoUrl: row.logo_url,
    email: row.email,
    phone: row.phone,
    countryCode: row.country_code,
    city: row.city,
    plan: row.plan_code && row.plan_name ? { code: row.plan_code, name: row.plan_name } : null,
    subscriptionStatus: row.subscription_status,
    roomsCount: row.rooms_count,
    usersCount: row.users_count,
    renewalDate: row.renewal_date ? toIso(row.renewal_date) : null,
    createdAt: toIso(row.created_at),
  }));

  return {
    success: true,
    data,
    meta: {
      page: query.page,
      pageSize: query.pageSize,
      total,
      totalPages: Math.ceil(total / query.pageSize),
    },
  };
}
