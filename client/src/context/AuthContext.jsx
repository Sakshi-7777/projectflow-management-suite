import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { apiRequest } from '../api/client.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [booting, setBooting] = useState(true);

  useEffect(() => {
    const token = localStorage.getItem('projectflow_token');
    if (!token) {
      setBooting(false);
      return;
    }

    apiRequest('/auth/me')
      .then(({ user: currentUser }) => setUser(currentUser))
      .catch(() => localStorage.removeItem('projectflow_token'))
      .finally(() => setBooting(false));
  }, []);

  const value = useMemo(() => ({
    user,
    booting,
    async login(email, password) {
      const payload = await apiRequest('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password })
      });
      localStorage.setItem('projectflow_token', payload.token);
      setUser(payload.user);
    },
    async signup(form) {
      const payload = await apiRequest('/auth/signup', {
        method: 'POST',
        body: JSON.stringify(form)
      });
      localStorage.setItem('projectflow_token', payload.token);
      setUser(payload.user);
    },
    logout() {
      localStorage.removeItem('projectflow_token');
      setUser(null);
    }
  }), [user, booting]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside AuthProvider');
  return context;
}
