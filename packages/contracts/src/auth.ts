import { z } from 'zod';

export const hotelSelectionSchema = z.object({
  publicId: z.string().uuid(),
  name: z.string(),
  roles: z.array(z.string()),
  subscriptionStatus: z.string().nullable(),
});

export const loginSuccessSchema = z.object({
  success: z.literal(true),
  user: z.object({
    publicId: z.string().uuid(),
    username: z.string(),
    fullName: z.string(),
    email: z.string().nullable(),
  }),
  scope: z.enum(['hotel', 'platform']),
  hotel: z
    .object({
      publicId: z.string().uuid(),
      name: z.string(),
      roles: z.array(z.string()),
      subscriptionStatus: z.string().nullable(),
    })
    .nullable(),
  platformRoles: z.array(z.string()),
});

export const loginSelectionRequiredSchema = z.object({
  success: z.literal(false),
  requiresHotelSelection: z.literal(true),
  hotels: z.array(hotelSelectionSchema),
});

export const loginResponseSchema = z.union([
  loginSuccessSchema,
  loginSelectionRequiredSchema,
]);

export const hotelSessionSchema = z.object({
  success: z.literal(true),
  user: z.object({
    publicId: z.string().uuid(),
    username: z.string(),
    fullName: z.string(),
  }),
  hotel: z.object({
    publicId: z.string().uuid(),
    name: z.string(),
    timezone: z.string(),
    subscriptionStatus: z.string().nullable(),
  }),
  roles: z.array(z.string()),
  capabilities: z.object({
    canViewReservations: z.boolean(),
    canCreateReservations: z.boolean(),
    canEditReservations: z.boolean(),
    canCancelReservations: z.boolean(),
    canMoveReservations: z.boolean(),
    canExportReports: z.boolean(),
    canManageUsers: z.boolean(),
  }),
});

export type LoginResponse = z.infer<typeof loginResponseSchema>;
export type HotelSessionResponse = z.infer<typeof hotelSessionSchema>;
