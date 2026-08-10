import { z } from 'zod';

const dateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use el formato YYYY-MM-DD.');
const nullableText = z.string().trim().max(5000).optional().nullable();

export const reservationsListQuerySchema = z
  .object({
    from: dateSchema.optional(),
    to: dateSchema.optional(),
    branchPublicId: z.string().uuid().optional(),
    status: z
      .enum(['draft', 'preassigned', 'confirmed', 'checked_in', 'checked_out', 'cancelled', 'no_show'])
      .optional(),
    page: z.coerce.number().int().min(1).default(1),
    pageSize: z.coerce.number().int().min(1).max(200).default(100),
  })
  .superRefine((value, context) => {
    if (value.from && value.to && value.to <= value.from) {
      context.addIssue({ code: 'custom', message: 'to debe ser mayor que from.', path: ['to'] });
    }
  });

const guestInputSchema = z.object({
  firstName: z.string().trim().min(1).max(80),
  lastName: z.string().trim().max(80).optional().nullable(),
  email: z.string().trim().email().max(150).optional().nullable(),
  phone: z.string().trim().max(30).optional().nullable(),
  countryCode: z.string().trim().length(2).optional().nullable(),
  documentType: z.string().trim().max(30).optional().nullable(),
  documentNumber: z.string().trim().max(80).optional().nullable(),
});

export const saveReservationSchema = z
  .object({
    branchPublicId: z.string().uuid().optional(),
    roomPublicId: z.string().uuid().optional(),
    room_number: z.union([z.string(), z.number()]).optional(),
    ratePlanPublicId: z.string().uuid().optional(),
    rate_type: z.string().trim().max(100).optional().nullable(),
    rate: z.coerce.number().min(0),
    check_in: dateSchema,
    check_out: dateSchema,
    adults: z.coerce.number().int().min(1).max(30).optional(),
    children: z.coerce.number().int().min(0).max(30).default(0),
    guests: z.coerce.number().int().min(1).max(30).optional(),
    notes: nullableText,
    guest: guestInputSchema.optional(),
    guest_name: z.string().trim().min(1).max(160).optional(),
    phone: z.string().trim().max(30).optional().nullable(),
    email: z.string().trim().email().max(150).optional().nullable(),
    room_type: z.string().optional().nullable(),
    receptionist: z.string().optional().nullable(),
  })
  .superRefine((value, context) => {
    if (!value.roomPublicId && value.room_number === undefined) {
      context.addIssue({ code: 'custom', message: 'roomPublicId o room_number es requerido.', path: ['roomPublicId'] });
    }
    if (!value.guest && !value.guest_name) {
      context.addIssue({ code: 'custom', message: 'Los datos del huésped son requeridos.', path: ['guest'] });
    }
    if (value.check_out <= value.check_in) {
      context.addIssue({ code: 'custom', message: 'La salida debe ser posterior a la entrada.', path: ['check_out'] });
    }
  })
  .transform((value) => {
    const legacyName = value.guest_name?.trim();
    const guest =
      value.guest ??
      ({
        firstName: legacyName ?? '',
        lastName: null,
        email: value.email ?? null,
        phone: value.phone ?? null,
        countryCode: null,
        documentType: null,
        documentNumber: null,
      } as const);

    return {
      branchPublicId: value.branchPublicId ?? null,
      roomPublicId: value.roomPublicId ?? null,
      roomNumber: value.room_number === undefined ? null : String(value.room_number).trim(),
      ratePlanPublicId: value.ratePlanPublicId ?? null,
      ratePlanLegacyName: value.rate_type ?? null,
      nightlyRate: value.rate,
      checkIn: value.check_in,
      checkOut: value.check_out,
      adults: value.adults ?? value.guests ?? 1,
      children: value.children,
      notes: value.notes ?? null,
      guest,
    };
  });

export const updateReservationSchema = z
  .object({
    reservationPublicId: z.string().uuid().optional(),
    reservationRoomPublicId: z.string().uuid().optional(),
    roomAssignmentPublicId: z.string().uuid().optional(),
    public_id: z.string().uuid().optional(),
    branchPublicId: z.string().uuid().optional(),
    roomPublicId: z.string().uuid().optional(),
    room_number: z.union([z.string(), z.number()]).optional(),
    original_room_number: z.union([z.string(), z.number()]).optional(),
    original_check_in: dateSchema.optional(),
    ratePlanPublicId: z.string().uuid().optional(),
    rate_type: z.string().trim().max(100).optional().nullable(),
    rate: z.coerce.number().min(0).optional(),
    check_in: dateSchema.optional(),
    check_out: dateSchema.optional(),
    adults: z.coerce.number().int().min(1).max(30).optional(),
    children: z.coerce.number().int().min(0).max(30).optional(),
    guests: z.coerce.number().int().min(1).max(30).optional(),
    notes: nullableText,
    status: z.string().trim().max(30).optional(),
    guest: guestInputSchema.partial().optional(),
    guest_name: z.string().trim().min(1).max(160).optional(),
    phone: z.string().trim().max(30).optional().nullable(),
    email: z.string().trim().email().max(150).optional().nullable(),
    room_type: z.string().optional().nullable(),
    receptionist: z.string().optional().nullable(),
  })
  .superRefine((value, context) => {
    const publicId =
      value.reservationRoomPublicId ??
      value.roomAssignmentPublicId ??
      value.reservationPublicId ??
      value.public_id;
    if (!publicId && (!value.original_room_number || !value.original_check_in)) {
      context.addIssue({
        code: 'custom',
        message: 'reservationPublicId o la referencia antigua de habitación/fecha es requerida.',
        path: ['reservationPublicId'],
      });
    }
    if (value.check_in && value.check_out && value.check_out <= value.check_in) {
      context.addIssue({ code: 'custom', message: 'La salida debe ser posterior a la entrada.', path: ['check_out'] });
    }
  })
  .transform((value) => ({
    reservationPublicId: value.reservationPublicId ?? value.public_id ?? null,
    reservationRoomPublicId: value.reservationRoomPublicId ?? value.roomAssignmentPublicId ?? null,
    legacyRoomNumber:
      value.original_room_number === undefined ? null : String(value.original_room_number).trim(),
    legacyCheckIn: value.original_check_in ?? null,
    branchPublicId: value.branchPublicId ?? null,
    roomPublicId: value.roomPublicId ?? null,
    roomNumber: value.room_number === undefined ? null : String(value.room_number).trim(),
    ratePlanPublicId: value.ratePlanPublicId ?? null,
    ratePlanLegacyName: value.rate_type ?? null,
    nightlyRate: value.rate ?? null,
    checkIn: value.check_in ?? null,
    checkOut: value.check_out ?? null,
    adults: value.adults ?? value.guests ?? null,
    children: value.children ?? null,
    notes: value.notes === undefined ? undefined : value.notes,
    status: value.status ?? null,
    guest: value.guest ?? null,
    legacyGuestName: value.guest_name ?? null,
    legacyPhone: value.phone === undefined ? undefined : value.phone,
    legacyEmail: value.email === undefined ? undefined : value.email,
  }));

export const deleteReservationSchema = z
  .object({
    reservationPublicId: z.string().uuid().optional(),
    public_id: z.string().uuid().optional(),
    room_number: z.union([z.string(), z.number()]).optional(),
    date: dateSchema.optional(),
    check_in: dateSchema.optional(),
    reason: z.string().trim().max(500).default('Cancelada por un usuario autorizado.'),
  })
  .superRefine((value, context) => {
    if (!(value.reservationPublicId ?? value.public_id) && (!value.room_number || !(value.date ?? value.check_in))) {
      context.addIssue({
        code: 'custom',
        message: 'reservationPublicId o room_number con check_in es requerido.',
        path: ['reservationPublicId'],
      });
    }
  })
  .transform((value) => ({
    reservationPublicId: value.reservationPublicId ?? value.public_id ?? null,
    legacyRoomNumber: value.room_number === undefined ? null : String(value.room_number).trim(),
    legacyCheckIn: value.date ?? value.check_in ?? null,
    reason: value.reason,
  }));

export type ReservationsListQuery = z.infer<typeof reservationsListQuerySchema>;
export type SaveReservationInput = z.infer<typeof saveReservationSchema>;
export type UpdateReservationInput = z.infer<typeof updateReservationSchema>;
export type DeleteReservationInput = z.infer<typeof deleteReservationSchema>;
