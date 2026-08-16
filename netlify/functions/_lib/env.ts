import { z } from 'zod';

const schema = z.object({
  DATABASE_URL: z.string().min(1),

  TENANT_DATABASE_URL: z.string().min(1).optional(),

  SESSION_TOKEN_PEPPER: z
    .string()
    .min(32, 'SESSION_TOKEN_PEPPER debe tener mínimo 32 caracteres.'),

  SESSION_COOKIE_NAME: z
    .string()
    .min(1)
    .default('saas_session'),

  SESSION_TTL_HOURS: z.coerce
    .number()
    .int()
    .min(1)
    .max(168)
    .default(24),

  CRON_SECRET: z.string().min(24).optional(),

  HEALTHCHECK_TOKEN: z.string().min(24).optional(),

  NODE_ENV: z
    .enum(['development', 'test', 'production'])
    .default('development'),
});

const result = schema.safeParse(process.env);

if (!result.success) {
  console.error(
    '❌ ERROR EN VARIABLES DE ENTORNO:',
    result.error.flatten().fieldErrors
  );

  throw new Error(
    'Variables de entorno inválidas. Revisa el archivo .env.'
  );
}

export const serverEnv = result.data;