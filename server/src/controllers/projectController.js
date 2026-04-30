import { z } from 'zod';
import { pool, query } from '../config/database.js';
import { AppError } from '../utils/appError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { getAccessibleProjectOrThrow } from '../middleware/resourceAccess.js';
import { toProject } from '../utils/records.js';

const uuid = z.string().uuid('Invalid id');

export const projectIdSchema = z.object({
  params: z.object({ id: uuid })
});

export const createProjectSchema = z.object({
  body: z.object({
    name: z.string().trim().min(2).max(120),
    description: z.string().trim().max(1200).optional(),
    memberIds: z.array(uuid).default([])
  })
});

export const updateProjectSchema = z.object({
  params: z.object({ id: uuid }),
  body: z.object({
    name: z.string().trim().min(2).max(120).optional(),
    description: z.string().trim().max(1200).optional(),
    memberIds: z.array(uuid).optional()
  })
});

async function ensureUsers(ids) {
  if (!ids.length) return;
  const result = await query('select id from users where id = any($1::uuid[])', [ids]);
  if (result.rowCount !== new Set(ids).size) throw new AppError('One or more users do not exist', 422);
}

async function getProjects(whereSql, params) {
  const result = await query(
    `select p.*, owner.name owner_name, owner.email owner_email, owner.role owner_role,
      coalesce(json_agg(json_build_object('id', u.id, 'name', u.name, 'email', u.email, 'role', u.role) order by u.name)
        filter (where u.id is not null), '[]') as members
     from projects p
     join users owner on owner.id = p.owner_id
     left join project_members pm on pm.project_id = p.id
     left join users u on u.id = pm.user_id
     ${whereSql}
     group by p.id, owner.id
     order by p.updated_at desc`,
    params
  );
  return result.rows.map(toProject);
}

export const listProjects = asyncHandler(async (req, res) => {
  const projects = req.user.role === 'admin'
    ? await getProjects('', [])
    : await getProjects('where exists (select 1 from project_members access where access.project_id = p.id and access.user_id = $1)', [req.user.id]);

  res.json({ projects });
});

export const createProject = asyncHandler(async (req, res) => {
  const { name, description = '', memberIds } = req.validated.body;
  const uniqueMemberIds = Array.from(new Set([...memberIds, req.user.id]));
  await ensureUsers(uniqueMemberIds);

  const client = await pool.connect();
  try {
    await client.query('begin');
    const projectResult = await client.query(
      `insert into projects (name, description, owner_id)
       values ($1, $2, $3)
       returning *`,
      [name, description, req.user.id]
    );
    const project = projectResult.rows[0];

    await client.query(
      `insert into project_members (project_id, user_id)
       select $1, unnest($2::uuid[])
       on conflict do nothing`,
      [project.id, uniqueMemberIds]
    );
    await client.query('commit');
    const [created] = await getProjects('where p.id = $1', [project.id]);
    res.status(201).json({ project: created });
  } catch (error) {
    await client.query('rollback');
    throw error;
  } finally {
    client.release();
  }
});

export const getProject = asyncHandler(async (req, res) => {
  const project = await getAccessibleProjectOrThrow(req.validated.params.id, req.user);
  const [record] = await getProjects('where p.id = $1', [project.id]);
  res.json({ project: record });
});

export const updateProject = asyncHandler(async (req, res) => {
  const project = await getAccessibleProjectOrThrow(req.validated.params.id, req.user);

  if (req.user.role !== 'admin' && project.owner_id !== req.user.id) {
    throw new AppError('Forbidden', 403);
  }

  const { name, description, memberIds } = req.validated.body;
  const uniqueMemberIds = memberIds ? Array.from(new Set([...memberIds, project.owner_id])) : null;
  if (uniqueMemberIds) await ensureUsers(uniqueMemberIds);

  const client = await pool.connect();
  try {
    await client.query('begin');
    await client.query(
      `update projects
       set name = coalesce($1, name),
           description = coalesce($2, description),
           updated_at = now()
       where id = $3`,
      [name ?? null, description ?? null, project.id]
    );
    if (uniqueMemberIds) {
      await client.query('delete from project_members where project_id = $1', [project.id]);
      await client.query(
        `insert into project_members (project_id, user_id)
         select $1, unnest($2::uuid[])
         on conflict do nothing`,
        [project.id, uniqueMemberIds]
      );
    }
    await client.query('commit');
    const [updated] = await getProjects('where p.id = $1', [project.id]);
    res.json({ project: updated });
  } catch (error) {
    await client.query('rollback');
    throw error;
  } finally {
    client.release();
  }
});

export const removeProject = asyncHandler(async (req, res) => {
  const result = await query('delete from projects where id = $1 returning id', [req.validated.params.id]);
  if (!result.rowCount) throw new AppError('Project not found', 404);
  res.status(204).send();
});
