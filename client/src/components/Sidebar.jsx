import { BarChart3, CheckSquare, FolderOpen, Group, LayoutDashboard, LogOut, Plus } from 'lucide-react';

const items = [
  ['dashboard', LayoutDashboard, 'Home'],
  ['projects', FolderOpen, 'Projects'],
  ['tasks', CheckSquare, 'Tasks'],
  ['team', Group, 'Team']
];

export function Sidebar({ active, setActive, collapsed, onCreate, onLogout, canCreate }) {
  return (
    <aside className={`sidebar ${collapsed ? 'collapsed' : ''}`}>
      <div className="sidebar-brand">
        <div><BarChart3 size={24} /></div>
        <span><strong>Workspace</strong><small>Management Pro</small></span>
      </div>
      <nav>
        {items.map(([key, Icon, label]) => (
          <button key={key} className={active === key ? 'active' : ''} onClick={() => setActive(key)}>
            <Icon size={20} /><span>{label}</span>
          </button>
        ))}
      </nav>
      <div className="sidebar-actions">
        {canCreate ? <button className="create-button" onClick={onCreate}><Plus size={18} /><span>Create Task</span></button> : null}
        <button className="logout-button" onClick={onLogout}><LogOut size={18} /><span>Sign Out</span></button>
      </div>
    </aside>
  );
}
