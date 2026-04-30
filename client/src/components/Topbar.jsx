import { Menu, Search } from 'lucide-react';
import { Avatar } from './Avatar.jsx';

export function Topbar({ user, query, setQuery, toggleSidebar }) {
  return (
    <header className="topbar">
      <button className="icon-button mobile-only" onClick={toggleSidebar} aria-label="Toggle navigation"><Menu size={21} /></button>
      <div className="search-box">
        <Search size={18} />
        <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search projects or tasks..." />
      </div>
      <div className="user-chip">
        <span>{user.name}</span>
        <small>{user.role}</small>
        <Avatar user={user} />
      </div>
    </header>
  );
}
