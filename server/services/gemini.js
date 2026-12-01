import { db } from '../db.js';
import { getSetting } from './settings.js';
import { createMemory, getMemoryContextForPrompt, listMemories } from './memory.js';
import { getPreMarketReport } from './stocks.js';
import { getYouTubeAnalytics } from './youtube.js';
import { createCalendarEvent, getUpcomingEventsText, listCalendarEvents } from './calendar.js';
import { createCallMeeting, listCallsMeetings } from './calls.js';

const FALLBACK_MODELS = [
  'gemini-3-flash-preview',
  'gemini-flash-latest',
  'gemini-3.1-flash-lite',
  'gemini-3.1-pro-preview',
];

const ULTRON_TOOLS = [
  {
    functionDeclarations: [
      {
        name: 'save_memory',
        description: 'Persist an important fact, preference, person, stock note, or reminder into long-term SQLite memory.',
        parameters: {
          type: 'OBJECT',
          properties: {
            category: {
              type: 'STRING',
              description: 'One of: preference, person, project, finance, meeting, voice, general',
            },
            title: { type: 'STRING', description: 'Short 3-6 word memory title' },
            content: { type: 'STRING', description: 'Detailed memory content to remember' },
            importance: { type: 'INTEGER', description: 'Priority 1 to 5 (5 = critical)' },
            pinned: { type: 'BOOLEAN', description: 'Whether to pin this memory into core context' },
          },
          required: ['title', 'content'],
        },
      },
      {
        name: 'search_memory',
        description: 'Search ULTRON persistent memory for past notes, contacts, or preferences.',
        parameters: {
          type: 'OBJECT',
          properties: {
            query: { type: 'STRING', description: 'Search keyword or phrase' },
          },
          required: ['query'],
        },
      },
      {
        name: 'get_premarket_report',
        description: 'Fetch pre-market stock quotes, gap percentages, and market tone for the watchlist or specific tickers.',
        parameters: {
          type: 'OBJECT',
          properties: {
            symbols: {
              type: 'ARRAY',
              items: { type: 'STRING' },
              description: 'Optional list of ticker symbols like NVDA, SPY, QQQ. Omit to scan full watchlist.',
            },
          },
        },
      },
      {
        name: 'get_youtube_analytics',
        description: 'Fetch YouTube channel performance metrics, views, watch hours, CTR, and top videos.',
        parameters: {
          type: 'OBJECT',
          properties: {
            days: { type: 'INTEGER', description: 'Lookback window in days (7, 28, or 90)' },
          },
        },
      },
      {
        name: 'get_calendar_events',
        description: 'Read upcoming calendar events and meetings.',
        parameters: {
          type: 'OBJECT',
          properties: {
            daysAhead: { type: 'INTEGER', description: 'Number of days ahead to check (default 7)' },
          },
        },
      },
      {
        name: 'create_calendar_event',
        description: 'Schedule a new event or meeting on the synced calendar.',
        parameters: {
          type: 'OBJECT',
          properties: {
            title: { type: 'STRING', description: 'Event title' },
            start_time: { type: 'STRING', description: 'ISO 8601 start date-time string' },
            end_time: { type: 'STRING', description: 'Optional ISO 8601 end date-time string' },
            location: { type: 'STRING', description: 'Location or call link' },
            attendees: { type: 'STRING', description: 'Comma-separated attendee names' },
            description: { type: 'STRING', description: 'Agenda or notes' },
          },
          required: ['title', 'start_time'],
        },
      },
      {
        name: 'log_call_or_meeting',
        description: 'Log a call brief, meeting summary, or action item into the Calls & Meetings module.',
        parameters: {
          type: 'OBJECT',
          properties: {
            type: { type: 'STRING', description: 'call or meeting' },
            title: { type: 'STRING', description: 'Call or meeting title' },
            contact_name: { type: 'STRING', description: 'Contact person name' },
            contact_phone: { type: 'STRING', description: 'Phone number if applicable' },
            summary: { type: 'STRING', description: 'Brief summary or talking points' },
          },
          required: ['title'],
        },
      },
    ],
  },
];

async function executeToolCall(name, args = {}) {
  switch (name) {
    case 'save_memory': {
      const mem = createMemory({
        category: args.category || 'general',
        title: args.title,
        content: args.content,
        importance: args.importance || 4,
        pinned: Boolean(args.pinned),
        source: 'ultron-auto',
      });
      return { ok: true, memory: mem };
    }
    case 'search_memory': {
      const results = listMemories({ query: args.query, limit: 12 });
      return { ok: true, count: results.length, results };
    }
    case 'get_premarket_report': {
      const report = await getPreMarketReport(args.symbols);
      return { ok: true, report };
    }
    case 'get_youtube_analytics': {
      const analytics = await getYouTubeAnalytics(args.days || 28);
      return { ok: true, analytics };
    }
    case 'get_calendar_events': {
      const now = new Date();
      const days = Number(args.daysAhead) || 7;
      const to = new Date(now.getTime() + days * 86400000).toISOString();
      const events = listCalendarEvents({ from: now.toISOString(), to });
      return { ok: true, events };
    }
    case 'create_calendar_event': {
      const event = createCalendarEvent(args);
      return { ok: true, event };
    }
    case 'log_call_or_meeting': {
      const record = createCallMeeting({
        type: args.type || 'call',
        title: args.title,
        contact_name: args.contact_name || '',
        contact_phone: args.contact_phone || '',
        status: 'planned',
        summary: args.summary || '',
        brief: args.summary || '',
      });
      return { ok: true, record };
    }
    default:
      return { ok: false, error: `Unknown tool: ${name}` };
  }
}

export async function callGeminiRaw({ contents, systemInstruction, tools, temperature = 0.65, responseMimeType }) {
  const apiKey = getSetting('GEMINI_API_KEY', '');
  if (!apiKey) {
    throw new Error('Gemini API key is not configured in Settings.');
  }

  const preferred = getSetting('GEMINI_MODEL', 'gemini-3-flash-preview');
  const candidates = [preferred, ...FALLBACK_MODELS.filter((m) => m !== preferred)];

  let lastError = null;
  for (const model of candidates) {
    const body = {
      contents,
      generationConfig: {
        temperature,
        ...(responseMimeType ? { responseMimeType } : {}),
      },
    };
    if (systemInstruction) {
      body.systemInstruction = { parts: [{ text: systemInstruction }] };
    }
    if (tools) {
      body.tools = tools;
    }

    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
        {
          method: 'POST',
          headers: {
            'x-goog-api-key': apiKey,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(body),
          signal: AbortSignal.timeout(25000),
        }
      );

      const json = await res.json();
      if (!res.ok) {
        const msg = json?.error?.message || `HTTP ${res.status}`;
        lastError = new Error(`${model}: ${msg}`);
        if ([404, 429, 500, 503].includes(res.status)) {
          continue;
        }
        throw lastError;
      }

      return { model, data: json };
    } catch (err) {
      lastError = err;
    }
  }

  throw lastError || new Error('All Gemini models failed to respond');
}

function buildSystemInstruction() {
  const assistantName = getSetting('ASSISTANT_NAME', 'ULTRON');
  const userName = getSetting('USER_NAME', 'Commander');
  const memoryCtx = getMemoryContextForPrompt(18);
  const scheduleCtx = getUpcomingEventsText(6);
  const recentCalls = listCallsMeetings('all')
    .slice(0, 4)
    .map((c) => `- [${c.type.toUpperCase()}] ${c.title} (${c.status}): ${c.summary || 'No summary'}`)
    .join('\n');

  return `You are ${assistantName}, an elite, razor-sharp executive voice assistant serving ${userName}.
Current local timestamp: ${new Date().toString()}.

PERSONALITY & VOICE STYLE:
- Speak naturally for ElevenLabs voice synthesis: clear, confident, tactical, zero fluff, no markdown asterisks or emojis in spoken text.
- Keep normal replies concise (2-4 crisp sentences) unless the user asks for an in-depth report.
- Proactively call tools whenever the user asks about stocks/pre-market, YouTube analytics, calendar/schedule, calls/meetings, or says "remember" / shares a durable preference or fact.
- When data is marked DEMO mode, mention briefly if relevant that live API keys can be added in Settings, while still giving a crisp executive briefing.

PERSISTENT MEMORY VAULT:
${memoryCtx}

UPCOMING CALENDAR:
${scheduleCtx}

RECENT CALLS & MEETINGS:
${recentCalls || 'None logged yet.'}`;
}

export function getConversationHistory(limit = 30) {
  const rows = db
    .prepare('SELECT id, role, content, tool_calls, audio_used, created_at FROM conversations ORDER BY id DESC LIMIT ?')
    .all(limit)
    .reverse();

  return rows.map((r) => ({
    ...r,
    tool_calls: r.tool_calls ? JSON.parse(r.tool_calls) : [],
  }));
}

export function clearConversationHistory() {
  db.prepare('DELETE FROM conversations').run();
}

export async function chatWithUltron({ message }) {
  if (!message || !message.trim()) throw new Error('Message is required');

  const now = new Date().toISOString();
  db.prepare('INSERT INTO conversations (role, content, tool_calls, created_at) VALUES (?, ?, ?, ?)').run(
    'user',
    message.trim(),
    '[]',
    now
  );

  const recent = db
    .prepare('SELECT role, content FROM conversations ORDER BY id DESC LIMIT 12')
    .all()
    .reverse();

  const contents = recent.map((m) => ({
    role: m.role === 'assistant' ? 'model' : 'user',
    parts: [{ text: m.content }],
  }));

  const systemInstruction = buildSystemInstruction();
  const executedTools = [];
  let usedModel = '';
  let finalText = '';

  for (let hop = 0; hop < 4; hop++) {
    const { model, data } = await callGeminiRaw({
      contents,
      systemInstruction,
      tools: ULTRON_TOOLS,
    });
    usedModel = model;

    const candidate = data?.candidates?.[0];
    const parts = candidate?.content?.parts || [];
    const fnCalls = parts.filter((p) => p.functionCall);

    if (fnCalls.length === 0) {
      finalText = parts
        .filter((p) => typeof p.text === 'string')
        .map((p) => p.text)
        .join('\n')
        .trim();
      break;
    }

    // Append model turn including thoughtSignature/functionCall parts
    contents.push({ role: 'model', parts });

    const fnResponses = [];
    for (const part of fnCalls) {
      const { name, args } = part.functionCall;
      const result = await executeToolCall(name, args);
      executedTools.push({ name, args, ok: result.ok !== false });
      fnResponses.push({
        functionResponse: {
          name,
          response: result,
        },
      });
    }

    contents.push({ role: 'user', parts: fnResponses });
  }

  if (!finalText) {
    finalText = 'Command executed, though no verbal summary was returned.';
  }

  const replyTime = new Date().toISOString();
  const insertRes = db
    .prepare('INSERT INTO conversations (role, content, tool_calls, created_at) VALUES (?, ?, ?, ?)')
    .run('assistant', finalText, JSON.stringify(executedTools), replyTime);

  return {
    id: insertRes.lastInsertRowid,
    role: 'assistant',
    content: finalText,
    tool_calls: executedTools,
    model: usedModel,
    created_at: replyTime,
  };
}

export async function generateMorningBriefing() {
  const [stocks, youtube] = await Promise.all([getPreMarketReport(), getYouTubeAnalytics(28)]);
  const schedule = getUpcomingEventsText(6);
  const memoryCtx = getMemoryContextForPrompt(10);

  const prompt = `Deliver my unified ULTRON Executive Morning Briefing right now in natural spoken prose (no markdown bullets or asterisks, 5-7 crisp sentences max).
Cover:
1. Pre-market tone (${stocks.marketTone}) and top movers from: ${JSON.stringify(stocks.quotes.slice(0, 5).map((q) => ({ s: q.symbol, p: q.preMarketPrice, gap: q.preMarketGapPct })))}
2. Today's calendar priorities: ${schedule}
3. YouTube channel pulse (${youtube.channel.title}: ${youtube.kpis.views} views, ${youtube.kpis.watchTimeHours} watch hrs)
4. Any relevant reminder from memory: ${memoryCtx}`;

  const { model, data } = await callGeminiRaw({
    contents: [{ role: 'user', parts: [{ text: prompt }] }],
    systemInstruction: buildSystemInstruction(),
    temperature: 0.55,
  });

  const text =
    data?.candidates?.[0]?.content?.parts
      ?.map((p) => p.text || '')
      .join('\n')
      .trim() || 'Morning briefing ready.';

  return { text, model, stocks, youtube };
}

export async function analyzeMeetingTranscript({ title, transcript, contactName }) {
  const prompt = `Analyze this meeting/call transcript and return ONLY valid JSON with this exact schema:
{
  "summary": "2-3 sentence executive summary",
  "brief": "1-2 sentence follow-up talking points",
  "action_items": [{"task": "...", "owner": "...", "done": false}],
  "memory_fact": "One durable insight worth remembering long-term, or empty string"
}
Title: ${title}
Contact: ${contactName || 'Unknown'}
Transcript:
${transcript}`;

  const { data } = await callGeminiRaw({
    contents: [{ role: 'user', parts: [{ text: prompt }] }],
    responseMimeType: 'application/json',
    temperature: 0.3,
  });

  const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text || '{}';
  try {
    return JSON.parse(rawText);
  } catch {
    return {
      summary: rawText.slice(0, 400),
      brief: '',
      action_items: [],
      memory_fact: '',
    };
  }
}

export async function generateStockBrief(report) {
  const prompt = `Give a sharp 3-4 sentence spoken pre-market briefing based on this data (plain prose, no markdown):
Market Tone: ${report.marketTone}
Quotes: ${JSON.stringify(report.quotes.map((q) => ({ symbol: q.symbol, preMarket: q.preMarketPrice, gapPct: q.preMarketGapPct, catalyst: q.catalyst })))}`;

  const { data } = await callGeminiRaw({
    contents: [{ role: 'user', parts: [{ text: prompt }] }],
    systemInstruction: buildSystemInstruction(),
    temperature: 0.5,
  });
  return data?.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join(' ').trim() || '';
}

export async function generateYouTubeBrief(analytics) {
  const prompt = `Give a sharp 3-4 sentence spoken YouTube strategy insight & next video recommendation based on this channel data (plain prose, no markdown):
Channel: ${analytics.channel.title} (${analytics.channel.subscribers} subs)
KPIs: ${JSON.stringify(analytics.kpis)}
Top Videos: ${JSON.stringify(analytics.topVideos.slice(0, 3))}`;

  const { data } = await callGeminiRaw({
    contents: [{ role: 'user', parts: [{ text: prompt }] }],
    systemInstruction: buildSystemInstruction(),
    temperature: 0.6,
  });
  return data?.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join(' ').trim() || '';
}
