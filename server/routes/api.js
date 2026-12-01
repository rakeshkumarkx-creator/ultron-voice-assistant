import { Router } from 'express';
import { getPublicSettings, updateSettings } from '../services/settings.js';
import {
  clearSession,
  getConfiguredPasscode,
  isAuthenticated,
  issueSession,
  requireAuth,
  verifyPasscode,
} from '../services/auth.js';
import { getVoiceStatus, synthesizeSpeech } from '../services/voice.js';
import {
  analyzeMeetingTranscript,
  chatWithUltron,
  clearConversationHistory,
  generateMorningBriefing,
  generateStockBrief,
  generateYouTubeBrief,
  getConversationHistory,
} from '../services/gemini.js';
import { createMemory, deleteMemory, listMemories, updateMemory } from '../services/memory.js';
import { addToWatchlist, getPreMarketReport, getWatchlist, removeFromWatchlist } from '../services/stocks.js';
import { getYouTubeAnalytics } from '../services/youtube.js';
import {
  createCalendarEvent,
  deleteCalendarEvent,
  listCalendarEvents,
  syncExternalCalendar,
} from '../services/calendar.js';
import {
  createCallMeeting,
  deleteCallMeeting,
  initiateOutboundCall,
  listCallsMeetings,
  updateCallMeeting,
} from '../services/calls.js';

export const apiRouter = Router();

apiRouter.use(requireAuth);

apiRouter.get('/health', (req, res) => {
  const locked = Boolean(getConfiguredPasscode()) && !isAuthenticated(req);
  res.json({
    status: 'ULTRON_ONLINE',
    timestamp: new Date().toISOString(),
    protected: Boolean(getConfiguredPasscode()),
    ...(locked ? {} : { voice: getVoiceStatus() }),
  });
});

// Auth / Passcode Gate
apiRouter.get('/auth/status', (req, res) => {
  const hasPasscode = Boolean(getConfiguredPasscode());
  res.json({
    protected: hasPasscode,
    authenticated: isAuthenticated(req),
  });
});

apiRouter.post('/auth/login', (req, res) => {
  const { passcode } = req.body || {};
  if (!verifyPasscode(passcode)) {
    return res.status(401).json({ error: 'Invalid access passcode' });
  }
  const token = issueSession(req, res);
  res.json({ ok: true, token });
});

apiRouter.post('/auth/logout', (_req, res) => {
  clearSession(res);
  res.json({ ok: true });
});

// Settings
apiRouter.get('/settings', (_req, res) => {
  res.json(getPublicSettings());
});

apiRouter.put('/settings', (req, res) => {
  const updated = updateSettings(req.body || {});
  const hasPasscode = Boolean(getConfiguredPasscode());
  let token;
  if (hasPasscode) {
    token = issueSession(req, res);
  } else {
    clearSession(res);
  }
  res.json({ ...updated, ...(token ? { token } : {}) });
});

// Voice (ElevenLabs + fallback info)
apiRouter.get('/voice/status', (_req, res) => {
  res.json(getVoiceStatus());
});

apiRouter.post('/voice/speak', async (req, res) => {
  const { text, voiceId } = req.body || {};
  const result = await synthesizeSpeech({ text, voiceIdOverride: voiceId });
  if (result.fallback) {
    return res.json({ fallback: true, reason: result.reason, voiceId: result.voiceId });
  }
  res.setHeader('Content-Type', result.contentType);
  res.setHeader('X-Ultron-Voice-Provider', 'elevenlabs');
  res.send(result.buffer);
});

// Gemini Chat & Morning Briefing
apiRouter.get('/chat/history', (req, res) => {
  const limit = Number(req.query.limit) || 40;
  res.json({ messages: getConversationHistory(limit) });
});

apiRouter.delete('/chat/history', (_req, res) => {
  clearConversationHistory();
  res.json({ ok: true });
});

apiRouter.post('/chat', async (req, res) => {
  try {
    const { message } = req.body || {};
    const reply = await chatWithUltron({ message });
    res.json(reply);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

apiRouter.post('/briefing/morning', async (_req, res) => {
  try {
    const briefing = await generateMorningBriefing();
    res.json(briefing);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Persistent Memory Vault
apiRouter.get('/memories', (req, res) => {
  const { category, query, limit } = req.query;
  res.json({
    memories: listMemories({
      category: category ? String(category) : undefined,
      query: query ? String(query) : undefined,
      limit: limit ? Number(limit) : 100,
    }),
  });
});

apiRouter.post('/memories', (req, res) => {
  try {
    const mem = createMemory(req.body || {});
    res.status(201).json({ memory: mem });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

apiRouter.patch('/memories/:id', (req, res) => {
  const updated = updateMemory(Number(req.params.id), req.body || {});
  if (!updated) return res.status(404).json({ error: 'Memory not found' });
  res.json({ memory: updated });
});

apiRouter.delete('/memories/:id', (req, res) => {
  const ok = deleteMemory(Number(req.params.id));
  res.json({ ok });
});

// Pre-Market Stock Reports
apiRouter.get('/stocks/watchlist', (_req, res) => {
  res.json({ watchlist: getWatchlist() });
});

apiRouter.post('/stocks/watchlist', (req, res) => {
  try {
    const { symbol, label } = req.body || {};
    res.json({ watchlist: addToWatchlist(symbol, label) });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

apiRouter.delete('/stocks/watchlist/:symbol', (req, res) => {
  res.json({ watchlist: removeFromWatchlist(req.params.symbol) });
});

apiRouter.get('/stocks/premarket', async (req, res) => {
  try {
    const symbols = req.query.symbols ? String(req.query.symbols).split(',') : undefined;
    const report = await getPreMarketReport(symbols);
    res.json(report);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

apiRouter.post('/stocks/brief', async (req, res) => {
  try {
    const report = req.body?.report || (await getPreMarketReport());
    const brief = await generateStockBrief(report);
    res.json({ brief });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// YouTube Analytics
apiRouter.get('/youtube/analytics', async (req, res) => {
  try {
    const days = Number(req.query.days) || 28;
    const analytics = await getYouTubeAnalytics(days);
    res.json(analytics);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

apiRouter.post('/youtube/brief', async (req, res) => {
  try {
    const analytics = req.body?.analytics || (await getYouTubeAnalytics(28));
    const brief = await generateYouTubeBrief(analytics);
    res.json({ brief });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Calendar Sync
apiRouter.get('/calendar/events', (req, res) => {
  const { from, to } = req.query;
  res.json({
    events: listCalendarEvents({
      from: from ? String(from) : undefined,
      to: to ? String(to) : undefined,
    }),
  });
});

apiRouter.post('/calendar/events', (req, res) => {
  try {
    const event = createCalendarEvent(req.body || {});
    res.status(201).json({ event });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

apiRouter.delete('/calendar/events/:id', (req, res) => {
  res.json({ ok: deleteCalendarEvent(Number(req.params.id)) });
});

apiRouter.post('/calendar/sync', async (_req, res) => {
  try {
    const result = await syncExternalCalendar();
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Calls & Meetings Copilot
apiRouter.get('/calls-meetings', (req, res) => {
  res.json({ items: listCallsMeetings(req.query.type ? String(req.query.type) : 'all') });
});

apiRouter.post('/calls-meetings', (req, res) => {
  try {
    const item = createCallMeeting(req.body || {});
    res.status(201).json({ item });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

apiRouter.patch('/calls-meetings/:id', (req, res) => {
  const item = updateCallMeeting(Number(req.params.id), req.body || {});
  if (!item) return res.status(404).json({ error: 'Record not found' });
  res.json({ item });
});

apiRouter.delete('/calls-meetings/:id', (req, res) => {
  res.json({ ok: deleteCallMeeting(Number(req.params.id)) });
});

apiRouter.post('/calls-meetings/analyze', async (req, res) => {
  try {
    const { id, title, transcript, contactName, saveMemory } = req.body || {};
    if (!transcript || !transcript.trim()) {
      return res.status(400).json({ error: 'Transcript text is required' });
    }
    const analysis = await analyzeMeetingTranscript({ title: title || 'Meeting', transcript, contactName });

    let savedRecord = null;
    if (id) {
      savedRecord = updateCallMeeting(Number(id), {
        transcript,
        summary: analysis.summary,
        brief: analysis.brief,
        action_items: analysis.action_items || [],
        status: 'completed',
      });
    } else {
      savedRecord = createCallMeeting({
        type: 'meeting',
        title: title || 'Analyzed Meeting',
        contact_name: contactName || '',
        status: 'completed',
        transcript,
        summary: analysis.summary,
        brief: analysis.brief,
        action_items: analysis.action_items || [],
      });
    }

    let createdMemory = null;
    if (saveMemory !== false && analysis.memory_fact) {
      createdMemory = createMemory({
        category: 'meeting',
        title: `Meeting: ${title || 'Notes'}`,
        content: analysis.memory_fact,
        importance: 4,
        source: 'meeting-copilot',
      });
    }

    res.json({ analysis, item: savedRecord, memory: createdMemory });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

apiRouter.post('/calls/dial', async (req, res) => {
  try {
    const result = await initiateOutboundCall(req.body || {});
    res.json(result);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});
