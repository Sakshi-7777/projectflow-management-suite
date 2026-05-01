import pg from 'pg';
import { env } from './env.js';

export const isDatabaseConfigured = Boolean(env.DATABASE_URL);

export const pool = isDatabaseConfigured
  ? new pg.Pool({
    connectionString: env.DATABASE_URL,
    ssl: env.DATABASE_URL.includes('supabase.co') ? { rejectUnauthorized: false } : false,
    max: 10,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 10000
  })
  : null;

const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export async function connectDatabase(retries = 5) {
  if (!pool) {
    console.warn('DATABASE_URL is not configured; API routes that need persistence will return 503.');
    return;
  }

  for (let attempt = 1; attempt <= retries; attempt += 1) {
    try {
      await pool.query('select 1');
      return;
    } catch (error) {
      if (attempt === retries) throw error;
      await delay(Math.min(1000 * 2 ** attempt, 10000));
    }
  }
}

export async function query(text, params = []) {
  if (!pool) {
    const error = new Error('DATABASE_URL is not configured');
    error.statusCode = 503;
    throw error;
  }

  return pool.query(text, params);
}
