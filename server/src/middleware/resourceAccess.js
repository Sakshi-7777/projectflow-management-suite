import { query } from '../config/database.js';
import { AppError } from '../utils/appError.js';

export async function getAccessibleProjectOrThrow(projectId, user) {
  const result = user.role === 'admin'
    ? await query('select * from projects where id = $1', [projectId])
    : await query(
      `select p.* from projects p
       join project_members pm on pm.project_id = p.id
       where p.id = $1 and pm.user_id = $2`,
      [projectId, user.id]
    );

  const project = result.rows[0];
  if (!project) throw new AppError('Project not found', 404);
  return project;
}

export async function getAccessibleTaskOrThrow(taskId, user) {
  const taskResult = await query('select * from tasks where id = $1', [taskId]);
  const task = taskResult.rows[0];
  if (!task) throw new AppError('Task not found', 404);

  if (user.role === 'admin') return task;

  const access = await query(
    `select 1 from project_members pm
     join task_assignees ta on ta.task_id = $1 and ta.user_id = $2
     where pm.project_id = $3 and pm.user_id = $2`,
    [taskId, user.id, task.project_id]
  );

  if (!access.rowCount) throw new AppError('Task not found', 404);
  return task;
}
