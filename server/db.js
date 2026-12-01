import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dataDir = process.env.ULTRON_DATA_DIR
  ? path.resolve(process.env.ULTRON_DATA_DIR)
  : path.resolve(__dirname, '..', 'data');
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

const dbPath = path.join(dataDir, 'ultron.db');
export const db = new DatabaseSync(dbPath);

db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;

  CREATE TABLE IF NOT EXISTS settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS memories (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    category TEXT NOT NULL DEFAULT 'general',
    title TEXT NOT NULL,
    content TEXT NOT NULL,
    importance INTEGER NOT NULL DEFAULT 3,
    pinned INTEGER NOT NULL DEFAULT 0,
    source TEXT NOT NULL DEFAULT 'user',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS conversations (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    role TEXT NOT NULL,
    content TEXT NOT NULL,
    tool_calls TEXT,
    audio_used TEXT,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS watchlist (
    symbol TEXT PRIMARY KEY,
    label TEXT,
    added_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS calendar_events (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    external_id TEXT,
    title TEXT NOT NULL,
    description TEXT,
    start_time TEXT NOT NULL,
    end_time TEXT NOT NULL,
    location TEXT,
    attendees TEXT,
    source TEXT NOT NULL DEFAULT 'local',
    meeting_link TEXT,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS calls_meetings (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    type TEXT NOT NULL DEFAULT 'meeting',
    title TEXT NOT NULL,
    contact_name TEXT,
    contact_phone TEXT,
    status TEXT NOT NULL DEFAULT 'completed',
    transcript TEXT,
    summary TEXT,
    action_items TEXT,
    brief TEXT,
    duration_sec INTEGER DEFAULT 0,
    created_at TEXT NOT NULL
  );
`);

function seedInitialData() {
  const now = new Date().toISOString();

  const watchlistCount = db.prepare('SELECT COUNT(*) as c FROM watchlist').get().c;
  if (watchlistCount === 0) {
    const insertTicker = db.prepare(
      'INSERT OR IGNORE INTO watchlist (symbol, label, added_at) VALUES (?, ?, ?)'
    );
    const defaults = [
      ['SPY', 'S&P 500 ETF'],
      ['QQQ', 'Nasdaq 100 ETF'],
      ['NVDA', 'NVIDIA Corp'],
      ['AAPL', 'Apple Inc'],
      ['MSFT', 'Microsoft Corp'],
      ['TSLA', 'Tesla Inc'],
      ['AMZN', 'Amazon.com'],
      ['BTC-USD', 'Bitcoin USD'],
    ];
    for (const [sym, label] of defaults) {
      insertTicker.run(sym, label, now);
    }
  }

  const memoryCount = db.prepare('SELECT COUNT(*) as c FROM memories').get().c;
  if (memoryCount === 0) {
    const insertMemory = db.prepare(
      'INSERT INTO memories (category, title, content, importance, pinned, source, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
    );
    insertMemory.run(
      'preference',
      'Briefing Format',
      'User prefers concise, high-signal executive briefings first thing in the morning: pre-market movers, calendar conflicts, and top YouTube performance takeaways.',
      5,
      1,
      'system',
      now,
      now
    );
    insertMemory.run(
      'finance',
      'Core Watchlist Focus',
      'Monitor AI semiconductors (NVDA), mega-cap tech (MSFT, AAPL, AMZN), and index futures proxies (SPY, QQQ) during pre-market hours.',
      4,
      1,
      'system',
      now,
      now
    );
    insertMemory.run(
      'voice',
      'ULTRON Persona',
      'Respond with sharp, calm, loyal tactical precision. Keep spoken replies crisp (2-4 sentences unless a detailed report is requested).',
      5,
      1,
      'system',
      now,
      now
    );
  }

  const eventCount = db.prepare('SELECT COUNT(*) as c FROM calendar_events').get().c;
  if (eventCount === 0) {
    const today = new Date();
    const atHour = (dayOffset, hour, minute = 0) => {
      const d = new Date(today);
      d.setDate(d.getDate() + dayOffset);
      d.setHours(hour, minute, 0, 0);
      return d.toISOString();
    };
    const insertEvent = db.prepare(
      `INSERT INTO calendar_events (title, description, start_time, end_time, location, attendees, source, meeting_link, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );
    insertEvent.run(
      'Pre-Market Portfolio & Risk Review',
      'Review overnight futures, earnings catalysts, and position sizing before market open.',
      atHour(0, 8, 30),
      atHour(0, 9, 0),
      'ULTRON Command Desk',
      'Self',
      'local',
      '',
      now
    );
    insertEvent.run(
      'YouTube Content Pipeline Sync',
      'Finalize Q4 video hooks, thumbnail A/B test review, and upload cadence.',
      atHour(0, 14, 0),
      atHour(0, 14, 45),
      'Google Meet',
      'Alex Rivera, Maya Chen',
      'local',
      'https://meet.google.com',
      now
    );
    insertEvent.run(
      'Investor & Partner Strategy Call',
      'Quarterly metrics walkthrough, AI roadmap, and distribution milestones.',
      atHour(1, 10, 30),
      atHour(1, 11, 15),
      'Phone / Video Bridge',
      'Marcus Vance',
      'local',
      '',
      now
    );
  }

  const callsCount = db.prepare('SELECT COUNT(*) as c FROM calls_meetings').get().c;
  if (callsCount === 0) {
    const insertCall = db.prepare(
      `INSERT INTO calls_meetings (type, title, contact_name, contact_phone, status, transcript, summary, action_items, brief, duration_sec, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );
    insertCall.run(
      'meeting',
      'Q4 Growth & Creator Funnel Sync',
      'Alex Rivera',
      '+15550192834',
      'completed',
      'Alex: Our last deep-dive video hit 8.4% CTR in the first 12 hours.\nYou: Let us double down on AI automation breakdowns and publish Tuesday/Friday.\nAlex: Agreed, I will send the updated thumbnail variants by 5 PM.',
      'Reviewed strong 8.4% CTR on recent AI deep-dive; aligned on a Tuesday/Friday publishing cadence.',
      JSON.stringify([
        { task: 'Review thumbnail variants from Alex by 5 PM', owner: 'You', done: false },
        { task: 'Draft Tuesday AI automation script outline', owner: 'Alex Rivera', done: true },
      ]),
      'Focus on retention in the first 45 seconds and lock Tuesday release slot.',
      1260,
      now
    );
    insertCall.run(
      'call',
      'Broker Desk Pre-Market Check-in',
      'Marcus Vance',
      '+15550147721',
      'planned',
      '',
      'Scheduled outbound call to review hedging collars and pre-market volatility.',
      JSON.stringify([
        { task: 'Confirm NVDA & SPY pre-market levels before dialing', owner: 'ULTRON', done: false },
      ]),
      'Key talking points: 1) Overnight semiconductor strength 2) SPY support/resistance levels 3) Risk budget for the week.',
      0,
      now
    );
  }
}

seedInitialData();
