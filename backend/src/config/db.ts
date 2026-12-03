import { Pool, QueryResult, QueryResultRow } from 'pg';
import dotenv from 'dotenv';

dotenv.config();

const connectionString =
  process.env.DATABASE_URL ||
  'postgresql://dayflow_user:dayflow_secret_2026@localhost:5433/dayflow';

const isRemoteDatabase =
  !connectionString.includes('localhost') &&
  !connectionString.includes('127.0.0.1');

export const pool = new Pool({
  connectionString,
  ssl:
    isRemoteDatabase || connectionString.includes('sslmode=require')
      ? { rejectUnauthorized: false }
      : undefined,
  max: 20,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 15000,
});

pool.on('error', (err) => {
  console.error('[PostgreSQL] Unexpected idle client error:', err.message);
});

export async function query<T extends QueryResultRow = QueryResultRow>(
  text: string,
  params?: unknown[]
): Promise<QueryResult<T>> {
  return pool.query<T>(text, params);
}

export async function verifyDatabaseConnection(): Promise<boolean> {
  try {
    const res = await pool.query('SELECT NOW() AS now');
    console.log(`[PostgreSQL] Connected successfully at ${res.rows[0].now}`);
    return true;
  } catch (error) {
    console.error('[PostgreSQL] Connection failed:', (error as Error).message);
    return false;
  }
}
