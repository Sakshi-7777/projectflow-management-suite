import { Router } from 'express';
import { listUsers } from '../controllers/userController.js';
import { authenticate, authorize } from '../middleware/auth.js';

export const userRoutes = Router();

userRoutes.get('/', authenticate, authorize('admin'), listUsers);
