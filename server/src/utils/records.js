export const toUser = (row) => row && ({
  id: row.id,
  name: row.name,
  email: row.email,
  role: row.role,
  createdAt: row.created_at,
  updatedAt: row.updated_at
});

export const toProject = (row) => row && ({
  id: row.id,
  name: row.name,
  description: row.description || '',
  owner: toUser({
    id: row.owner_id,
    name: row.owner_name,
    email: row.owner_email,
    role: row.owner_role
  }),
  members: row.members || [],
  createdAt: row.created_at,
  updatedAt: row.updated_at
});

export const toTask = (row) => row && ({
  id: row.id,
  title: row.title,
  description: row.description || '',
  project: row.project_id ? { id: row.project_id, name: row.project_name } : undefined,
  assignees: row.assignees || [],
  status: row.status,
  priority: row.priority,
  dueDate: row.due_date,
  createdBy: row.created_by_id ? {
    id: row.created_by_id,
    name: row.created_by_name,
    email: row.created_by_email,
    role: row.created_by_role
  } : undefined,
  createdAt: row.created_at,
  updatedAt: row.updated_at
});
