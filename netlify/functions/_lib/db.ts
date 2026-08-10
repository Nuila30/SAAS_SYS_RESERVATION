import { AsyncLocalStorage } from 'node:async_hooks';
import { Pool, type PoolClient, type QueryResultRow } from 'pg';
import { serverEnv } from './env';

const commonPoolOptions = {
  max: 5,
  idleTimeoutMillis: 20_000,
  connectionTimeoutMillis: 10_000,
  allowExitOnIdle: true,
  ssl: { rejectUnauthorized: false },
} as const;

// Servicio: autenticación, administración global y tareas programadas.
const servicePool = new Pool({
  ...commonPoolOptions,
  connectionString: serverEnv.DATABASE_URL,
});

// Tenant: recomendado usar un rol sin BYPASSRLS ni propiedad de tablas.
const tenantPool = new Pool({
  ...commonPoolOptions,
  connectionString: serverEnv.TENANT_DATABASE_URL ?? serverEnv.DATABASE_URL,
});

const transactionStorage = new AsyncLocalStorage<PoolClient>();

function buildParameterizedQuery(strings: TemplateStringsArray, values: unknown[]) {
  let text = strings[0] ?? '';
  for (let index = 0; index < values.length; index += 1) {
    text += `$${index + 1}${strings[index + 1] ?? ''}`;
  }
  return { text, values };
}

export async function sql<T extends QueryResultRow = QueryResultRow>(
  strings: TemplateStringsArray,
  ...values: unknown[]
): Promise<T[]> {
  const query = buildParameterizedQuery(strings, values);
  const activeClient = transactionStorage.getStore();
  const result = activeClient
    ? await activeClient.query<T>(query.text, query.values)
    : await servicePool.query<T>(query.text, query.values);
  return result.rows;
}

export async function withTenantTransaction<T>(hotelId: string, operation: () => Promise<T>): Promise<T> {
  const client = await tenantPool.connect();
  try {
    await client.query('BEGIN');
    await client.query("SELECT set_config('app.hotel_id', $1, true)", [hotelId]);
    const result = await transactionStorage.run(client, operation);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK').catch(() => undefined);
    throw error;
  } finally {
    client.release();
  }
}

export async function withServiceTransaction<T>(operation: () => Promise<T>): Promise<T> {
  const client = await servicePool.connect();
  try {
    await client.query('BEGIN');
    const result = await transactionStorage.run(client, operation);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK').catch(() => undefined);
    throw error;
  } finally {
    client.release();
  }
}
