const API_URL = import.meta.env.VITE_API_URL || (import.meta.env.DEV ? 'http://127.0.0.1:8080/api' : '/api');

export async function apiRequest(path, options = {}) {
  if (!API_URL) throw new Error('VITE_API_URL is required');

  const token = localStorage.getItem('projectflow_token');
  let response;

  try {
    response = await fetch(`${API_URL}${path}`, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...options.headers
      }
    });
  } catch {
    throw new Error(`API is unavailable at ${API_URL}`);
  }

  if (response.status === 204) return null;

  const payload = await response.json().catch(() => ({}));

  if (!response.ok) {
    const error = new Error(payload.message || 'Request failed');
    error.issues = payload.issues;
    throw error;
  }

  return payload;
}
