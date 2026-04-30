import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { query } from '../config/database.js';
import { AppError } from '../utils/appError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { toUser } from '../utils/records.js';

export const authenticate = asyncHandler(async (req, res, next) => {
  const header = req.headers.authorization;
  const token = header?.startsWith('Bearer ') ? header.slice(7) : null;

  if (!token) throw new AppError('Authentication required', 401);

  const payload = jwt.verify(token, env.JWT_SECRET);
  const result = await query('select id, name, email, role, created_at, updated_at from users where id = $1', [payload.sub]);
  const user = toUser(result.rows[0]);

  if (!user) throw new AppError('Authentication required', 401);

  req.user = user;
  return next();
});

export const authorize = (...roles) => (req, res, next) => {
  if (!roles.includes(req.user.role)) return next(new AppError('Forbidden', 403));
  return next();
};
