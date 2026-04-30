import { query } from '../config/database.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { toUser } from '../utils/records.js';

export const listUsers = asyncHandler(async (req, res) => {
  const result = await query('select id, name, email, role, created_at, updated_at from users order by name asc');
  res.json({ users: result.rows.map(toUser) });
});
