import { useCallback, useEffect, useMemo, useState } from 'react';
import { CalendarClock, CheckCircle2, Folder, Plus, TriangleAlert } from 'lucide-react';
import { apiRequest } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { Sidebar } from '../components/Sidebar.jsx';
import { Topbar } from '../components/Topbar.jsx';
import { Modal } from '../components/Modal.jsx';
import { EmptyState } from '../components/EmptyState.jsx';
import { Avatar } from '../components/Avatar.jsx';
import { formatDate, statusLabel } from '../utils/format.js';

const columns = ['todo', 'in_progress', 'done'];

export function Workspace() {
  const { user, logout } = useAuth();
  const [active, setActive] = useState('dashboard');
  const [query, setQuery] = useState('');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [dashboard, setDashboard] = useState(null);
  const [projects, setProjects] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [modal, setModal] = useState(null);

  const canCreate = user.role === 'admin';

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [dashboardData, projectsData, tasksData, usersData] = await Promise.all([
        apiRequest('/dashboard'),
        apiRequest('/projects'),
        apiRequest('/tasks'),
        user.role === 'admin' ? apiRequest('/users') : Promise.resolve({ users: [] })
      ]);
      setDashboard(dashboardData);
      setProjects(projectsData.projects);
      setTasks(tasksData.tasks);
      setUsers(usersData.users);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [user.role]);

  useEffect(() => { load(); }, [load]);

  const filteredTasks = useMemo(() => {
    const term = query.trim().toLowerCase();
    if (!term) return tasks;
    return tasks.filter((task) =>
      task.title.toLowerCase().includes(term) ||
      task.project?.name?.toLowerCase().includes(term)
    );
  }, [tasks, query]);

  async function saveProject(form) {
    await apiRequest('/projects', { method: 'POST', body: JSON.stringify(form) });
    setModal(null);
    await load();
  }

  async function saveTask(form) {
    await apiRequest('/tasks', { method: 'POST', body: JSON.stringify(form) });
    setModal(null);
    await load();
  }

  async function updateTask(task, patch) {
    await apiRequest(`/tasks/${task.id}`, { method: 'PATCH', body: JSON.stringify(patch) });
    await load();
  }

  return (
    <div className="app-shell">
      <Sidebar active={active} setActive={setActive} collapsed={!sidebarOpen} onCreate={() => setModal('task')} onLogout={logout} canCreate={canCreate} />
      <main className="main-shell">
        <Topbar user={user} query={query} setQuery={setQuery} toggleSidebar={() => setSidebarOpen((open) => !open)} />
        <section className="page">
          {error ? <div className="alert">{error}</div> : null}
          {loading ? <div className="panel loading-panel">Loading workspace...</div> : (
            <>
              {active === 'dashboard' ? <Dashboard dashboard={dashboard} setModal={setModal} canCreate={canCreate} /> : null}
              {active === 'projects' ? <Projects projects={projects} setModal={setModal} canCreate={canCreate} /> : null}
              {active === 'tasks' ? <Tasks tasks={filteredTasks} projects={projects} updateTask={updateTask} setModal={setModal} canCreate={canCreate} /> : null}
              {active === 'team' ? <Team projects={projects} users={users} user={user} /> : null}
            </>
          )}
        </section>
      </main>

      {modal === 'project' ? <ProjectModal users={users} onClose={() => setModal(null)} onSave={saveProject} /> : null}
      {modal === 'task' ? <TaskModal projects={projects} onClose={() => setModal(null)} onSave={saveTask} /> : null}
    </div>
  );
}

function Dashboard({ dashboard, setModal, canCreate }) {
  const metrics = dashboard?.metrics || {};
  const status = dashboard?.statusCounts || {};
  const total = metrics.totalTasks || 0;

  return (
    <>
      <div className="page-head">
        <div><h1>Dashboard Overview</h1><p>Live project and task metrics from your workspace.</p></div>
        {canCreate ? <button className="primary-action compact" onClick={() => setModal('project')}><Plus size={18} />Create Project</button> : null}
      </div>
      <div className="metric-grid">
        <Metric icon={Folder} label="Total Projects" value={metrics.totalProjects || 0} tone="blue" />
        <Metric icon={CalendarClock} label="Total Tasks" value={metrics.totalTasks || 0} tone="indigo" />
        <Metric icon={CheckCircle2} label="Completed" value={metrics.completedTasks || 0} tone="green" />
        <Metric icon={TriangleAlert} label="Overdue" value={metrics.overdueTasks || 0} tone="red" />
      </div>
      <div className="dashboard-grid">
        <section className="panel">
          <h2>Task Status Distribution</h2>
          {total === 0 ? <EmptyState title="No tasks yet" message="Create tasks to populate this dashboard." /> : columns.map((key) => (
            <div className="progress-row" key={key}>
              <div><span>{statusLabel(key)}</span><strong>{status[key] || 0}/{total}</strong></div>
              <div className="progress"><span style={{ width: `${((status[key] || 0) / total) * 100}%` }} /></div>
            </div>
          ))}
        </section>
        <section className="panel">
          <h2>Recent Activity</h2>
          {!dashboard?.recentTasks?.length ? <EmptyState title="No recent activity" message="Updates will appear when tasks change." /> : dashboard.recentTasks.map((task) => (
            <article className="activity" key={task.id}>
              <Avatar user={task.assignees?.[0] || { name: 'Unassigned' }} />
              <div><strong>{task.title}</strong><span>{task.project?.name} · {statusLabel(task.status)}</span></div>
            </article>
          ))}
        </section>
      </div>
    </>
  );
}

function Metric({ icon: Icon, label, value, tone }) {
  return <section className="metric"><div className={tone}><Icon size={24} /></div><span>{label}</span><strong>{value}</strong></section>;
}

function Projects({ projects, setModal, canCreate }) {
  return (
    <>
      <div className="page-head">
        <div><h1>Projects</h1><p>Create projects and manage team membership.</p></div>
        {canCreate ? <button className="primary-action compact" onClick={() => setModal('project')}><Plus size={18} />Create Project</button> : null}
      </div>
      {!projects.length ? <EmptyState title="No projects found" message="Project records are created by admins and stored in MongoDB." /> : (
        <div className="project-grid">{projects.map((project) => (
          <article className="project-card" key={project.id}>
            <h2>{project.name}</h2>
            <p>{project.description || 'No description provided.'}</p>
            <div className="facepile">{project.members.map((member) => <Avatar key={member.id} user={member} size="sm" />)}</div>
          </article>
        ))}</div>
      )}
    </>
  );
}

function Tasks({ tasks, projects, updateTask, setModal, canCreate }) {
  return (
    <>
      <div className="page-head">
        <div><h1>Task Board</h1><p>Track work across To Do, In Progress, and Done.</p></div>
        {canCreate ? <button className="primary-action compact" onClick={() => setModal('task')}><Plus size={18} />Create Task</button> : null}
      </div>
      {!projects.length ? <EmptyState title="No project access" message="Tasks appear once you belong to a project." /> : (
        <div className="kanban">{columns.map((column) => (
          <section className="kanban-column" key={column}>
            <header><span className={`dot ${column}`} /><h2>{statusLabel(column)}</h2><small>{tasks.filter((task) => task.status === column).length}</small></header>
            {tasks.filter((task) => task.status === column).map((task) => <TaskCard key={task.id} task={task} updateTask={updateTask} />)}
          </section>
        ))}</div>
      )}
    </>
  );
}

function TaskCard({ task, updateTask }) {
  return (
    <article className={`task-card ${task.status === 'done' ? 'completed' : ''}`}>
      <div className="task-card-head"><span className={`badge ${task.priority}`}>{task.priority}</span><select value={task.status} onChange={(event) => updateTask(task, { status: event.target.value })}>{columns.map((status) => <option key={status} value={status}>{statusLabel(status)}</option>)}</select></div>
      <h3>{task.title}</h3>
      {task.description ? <p>{task.description}</p> : null}
      <footer><span>{formatDate(task.dueDate)}</span><div className="facepile">{task.assignees.map((member) => <Avatar key={member.id} user={member} size="sm" />)}</div></footer>
    </article>
  );
}

function Team({ projects, users, user }) {
  const members = user.role === 'admin'
    ? users
    : Array.from(new Map(projects.flatMap((project) => project.members).map((member) => [member.id, member])).values());

  return (
    <>
      <div className="page-head"><div><h1>Team</h1><p>Members available through your role and project access.</p></div></div>
      {!members.length ? <EmptyState title="No team members visible" message="Team access is derived from assigned projects." /> : (
        <section className="panel table-panel"><table><thead><tr><th>Name</th><th>Email</th><th>Role</th></tr></thead><tbody>{members.map((member) => <tr key={member.id}><td><Avatar user={member} size="sm" />{member.name}</td><td>{member.email}</td><td>{member.role}</td></tr>)}</tbody></table></section>
      )}
    </>
  );
}

function ProjectModal({ users, onClose, onSave }) {
  const [form, setForm] = useState({ name: '', description: '', memberIds: [] });
  const [saving, setSaving] = useState(false);

  async function submit(event) {
    event.preventDefault();
    setSaving(true);
    await onSave(form);
  }

  return (
    <Modal title="Create Project" onClose={onClose}>
      <form className="form-grid" onSubmit={submit}>
        <label>Name<input value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} required minLength={2} /></label>
        <label>Description<textarea value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} /></label>
        <label>Members<select multiple value={form.memberIds} onChange={(event) => setForm({ ...form, memberIds: Array.from(event.target.selectedOptions, (option) => option.value) })}>{users.map((member) => <option key={member.id} value={member.id}>{member.name} ({member.role})</option>)}</select></label>
        <button className="primary-action" disabled={saving}>{saving ? 'Saving...' : 'Create Project'}</button>
      </form>
    </Modal>
  );
}

function TaskModal({ projects, onClose, onSave }) {
  const firstProject = projects[0];
  const [form, setForm] = useState({ projectId: firstProject?.id || '', title: '', description: '', assigneeIds: [], status: 'todo', priority: 'medium', dueDate: '' });
  const [saving, setSaving] = useState(false);
  const project = projects.find((item) => item.id === form.projectId);

  async function submit(event) {
    event.preventDefault();
    setSaving(true);
    await onSave({ ...form, dueDate: form.dueDate ? new Date(form.dueDate).toISOString() : '' });
  }

  return (
    <Modal title="Create Task" onClose={onClose}>
      <form className="form-grid" onSubmit={submit}>
        <label>Project<select value={form.projectId} onChange={(event) => setForm({ ...form, projectId: event.target.value, assigneeIds: [] })} required>{projects.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
        <label>Title<input value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} required minLength={2} /></label>
        <label>Description<textarea value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} /></label>
        <label>Assignees<select multiple value={form.assigneeIds} onChange={(event) => setForm({ ...form, assigneeIds: Array.from(event.target.selectedOptions, (option) => option.value) })}>{project?.members?.map((member) => <option key={member.id} value={member.id}>{member.name}</option>)}</select></label>
        <div className="form-row">
          <label>Status<select value={form.status} onChange={(event) => setForm({ ...form, status: event.target.value })}>{columns.map((status) => <option key={status} value={status}>{statusLabel(status)}</option>)}</select></label>
          <label>Priority<select value={form.priority} onChange={(event) => setForm({ ...form, priority: event.target.value })}><option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option></select></label>
        </div>
        <label>Due Date<input type="datetime-local" value={form.dueDate} onChange={(event) => setForm({ ...form, dueDate: event.target.value })} /></label>
        <button className="primary-action" disabled={saving}>{saving ? 'Saving...' : 'Create Task'}</button>
      </form>
    </Modal>
  );
}
