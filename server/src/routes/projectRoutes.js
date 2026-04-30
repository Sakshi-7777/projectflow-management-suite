import { Router } from 'express';
import {
  createProject,
  createProjectSchema,
  getProject,
  listProjects,
  projectIdSchema,
  removeProject,
  updateProject,
  updateProjectSchema
} from '../controllers/projectController.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';

export const projectRoutes = Router();

projectRoutes.use(authenticate);
projectRoutes.get('/', listProjects);
projectRoutes.post('/', authorize('admin'), validate(createProjectSchema), createProject);
projectRoutes.get('/:id', validate(projectIdSchema), getProject);
projectRoutes.patch('/:id', validate(updateProjectSchema), updateProject);
projectRoutes.delete('/:id', authorize('admin'), validate(projectIdSchema), removeProject);
