import type { HotelSession } from '../../_lib/auth';
import { findHotelUsers } from './users.repository';

export async function listHotelUsers(session: HotelSession, roleCodes: string[] | null = null) {
  const rows = await findHotelUsers(session, roleCodes);
  return rows.map((row) => ({
    id: row.public_id,
    publicId: row.public_id,
    username: row.username,
    fullName: row.full_name,
    status: row.membership_status,
    globalStatus: row.global_status,
    roles: row.roles,
    role: row.roles[0] ?? null,
    createdAt: new Date(row.created_at).toISOString(),
  }));
}
