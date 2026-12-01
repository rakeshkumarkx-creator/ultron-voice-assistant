import { createServer } from 'node:http';
import { readFile, mkdir, writeFile, stat } from 'node:fs/promises';
import { createReadStream } from 'node:fs';
import { extname, join, resolve } from 'node:path';

const root = new URL('.', import.meta.url).pathname;
const publicDir = join(root, 'public');
const dataDir = join(root, 'data');
const memoryFile = join(dataDir, 'memory.json');
const env = Object.fromEntries((await readFile(join(root, '.env'), 'utf8').catch(() => '')).split(/\r?\n/).map(line => line.trim()).filter(line => line && !line.startsWith('#')).map(line => { const i = line.indexOf('='); return [line.slice(0, i), line.slice(i + 1)]; }));
const mime = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.json': 'application/json' };

async function memories() { return JSON.parse(await readFile(memoryFile, 'utf8').catch(() => '[]')); }
async function saveMemories(items) { await mkdir(dataDir, { recursive: true }); await writeFile(memoryFile, JSON.stringify(items.slice(0, 200), null, 2)); }
function json(res, status, body) { res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }); res.end(JSON.stringify(body)); }
async function body(req) { let value = ''; for await (const chunk of req) value += chunk; return value ? JSON.parse(value) : {}; }
function configured(value) { return Boolean(value && value.trim()); }

async function gemini(message, context) {
  if (!configured(env.GEMINI_API_KEY)) return { text: 'Gemini is not connected yet. Add GEMINI_API_KEY to .env, then restart ULTRON.' };
  const system = `You are ULTRON, a concise, capable personal voice assistant. You help with calls, meetings, markets, calendar, YouTube, and personal organization. Current persistent memory: ${JSON.stringify(context.slice(0, 12))}. Never claim an action happened unless the app confirmed it.`;
  const model = env.GEMINI_MODEL || 'gemini-2.0-flash';
  const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(env.GEMINI_API_KEY)}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ system_instruction: { parts: [{ text: system }] }, contents: [{ role: 'user', parts: [{ text: message }] }] }) });
  const result = await response.json();
  if (!response.ok) throw new Error(result?.error?.message || 'Gemini request failed');
  return { text: result.candidates?.[0]?.content?.parts?.map(p => p.text || '').join('') || 'No response returned.' };
}

const server = createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  try {
    if (req.method === 'GET' && url.pathname === '/api/status') return json(res, 200, { elevenLabs: configured(env.ELEVENLABS_API_KEY), gemini: configured(env.GEMINI_API_KEY), markets: configured(env.FINNHUB_API_KEY), youtube: configured(env.YOUTUBE_API_KEY), calendar: configured(env.GOOGLE_CLIENT_ID) });
    if (req.method === 'GET' && url.pathname === '/api/memory') return json(res, 200, await memories());
    if (req.method === 'POST' && url.pathname === '/api/memory') { const input = await body(req); const items = await memories(); const item = { id: crypto.randomUUID(), text: String(input.text || '').slice(0, 1000), createdAt: new Date().toISOString(), type: input.type || 'note' }; items.unshift(item); await saveMemories(items); return json(res, 201, item); }
    if (req.method === 'DELETE' && url.pathname.startsWith('/api/memory/')) { const id = url.pathname.split('/').pop(); await saveMemories((await memories()).filter(item => item.id !== id)); return json(res, 204, {}); }
    if (req.method === 'POST' && url.pathname === '/api/chat') { const input = await body(req); const history = await memories(); const answer = await gemini(String(input.message || '').slice(0, 6000), history); return json(res, 200, answer); }
    if (req.method === 'POST' && url.pathname === '/api/speak') {
      if (!configured(env.ELEVENLABS_API_KEY)) return json(res, 503, { error: 'ElevenLabs is not configured.' });
      const input = await body(req); const voice = env.ELEVENLABS_VOICE_ID || '21m00Tcm4TlvDq8ikWAM';
      const upstream = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${voice}/stream`, { method: 'POST', headers: { 'xi-api-key': env.ELEVENLABS_API_KEY, 'Content-Type': 'application/json', Accept: 'audio/mpeg' }, body: JSON.stringify({ text: String(input.text || '').slice(0, 4000), model_id: 'eleven_multilingual_v2' }) });
      if (!upstream.ok) return json(res, upstream.status, { error: 'ElevenLabs request failed.' });
      res.writeHead(200, { 'Content-Type': 'audio/mpeg', 'Cache-Control': 'no-store' }); for await (const chunk of upstream.body) res.write(chunk); return res.end();
    }
    if (req.method === 'GET' && url.pathname === '/api/market') {
      if (!configured(env.FINNHUB_API_KEY)) return json(res, 200, { live: false, report: [{ symbol: 'S&P 500 futures', value: '5,942.25', move: '+0.31%' }, { symbol: 'NASDAQ futures', value: '21,421.00', move: '+0.48%' }, { symbol: 'WTI crude', value: '$68.19', move: '-0.22%' }], note: 'Demo data — add FINNHUB_API_KEY for live data.' });
      const symbols = ['SPY', 'QQQ', 'AAPL']; const quotes = await Promise.all(symbols.map(async symbol => { const r = await fetch(`https://finnhub.io/api/v1/quote?symbol=${symbol}&token=${env.FINNHUB_API_KEY}`); const q = await r.json(); return { symbol, value: `$${q.c?.toFixed(2) ?? '—'}`, move: `${q.dp >= 0 ? '+' : ''}${q.dp?.toFixed(2) ?? '—'}%` }; })); return json(res, 200, { live: true, report: quotes, note: 'Live Finnhub market snapshot.' });
    }
    const safePath = url.pathname === '/' ? 'index.html' : url.pathname.replace(/^\/+/, ''); const file = resolve(publicDir, safePath); if (!file.startsWith(`${publicDir}/`)) return json(res, 403, { error: 'Forbidden' }); const info = await stat(file); if (!info.isFile()) throw new Error('Not found'); res.writeHead(200, { 'Content-Type': mime[extname(file)] || 'application/octet-stream' }); createReadStream(file).pipe(res);
  } catch (error) { if (String(error.message) === 'Not found' || error.code === 'ENOENT') return json(res, 404, { error: 'Not found' }); console.error(error); return json(res, 500, { error: error.message || 'Server error' }); }
});
server.listen(process.env.PORT || 3000, '0.0.0.0', () => console.log('ULTRON running at http://localhost:3000'));
