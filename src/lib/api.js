const SERVER_URL_KEY = 'ultron_server_url';
const TOKEN_KEY = 'ultron_session_token';
let unauthorizedHandler = null;

export function normalizeServerUrl(url) {
  return String(url || '').trim().replace(/\/+$/, '');
}

export function getApiBaseUrl() {
  try {
    const saved = localStorage.getItem(SERVER_URL_KEY);
    if (saved !== null && saved.trim()) return normalizeServerUrl(saved);
  } catch {
    // ignore storage restriction
  }
  return normalizeServerUrl(import.meta.env.VITE_API_URL || '');
}

export function setApiBaseUrl(url) {
  const clean = normalizeServerUrl(url);
  try {
    if (clean) localStorage.setItem(SERVER_URL_KEY, clean);
    else localStorage.removeItem(SERVER_URL_KEY);
  } catch {
    // ignore storage restriction
  }
  return clean;
}

export function apiUrl(path) {
  const base = getApiBaseUrl();
  return `${base}/api${path}`;
}

export function getAuthToken() {
  try {
    return sessionStorage.getItem(TOKEN_KEY) || '';
  } catch {
    return '';
  }
}

export function setAuthToken(token) {
  try {
    if (token) sessionStorage.setItem(TOKEN_KEY, token);
    else sessionStorage.removeItem(TOKEN_KEY);
  } catch {
    // ignore storage restriction
  }
}

export function onUnauthorized(handler) {
  unauthorizedHandler = handler;
}

async function request(path, options = {}) {
  const token = getAuthToken();
  const res = await fetch(apiUrl(path), {
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { 'X-Ultron-Token': token } : {}),
      ...(options.headers || {}),
    },
    ...options,
  });
  const data = await res.json().catch(() => ({}));
  if (res.status === 401 && !path.startsWith('/auth/')) {
    setAuthToken('');
    unauthorizedHandler?.();
  }
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}

export const api = {
  testConnection: async (serverUrl) => {
    const clean = normalizeServerUrl(serverUrl);
    const res = await fetch(`${clean}/api/health`, { credentials: 'include' });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || data.status !== 'ULTRON_ONLINE') {
      throw new Error(data.error || `Server unreachable (${res.status})`);
    }
    return data;
  },
  health: () => request('/health'),
  authStatus: () => request('/auth/status'),
  login: async (passcode) => {
    const res = await request('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ passcode }),
    });
    if (res.token) setAuthToken(res.token);
    return res;
  },
  logout: async () => {
    setAuthToken('');
    return request('/auth/logout', { method: 'POST' });
  },
  getSettings: () => request('/settings'),
  updateSettings: async (payload) => {
    const res = await request('/settings', { method: 'PUT', body: JSON.stringify(payload) });
    if (res.token) setAuthToken(res.token);
    return res;
  },
  voiceStatus: () => request('/voice/status'),

  chatHistory: () => request('/chat/history'),
  clearChat: () => request('/chat/history', { method: 'DELETE' }),
  sendChat: (message) => request('/chat', { method: 'POST', body: JSON.stringify({ message }) }),
  morningBriefing: () => request('/briefing/morning', { method: 'POST' }),

  listMemories: (params = {}) => {
    const qs = new URLSearchParams();
    if (params.category) qs.set('category', params.category);
    if (params.query) qs.set('query', params.query);
    return request(`/memories?${qs.toString()}`);
  },
  createMemory: (payload) => request('/memories', { method: 'POST', body: JSON.stringify(payload) }),
  updateMemory: (id, payload) => request(`/memories/${id}`, { method: 'PATCH', body: JSON.stringify(payload) }),
  deleteMemory: (id) => request(`/memories/${id}`, { method: 'DELETE' }),

  getWatchlist: () => request('/stocks/watchlist'),
  addTicker: (symbol, label) => request('/stocks/watchlist', { method: 'POST', body: JSON.stringify({ symbol, label }) }),
  removeTicker: (symbol) => request(`/stocks/watchlist/${encodeURIComponent(symbol)}`, { method: 'DELETE' }),
  getPreMarket: () => request('/stocks/premarket'),
  getStockBrief: (report) => request('/stocks/brief', { method: 'POST', body: JSON.stringify({ report }) }),

  getYouTube: (days = 28) => request(`/youtube/analytics?days=${days}`),
  getYouTubeBrief: (analytics) => request('/youtube/brief', { method: 'POST', body: JSON.stringify({ analytics }) }),

  listEvents: () => request('/calendar/events'),
  createEvent: (payload) => request('/calendar/events', { method: 'POST', body: JSON.stringify(payload) }),
  deleteEvent: (id) => request(`/calendar/events/${id}`, { method: 'DELETE' }),
  syncCalendar: () => request('/calendar/sync', { method: 'POST' }),

  listCallsMeetings: (type = 'all') => request(`/calls-meetings?type=${type}`),
  createCallMeeting: (payload) => request('/calls-meetings', { method: 'POST', body: JSON.stringify(payload) }),
  updateCallMeeting: (id, payload) => request(`/calls-meetings/${id}`, { method: 'PATCH', body: JSON.stringify(payload) }),
  deleteCallMeeting: (id) => request(`/calls-meetings/${id}`, { method: 'DELETE' }),
  analyzeMeeting: (payload) => request('/calls-meetings/analyze', { method: 'POST', body: JSON.stringify(payload) }),
  dialCall: (payload) => request('/calls/dial', { method: 'POST', body: JSON.stringify(payload) }),
};
