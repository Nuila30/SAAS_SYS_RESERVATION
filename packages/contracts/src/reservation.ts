import { z } from 'zod';

export const reservationStatusSchema = z.enum([
  'draft',
  'preassigned',
  'confirmed',
  'checked_in',
  'checked_out',
  'cancelled',
  'no_show',
]);

export const calendarReservationSchema = z.object({
  publicId: z.string().uuid(),
  reservationRoomPublicId: z.string().uuid(),
  confirmationCode: z.string(),
  branch: z.object({ publicId: z.string().uuid(), name: z.string() }),
  room: z.object({
    publicId: z.string().uuid(),
    number: z.string(),
    type: z.string(),
  }),
  guest: z.object({
    publicId: z.string().uuid().nullable(),
    firstName: z.string().nullable(),
    lastName: z.string().nullable(),
    name: z.string().nullable(),
    phone: z.string().nullable(),
    email: z.string().nullable(),
  }),
  checkIn: z.string(),
  checkOut: z.string(),
  adults: z.number().int().nonnegative(),
  children: z.number().int().nonnegative(),
  guests: z.number().int().nonnegative(),
  nightlyRate: z.number().nonnegative(),
  totalAmount: z.number().nonnegative(),
  ratePlan: z.string().nullable(),
  status: z.string(),
  reservationStatus: reservationStatusSchema,
  roomReservationStatus: z.string(),
  notes: z.string().nullable(),
  bookedBy: z.string().nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export const reservationsListResponseSchema = z.object({
  success: z.literal(true),
  reservations: z.array(calendarReservationSchema),
  meta: z.object({
    page: z.number().int().positive(),
    pageSize: z.number().int().positive(),
    total: z.number().int().nonnegative(),
    totalPages: z.number().int().nonnegative(),
  }),
});

export const reservationWriteResponseSchema = z.object({
  success: z.literal(true),
  reservation: z.object({
    publicId: z.string(),
    reservationRoomPublicId: z.string(),
    confirmationCode: z.string(),
    roomNumber: z.string(),
    guestName: z.string(),
    checkIn: z.string(),
    checkOut: z.string(),
    status: z.string(),
  }),
});

export interface ReservationFormInput {
  reservationPublicId?: string | undefined;
  reservationRoomPublicId?: string | undefined;
  roomPublicId: string;
  ratePlanPublicId: string | null;
  guestName: string;
  phone: string | null;
  email: string | null;
  checkIn: string;
  checkOut: string;
  adults: number;
  children: number;
  nightlyRate: number;
  notes: string | null;
  status?: string | undefined;
}

export type CalendarReservation = z.infer<typeof calendarReservationSchema>;
export type ReservationsListResponse = z.infer<typeof reservationsListResponseSchema>;
