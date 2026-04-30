import { useState } from 'react';
import { GitBranch, Lock, Mail, UserRound } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';

export function AuthPage() {
  const { login, signup } = useAuth();
  const [mode, setMode] = useState('login');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    role: 'member',
    adminRegistrationKey: ''
  });

  const update = (event) => setForm((current) => ({ ...current, [event.target.name]: event.target.value }));

  async function submit(event) {
    event.preventDefault();
    setLoading(true);
    setError('');
    try {
      if (mode === 'login') await login(form.email, form.password);
      else await signup(form);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="auth-screen">
      <section className="auth-wrap">
        <div className="auth-heading">
          <div className="brand-mark"><GitBranch size={32} /></div>
          <h1>ProjectFlow</h1>
          <p>Systematic Management Workspace</p>
        </div>

        <form className="auth-card" onSubmit={submit}>
          <div className="segmented" aria-label="Authentication mode">
            <button type="button" className={mode === 'login' ? 'active' : ''} onClick={() => setMode('login')}>Sign In</button>
            <button type="button" className={mode === 'signup' ? 'active' : ''} onClick={() => setMode('signup')}>Create Account</button>
          </div>

          {error ? <div className="alert">{error}</div> : null}

          {mode === 'signup' ? (
            <label className="field">
              <span>Name</span>
              <div><UserRound size={20} /><input name="name" value={form.name} onChange={update} required minLength={2} /></div>
            </label>
          ) : null}

          <label className="field">
            <span>Email Address</span>
            <div><Mail size={20} /><input name="email" value={form.email} onChange={update} type="email" placeholder="name@company.com" required /></div>
          </label>

          <label className="field">
            <span>Password</span>
            <div><Lock size={20} /><input name="password" value={form.password} onChange={update} type="password" minLength={mode === 'signup' ? 8 : 1} required /></div>
          </label>

          {mode === 'signup' ? (
            <label className="field">
              <span>Role</span>
              <select name="role" value={form.role} onChange={update}>
                <option value="member">Member</option>
                <option value="admin">Admin</option>
              </select>
            </label>
          ) : null}

          {mode === 'signup' && form.role === 'admin' ? (
            <label className="field">
              <span>Admin Registration Key</span>
              <div><Lock size={20} /><input name="adminRegistrationKey" value={form.adminRegistrationKey} onChange={update} type="password" /></div>
            </label>
          ) : null}

          <button className="primary-action" disabled={loading}>{loading ? 'Processing...' : mode === 'login' ? 'Sign In' : 'Create Account'}</button>
        </form>
      </section>
    </main>
  );
}
