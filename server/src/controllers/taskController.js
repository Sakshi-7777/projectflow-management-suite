import { z } from 'zod';
import { pool, query } from '../config/database.js';
import { AppError } from '../utils/appError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { getAccessibleProjectOrThrow, getAccessibleTaskOrThrow } from '../middleware/resourceAccess.js';
import { toTask } from '../utils/records.js';

const uuid = z.string().uuid('Invalid id');
const status = z.enum(['todo', 'in_progress', 'done']);
const priority = z.enum(['low', 'medium', 'high']);

export const taskIdSchema = z.object({
  params: z.object({ id: uuid })
});

export const createTaskSchema = z.object({
  body: z.object({
    projectId: uuid,
    title: z.string().trim().min(2).max(160),
    description: z.string().trim().max(1600).optional(),
    assigneeIds: z.array(uuid).default([]),
    status: status.default('todo'),
    priority: priority.default('medium'),
    dueDate: z.string().datetime().optional().or(z.literal(''))
  })
});

export const updateTaskSchema = z.object({
  params: z.object({ id: uuid }),
  body: z.object({
    title: z.string().trim().min(2).max(160).optional(),
    description: z.string().trim().max(1600).optional(),
    assigneeIds: z.array(uuid).optional(),
    status: status.optional(),
    priority: priority.optional(),
    dueDate: z.string().datetime().optional().or(z.literal('')).nullable()
  })
});

async function ensureAssigneesBelongToProject(projectId, assigneeIds) {
  if (!assigneeIds.length) return;
  const result = await query(
    'select user_id from project_members where project_id = $1 and user_id = any($2::uuid[])',
    [projectId, assigneeIds]
  );
  if (result.rowCount !== new Set(assigneeIds).size) {
    throw new AppError('Assignees must belong to the project team', 422);
  }
}

async function getTasks(whereSql, params) {
  const result = await query(
    `select t.*, p.id project_id, p.name project_name,
      creator.id created_by_id, creator.name created_by_name, creator.email created_by_email, creator.role created_by_role,
      coalesce(json_agg(json_build_object('id', u.id, 'name', u.name, 'email', u.email, 'role', u.role) order by u.name)
        filter (where u.id is not null), '[]') as assignees
     from tasks t
     join projects p on p.id = t.project_id
     join users creator on creator.id = t.created_by
     left join task_assignees ta on ta.task_id = t.id
     left join users u on u.id = ta.user_id
     ${whereSql}
     group by t.id, p.id, creator.id
     order by t.updated_at desc`,
    params
  );
  return result.rows.map(toTask);
}

export const listTasks = asyncHandler(async (req, res) => {
  const projectId = req.query.projectId;

  if (req.user.role === 'admin') {
    const tasks = projectId ? await getTasks('where t.project_id = $1', [projectId]) : await getTasks('', []);
    return res.json({ tasks });
  }

  const params = projectId ? [req.user.id, projectId] : [req.user.id];
  const projectFilter = projectId ? 'and t.project_id = $2' : '';
  const tasks = await getTasks(
    `where exists (select 1 from project_members pm where pm.project_id = t.project_id and pm.user_id = $1)
       and exists (select 1 from task_assignees assigned where assigned.task_id = t.id and assigned.user_id = $1)
       ${projectFilter}`,
    params
  );

  return res.json({ tasks });
});

export const createTask = asyncHandler(async (req, res) => {
  const { projectId, title, description = '', assigneeIds, status: taskStatus, priority: taskPriority, dueDate } = req.validated.body;
  const project = await getAccessibleProjectOrThrow(projectId, req.user);

  if (req.user.role !== 'admin' && project.owner_id !== req.user.id) {
    throw new AppError('Forbidden', 403);
  }

  await ensureAssigneesBelongToProject(project.id, assigneeIds);

  const client = await pool.connect();
  try {
    await client.query('begin');
    const taskResult = await client.query(
      `insert into tasks (title, description, project_id, status, priority, due_date, created_by)
       values ($1, $2, $3, $4, $5, $6, $7)
       returning id`,
      [title, description, project.id, taskStatus, taskPriority, dueDate ? new Date(dueDate) : null, req.user.id]
    );
    const taskId = taskResult.rows[0].id;
    if (assigneeIds.length) {
      await client.query(
        `insert into task_assignees (task_id, user_id)
         select $1, unnest($2::uuid[])
         on conflict do nothing`,
        [taskId, assigneeIds]
      );
    }
    await client.query('commit');
    const [task] = await getTasks('where t.id = $1', [taskId]);
    res.status(201).json({ task });
  } catch (error) {
    await client.query('rollback');
    throw error;
  } finally {
    client.release();
  }
});

export const updateTask = asyncHandler(async (req, res) => {
  const task = await getAccessibleTaskOrThrow(req.validated.params.id, req.user);
  const project = await getAccessibleProjectOrThrow(task.project_id, req.user);
  const body = req.validated.body;
  const isManager = req.user.role === 'admin' || project.owner_id === req.user.id;

  if (!isManager) {
    const allowedKeys = Object.keys(body).every((key) => key === 'status');
    if (!allowedKeys || body.status === undefined) throw new AppError('Forbidden', 403);
  }

  if (body.assigneeIds !== undefined) {
    if (!isManager) throw new AppError('Forbidden', 403);
    await ensureAssigneesBelongToProject(project.id, body.assigneeIds);
  }

  const client = await pool.connect();
  try {
    await client.query('begin');
    await client.query(
      `update tasks
       set title = coalesce($1, title),
           description = coalesce($2, description),
           status = coalesce($3, status),
           priority = coalesce($4, priority),
           due_date = $5,
           updated_at = now()
       where id = $6`,
      [
        body.title ?? null,
        body.description ?? null,
        body.status ?? null,
        body.priority ?? null,
        body.dueDate === undefined ? task.due_date : body.dueDate ? new Date(body.dueDate) : null,
        task.id
      ]
    );

    if (body.assigneeIds !== undefined) {
      await client.query('delete from task_assignees where task_id = $1', [task.id]);
      if (body.assigneeIds.length) {
        await client.query(
          `insert into task_assignees (task_id, user_id)
           select $1, unnest($2::uuid[])
           on conflict do nothing`,
          [task.id, body.assigneeIds]
        );
      }
    }

    await client.query('commit');
    const [updated] = await getTasks('where t.id = $1', [task.id]);
    res.json({ task: updated });
  } catch (error) {
    await client.query('rollback');
    throw error;
  } finally {
    client.release();
  }
});

export const removeTask = asyncHandler(async (req, res) => {
  const task = await getAccessibleTaskOrThrow(req.validated.params.id, req.user);
  const project = await getAccessibleProjectOrThrow(task.project_id, req.user);

  if (req.user.role !== 'admin' && project.owner_id !== req.user.id) throw new AppError('Forbidden', 403);

  await query('delete from tasks where id = $1', [task.id]);
  res.status(204).send();
});
