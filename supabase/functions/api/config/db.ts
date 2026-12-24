import postgres from 'postgres';
import { getEnv } from './env.ts';

export type SqlClient = postgres.Sql<Record<string, unknown>>;
export type DbClient = SqlClient | postgres.TransactionSql<Record<string, unknown>>;

let cachedSql: SqlClient | null = null;

export function getSql(): SqlClient {
  if (cachedSql) return cachedSql;
  const env = getEnv();
  const isLocal = env.DATABASE_URL.includes('localhost') || env.DATABASE_URL.includes('127.0.0.1');

  cachedSql = postgres(env.DATABASE_URL, {
    // Required for Supavisor / PgBouncer transaction poolers
    prepare: false,
    max: 3,
    idle_timeout: 20,
    connect_timeout: 15,
    ssl: isLocal ? false : 'require',
  });

  return cachedSql;
}

export function newId(): string {
  return crypto.randomUUID();
}

export function toIso(value: Date | string | null | undefined): string {
  if (!value) return new Date(0).toISOString();
  if (value instanceof Date) return value.toISOString();
  // Postgres TIMESTAMP(3) without timezone stores UTC timestamps
  const str = String(value);
  if (str.endsWith('Z') || /[+-]\d{2}:\d{2}$/.test(str)) {
    return new Date(str).toISOString();
  }
  return new Date(`${str.replace(' ', 'T')}Z`).toISOString();
}

export function toDate(value: Date | string | null | undefined): Date | null {
  if (!value) return null;
  if (value instanceof Date) return value;
  const str = String(value);
  if (str.endsWith('Z') || /[+-]\d{2}:\d{2}$/.test(str)) {
    return new Date(str);
  }
  return new Date(`${str.replace(' ', 'T')}Z`);
}

export function isPgUniqueViolation(err: unknown): boolean {
  return Boolean(err && typeof err === 'object' && (err as { code?: string }).code === '23505');
}

export function isPgNotFoundOrFk(err: unknown): string | null {
  if (!err || typeof err !== 'object') return null;
  const code = (err as { code?: string }).code;
  return typeof code === 'string' ? code : null;
}
