const API_BASE = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '');

const TOKEN_STORAGE_KEY = 'findora_auth_token';
const USER_STORAGE_KEY = 'findora_auth_user';

export function getStoredToken() {
  return localStorage.getItem(TOKEN_STORAGE_KEY);
}

export function setStoredSession(token, user) {
  if (token) {
    localStorage.setItem(TOKEN_STORAGE_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
  }
  if (user) {
    localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(user));
  } else {
    localStorage.removeItem(USER_STORAGE_KEY);
  }
}

export function getStoredUser() {
  try {
    const raw = localStorage.getItem(USER_STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function resolveImageUrl(path) {
  if (!path) return null;
  if (path.startsWith('http://') || path.startsWith('https://') || path.startsWith('data:')) {
    return path;
  }
  return `${API_BASE}${path.startsWith('/') ? path : `/${path}`}`;
}

export class ApiError extends Error {
  constructor(message, status, details = null) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.details = details;
  }
}

async function request(endpoint, options = {}) {
  const token = getStoredToken();
  const headers = new Headers(options.headers || {});

  if (token && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const isFormData = options.body instanceof FormData;
  if (!isFormData && options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const url = `${API_BASE}${endpoint}`;
  const response = await fetch(url, {
    ...options,
    headers,
  });

  const contentType = response.headers.get('content-type') || '';
  const data = contentType.includes('application/json')
    ? await response.json()
    : await response.text();

  if (!response.ok) {
    if (response.status === 401 && token) {
      setStoredSession(null, null);
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('findora:unauthorized'));
      }
    }
    const message =
      (typeof data === 'object' && data?.detail) ||
      (typeof data === 'object' && data?.message) ||
      `Request failed with status ${response.status}`;
    throw new ApiError(message, response.status, data);
  }

  return data;
}

export const api = {
  getHealth: () => request('/api/health'),
  devLogin: (payload) =>
    request('/api/auth/dev-login', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  getMe: () => request('/api/auth/me'),
  getDashboardStats: () => request('/api/dashboard/stats'),
  listItems: (params = {}) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '' && v !== 'all') {
        qs.set(k, String(v));
      }
    });
    const query = qs.toString();
    return request(`/api/items${query ? `?${query}` : ''}`);
  },
  getItem: (itemId) => request(`/api/items/${encodeURIComponent(itemId)}`),
  createItem: (formData) =>
    request('/api/items', {
      method: 'POST',
      body: formData,
    }),
  rematchItem: (itemId) =>
    request(`/api/items/${encodeURIComponent(itemId)}/rematch`, {
      method: 'POST',
    }),
  listMatches: (params = {}) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '' && v !== 'all') {
        qs.set(k, String(v));
      }
    });
    const query = qs.toString();
    return request(`/api/matches${query ? `?${query}` : ''}`);
  },
  getMatch: (matchId) => request(`/api/matches/${encodeURIComponent(matchId)}`),
  getVerification: (matchId) => request(`/api/verification/${encodeURIComponent(matchId)}`),
  submitVerification: (matchId, payload) =>
    request(`/api/verification/${encodeURIComponent(matchId)}/submit`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  requestRecovery: (matchId, payload = {}) =>
    request(`/api/matches/${encodeURIComponent(matchId)}/request-recovery`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  confirmRecovery: (matchId, payload = {}) =>
    request(`/api/matches/${encodeURIComponent(matchId)}/confirm-recovery`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  listNotifications: () => request('/api/notifications'),
  markNotificationRead: (id) =>
    request(`/api/notifications/${encodeURIComponent(id)}/read`, {
      method: 'POST',
    }),
  markAllNotificationsRead: () =>
    request('/api/notifications/read-all', {
      method: 'POST',
    }),
  getAdminOverview: () => request('/api/admin/overview'),
  submitAdminDecision: (verificationId, payload) =>
    request(`/api/admin/verifications/${encodeURIComponent(verificationId)}/decision`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateWeights: (weights) =>
    request('/api/admin/weights', {
      method: 'PUT',
      body: JSON.stringify(weights),
    }),
  seedSampleData: () =>
    request('/api/admin/seed-sample', {
      method: 'POST',
    }),
};
