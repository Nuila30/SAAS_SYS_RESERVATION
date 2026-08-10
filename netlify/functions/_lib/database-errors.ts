export interface DatabaseErrorLike {
  code?: string;
  constraint?: string;
  detail?: string;
}

export function getDatabaseError(error: unknown): DatabaseErrorLike {
  if (typeof error !== 'object' || error === null) return {};
  const record = error as Record<string, unknown>;
  const result: DatabaseErrorLike = {};
  if (typeof record.code === 'string') result.code = record.code;
  if (typeof record.constraint === 'string') result.constraint = record.constraint;
  if (typeof record.detail === 'string') result.detail = record.detail;
  return result;
}
