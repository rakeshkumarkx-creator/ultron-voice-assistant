import { db } from '../db.js';

const SETTING_KEYS = [
  'GEMINI_API_KEY',
  'GEMINI_MODEL',
  'ELEVENLABS_API_KEY',
  'ELEVENLABS_VOICE_ID',
  'ELEVENLABS_STABILITY',
  'ELEVENLABS_SIMILARITY',
  'FINNHUB_API_KEY',
  'YOUTUBE_API_KEY',
  'YOUTUBE_CHANNEL_ID',
  'GOOGLE_CALENDAR_ICS_URL',
  'GOOGLE_CALENDAR_TOKEN',
  'GOOGLE_CALENDAR_ID',
  'TWILIO_ACCOUNT_SID',
  'TWILIO_AUTH_TOKEN',
  'TWILIO_FROM_NUMBER',
  'ASSISTANT_NAME',
  'USER_NAME',
  'ULTRON_PASSCODE',
];

const SECRET_KEYS = new Set([
  'GEMINI_API_KEY',
  'ELEVENLABS_API_KEY',
  'FINNHUB_API_KEY',
  'YOUTUBE_API_KEY',
  'GOOGLE_CALENDAR_TOKEN',
  'TWILIO_AUTH_TOKEN',
  'ULTRON_PASSCODE',
]);

export function getSetting(key, fallback = '') {
  const row = db.prepare('SELECT value FROM settings WHERE key = ?').get(key);
  if (row && row.value !== '') return row.value;
  if (process.env[key]) return process.env[key];
  return fallback;
}

export function setSetting(key, value) {
  const now = new Date().toISOString();
  db.prepare(
    `INSERT INTO settings (key, value, updated_at)
     VALUES (?, ?, ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`
  ).run(key, String(value ?? ''), now);
}

export function getAllSettingsRaw() {
  const result = {};
  for (const key of SETTING_KEYS) {
    result[key] = getSetting(key, key === 'ELEVENLABS_VOICE_ID' ? 'pNInz6obpgDQGcFmaJgB' : '');
  }
  if (!result.GEMINI_MODEL) result.GEMINI_MODEL = 'gemini-3-flash-preview';
  if (!result.ELEVENLABS_STABILITY) result.ELEVENLABS_STABILITY = '0.45';
  if (!result.ELEVENLABS_SIMILARITY) result.ELEVENLABS_SIMILARITY = '0.80';
  if (!result.ASSISTANT_NAME) result.ASSISTANT_NAME = 'ULTRON';
  if (!result.USER_NAME) result.USER_NAME = 'Commander';
  return result;
}

function maskSecret(val) {
  if (!val) return '';
  if (val.length <= 8) return '••••••••';
  return `${val.slice(0, 6)}••••${val.slice(-4)}`;
}

export function getPublicSettings() {
  const raw = getAllSettingsRaw();
  const safe = {};
  const configured = {};
  for (const [key, val] of Object.entries(raw)) {
    configured[key] = Boolean(val && val.trim());
    if (SECRET_KEYS.has(key)) {
      safe[key] = maskSecret(val);
    } else {
      safe[key] = val;
    }
  }
  return { settings: safe, configured };
}

export function updateSettings(updates) {
  for (const [key, val] of Object.entries(updates || {})) {
    if (!SETTING_KEYS.includes(key)) continue;
    // Ignore masked placeholders sent back unchanged from UI
    if (typeof val === 'string' && val.includes('••••')) continue;
    setSetting(key, val);
  }
  return getPublicSettings();
}
