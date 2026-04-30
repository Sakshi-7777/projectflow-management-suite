import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { env } from '../config/env.js';
import { query } from '../config/database.js';
import { AppError } from '../utils/appError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { toUser } from '../utils/records.js';
import { signToken } from '../utils/tokens.js';

export const signupSchema = z.object({
  body: z.object({
    name: z.string().trim().min(2).max(80),
    email: z.string().trim().email().max(160),
    password: z.string().min(8).max(128),
    role: z.enum(['admin', 'member']).default('member'),
    adminRegistrationKey: z.string().optional()
  })
});

export const loginSchema = z.object({
  body: z.object({
    email: z.string().trim().email().max(160),
    password: z.string().min(1).max(128)
  })
});

const authResponse = (user) => ({
  token: signToken(user),
  user
});

export const signup = asyncHandler(async (req, res) => {
  const { name, email, password, role, adminRegistrationKey } = req.validated.body;
  const count = await query('select count(*)::int as count from users');

  if (role === 'admin' && count.rows[0].count > 0 && (!env.ADMIN_REGISTRATION_KEY || adminRegistrationKey !== env.ADMIN_REGISTRATION_KEY)) {
    throw new AppError('Admin registration is restricted', 403);
  }

  const passwordHash = await bcrypt.hash(password, 12);
  const result = await query(
    `insert into users (name, email, password_hash, role)
     values ($1, lower($2), $3, $4)
     returning id, name, email, role, created_at, updated_at`,
    [name, email, passwordHash, role]
  );
  const user = toUser(result.rows[0]);

  res.status(201).json(authResponse(user));
});

export const login = asyncHandler(async (req, res) => {
  const { email, password } = req.validated.body;
  const result = await query('select * from users where email = lower($1)', [email]);
  const row = result.rows[0];

  if (!row || !(await bcrypt.compare(password, row.password_hash))) {
    throw new AppError('Invalid email or password', 401);
  }

  res.json(authResponse(toUser(row)));
});

export const me = asyncHandler(async (req, res) => {
  res.json({ user: req.user });
});
