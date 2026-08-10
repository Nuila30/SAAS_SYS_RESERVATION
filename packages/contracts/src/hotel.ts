import { z } from 'zod';

export const hotelBranchSchema = z.object({
  publicId: z.string().uuid(),
  code: z.string(),
  name: z.string(),
  city: z.string().nullable(),
  timezone: z.string(),
});

export const roomTypeSchema = z.object({
  publicId: z.string().uuid(),
  code: z.string(),
  name: z.string(),
  maxAdults: z.number().int().nonnegative(),
  maxChildren: z.number().int().nonnegative(),
  maxOccupancy: z.number().int().positive(),
  basePrice: z.number().nonnegative(),
});

export const hotelRoomSchema = z.object({
  publicId: z.string().uuid(),
  branchPublicId: z.string().uuid(),
  roomTypePublicId: z.string().uuid(),
  number: z.string(),
  floor: z.string().nullable(),
  status: z.enum(['vacant', 'occupied', 'cleaning', 'maintenance', 'out_of_service']),
  isActive: z.boolean(),
  type: roomTypeSchema,
});

export const ratePlanSchema = z.object({
  publicId: z.string().uuid(),
  code: z.string(),
  name: z.string(),
  currencyCode: z.string(),
  refundable: z.boolean(),
  includesBreakfast: z.boolean(),
});

export const rateRuleSchema = z.object({
  ratePlanPublicId: z.string().uuid(),
  roomTypePublicId: z.string().uuid(),
  pricePerNight: z.number().nonnegative(),
  minNights: z.number().int().positive(),
  maxNights: z.number().int().positive().nullable(),
  minGuests: z.number().int().nonnegative(),
  maxGuests: z.number().int().nonnegative().nullable(),
  validFrom: z.string().nullable(),
  validTo: z.string().nullable(),
  weekdays: z.array(z.number().int().min(0).max(6)),
});

export const hotelBootstrapSchema = z.object({
  success: z.literal(true),
  hotel: z.object({
    publicId: z.string().uuid(),
    name: z.string(),
    legalName: z.string(),
    timezone: z.string(),
    currencyCode: z.string(),
    locale: z.string(),
    defaultCheckIn: z.string(),
    defaultCheckOut: z.string(),
  }),
  branding: z.object({
    displayName: z.string(),
    logoUrl: z.string().url().nullable(),
    logoAltText: z.string().nullable(),
    primaryColor: z.string().nullable(),
    secondaryColor: z.string().nullable(),
    reportFooterText: z.string().nullable(),
  }),
  branches: z.array(hotelBranchSchema),
  rooms: z.array(hotelRoomSchema),
  ratePlans: z.array(ratePlanSchema),
  rateRules: z.array(rateRuleSchema),
});

export type HotelBootstrap = z.infer<typeof hotelBootstrapSchema>;
export type HotelRoom = z.infer<typeof hotelRoomSchema>;
export type RatePlan = z.infer<typeof ratePlanSchema>;
export type RateRule = z.infer<typeof rateRuleSchema>;
