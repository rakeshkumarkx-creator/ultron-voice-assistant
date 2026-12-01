const BASE = '/api';

async function request(path, options = {}) {
  const res = await fetch(`${BASE}${path}`, {
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
    ...options,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}

export const api = {
  health: () => request('/health'),
  getSettings: () => request('/settings'),
  updateSettings: (payload) => request('/settings', { method: 'PUT', body: JSON.stringify(payload) }),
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
