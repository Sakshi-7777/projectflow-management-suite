import dotenv from 'dotenv';
import crypto from 'node:crypto';
import { z } from 'zod';

dotenv.config();

const fallbackJwtSecret = crypto
  .createHash('sha256')
  .update(`projectflow:${process.env.RAILWAY_SERVICE_ID || 'local'}:${process.env.NODE_ENV || 'development'}`)
  .digest('hex');

const schema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.coerce.number().default(8080),
  DATABASE_URL: z.string().min(1).optional(),
  JWT_SECRET: z.string().min(32).default(fallbackJwtSecret),
  JWT_EXPIRES_IN: z.string().default('7d'),
  CORS_ORIGIN: z.string().default(''),
  SUPABASE_URL: z.string().url().optional(),
  SUPABASE_PUBLISHABLE_KEY: z.string().optional(),
  ADMIN_REGISTRATION_KEY: z.string().optional()
});

export const env = schema.parse(process.env);
