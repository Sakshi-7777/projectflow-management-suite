import { query } from '../config/database.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { toTask } from '../utils/records.js';

export const getDashboard = asyncHandler(async (req, res) => {
  const isAdmin = req.user.role === 'admin';
  const userFilter = isAdmin
    ? ''
    : `where exists (select 1 from project_members pm where pm.project_id = t.project_id and pm.user_id = $1)
       and exists (select 1 from task_assignees ta where ta.task_id = t.id and ta.user_id = $1)`;
  const params = isAdmin ? [] : [req.user.id];

  const [projectCount, metrics, statusCounts, recentTasks] = await Promise.all([
    query(
      isAdmin
        ? 'select count(*)::int as count from projects'
        : 'select count(distinct project_id)::int as count from project_members where user_id = $1',
      params
    ),
    query(
      `select
         count(*)::int as total_tasks,
         count(*) filter (where status = 'done')::int as completed_tasks,
         count(*) filter (where status <> 'done' and due_date < now())::int as overdue_tasks
       from tasks t
       ${userFilter}`,
      params
    ),
    query(
      `select status, count(*)::int as count
       from tasks t
       ${userFilter}
       group by status`,
      params
    ),
    query(
      `select t.*, p.id project_id, p.name project_name,
        creator.id created_by_id, creator.name created_by_name, creator.email created_by_email, creator.role created_by_role,
        coalesce(json_agg(json_build_object('id', u.id, 'name', u.name, 'email', u.email, 'role', u.role) order by u.name)
          filter (where u.id is not null), '[]') as assignees
       from tasks t
       join projects p on p.id = t.project_id
       join users creator on creator.id = t.created_by
       left join task_assignees ta on ta.task_id = t.id
       left join users u on u.id = ta.user_id
       ${userFilter}
       group by t.id, p.id, creator.id
       order by t.updated_at desc
       limit 6`,
      params
    )
  ]);

  const counts = statusCounts.rows.reduce((acc, item) => ({ ...acc, [item.status]: item.count }), {
    todo: 0,
    in_progress: 0,
    done: 0
  });

  res.json({
    metrics: {
      totalProjects: projectCount.rows[0].count,
      totalTasks: metrics.rows[0].total_tasks,
      completedTasks: metrics.rows[0].completed_tasks,
      overdueTasks: metrics.rows[0].overdue_tasks
    },
    statusCounts: counts,
    recentTasks: recentTasks.rows.map(toTask)
  });
});
