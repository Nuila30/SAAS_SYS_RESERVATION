import { z } from 'zod';

export const clientStatusSchema = z.enum([
  'trial',
  'active',
  'past_due',
  'suspended',
  'cancelled',
  'expired',
]);

export const clientSummarySchema = z.object({
  publicId: z.uuid(),
  name: z.string(),
  legalName: z.string(),
  logoUrl: z.url().nullable(),
  email: z.email().nullable(),
  phone: z.string().nullable(),
  countryCode: z.string().length(2),
  city: z.string().nullable(),
  plan: z.object({
    code: z.string(),
    name: z.string(),
  }).nullable(),
  subscriptionStatus: clientStatusSchema.nullable(),
  roomsCount: z.number().int().nonnegative(),
  usersCount: z.number().int().nonnegative(),
  renewalDate: z.iso.datetime().nullable(),
  createdAt: z.iso.datetime(),
});

export const clientsListQuerySchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  pageSize: z.coerce.number().int().min(10).max(100).default(20),
  search: z.string().trim().max(120).default(''),
  status: clientStatusSchema.optional(),
});

export const clientsListResponseSchema = z.object({
  success: z.literal(true),
  data: z.array(clientSummarySchema),
  meta: z.object({
    page: z.number().int().positive(),
    pageSize: z.number().int().positive(),
    total: z.number().int().nonnegative(),
    totalPages: z.number().int().nonnegative(),
  }),
});

export type ClientStatus = z.infer<typeof clientStatusSchema>;
export type ClientSummary = z.infer<typeof clientSummarySchema>;
export type ClientsListQuery = z.infer<typeof clientsListQuerySchema>;
export type ClientsListResponse = z.infer<typeof clientsListResponseSchema>;
