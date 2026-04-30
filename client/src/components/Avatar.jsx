import { initials } from '../utils/format.js';

export function Avatar({ user, size = 'md' }) {
  return <span className={`avatar ${size}`}>{initials(user?.name || 'User')}</span>;
}
