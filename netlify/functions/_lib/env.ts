import { z } from 'zod';

const schema = z.object({
  DATABASE_URL: z.string().min(1),
  TENANT_DATABASE_URL: z.string().min(1).optional(),
  SESSION_TOKEN_PEPPER: z.string().min(32),
  SESSION_COOKIE_NAME: z.string().min(1).default('saas_session'),
  SESSION_TTL_HOURS: z.coerce.number().int().min(1).max(168).default(24),
  CRON_SECRET: z.string().min(24).optional(),
  HEALTHCHECK_TOKEN: z.string().min(24).optional(),
  NODE_ENV: z.enum(['development', 'test', 'production']).default('production'),
});

export const serverEnv = schema.parse(process.env);
