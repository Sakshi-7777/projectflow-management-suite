import { Router } from 'express';
import {
  createTask,
  createTaskSchema,
  listTasks,
  removeTask,
  taskIdSchema,
  updateTask,
  updateTaskSchema
} from '../controllers/taskController.js';
import { authenticate } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';

export const taskRoutes = Router();

taskRoutes.use(authenticate);
taskRoutes.get('/', listTasks);
taskRoutes.post('/', validate(createTaskSchema), createTask);
taskRoutes.patch('/:id', validate(updateTaskSchema), updateTask);
taskRoutes.delete('/:id', validate(taskIdSchema), removeTask);
