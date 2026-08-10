import { z } from 'zod';

export const loginSchema = z
  .object({
    identifier: z.string().trim().min(1).optional(),
    password: z.string().min(1).optional(),
    user: z.string().trim().min(1).optional(),
    pass: z.string().min(1).optional(),
    hotelPublicId: z.string().uuid().optional(),
    scope: z.enum(['hotel', 'platform']).default('hotel'),
  })
  .transform((value, context) => {
    const identifier = value.identifier ?? value.user;
    const password = value.password ?? value.pass;

    if (!identifier) {
      context.addIssue({ code: 'custom', message: 'Usuario o correo requerido.', path: ['identifier'] });
      return z.NEVER;
    }
    if (!password) {
      context.addIssue({ code: 'custom', message: 'Contraseña requerida.', path: ['password'] });
      return z.NEVER;
    }

    return {
      identifier,
      password,
      hotelPublicId: value.hotelPublicId ?? null,
      scope: value.scope,
    };
  });

export type LoginInput = z.infer<typeof loginSchema>;
