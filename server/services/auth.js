import crypto from 'node:crypto';
import { db } from '../db.js';
import { getSetting } from './settings.js';

const TOKEN_TTL_MS = 7 * 24 * 60 * 60 * 1000;

function getSigningKey() {
  const row = db.prepare('SELECT value FROM settings WHERE key = ?').get('_SESSION_SECRET');
  if (row?.value) return row.value;
  const generated = crypto.randomBytes(32).toString('hex');
  db.prepare(
    'INSERT OR REPLACE INTO settings (key, value, updated_at) VALUES (?, ?, ?)'
  ).run('_SESSION_SECRET', generated, new Date().toISOString());
  return generated;
}

export function getConfiguredPasscode() {
  return getSetting('ULTRON_PASSCODE', '').trim();
}

function sha256(val) {
  return crypto.createHash('sha256').update(String(val)).digest();
}

export function verifyPasscode(candidate) {
  const expected = getConfiguredPasscode();
  if (!expected) return true;
  if (!candidate || typeof candidate !== 'string') return false;
  return crypto.timingSafeEqual(sha256(candidate.trim()), sha256(expected));
}

function signToken(passcode) {
  const exp = Date.now() + TOKEN_TTL_MS;
  const nonce = crypto.randomBytes(12).toString('hex');
  const payload = `${exp}.${nonce}`;
  const hmacKey = crypto
    .createHash('sha256')
    .update(`${getSigningKey()}:${passcode}`)
    .digest();
  const sig = crypto.createHmac('sha256', hmacKey).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

export function verifyToken(token) {
  const passcode = getConfiguredPasscode();
  if (!passcode) return true;
  if (!token || typeof token !== 'string') return false;

  const parts = token.split('.');
  if (parts.length !== 3) return false;
  const [expStr, nonce, sig] = parts;
  const exp = Number(expStr);
  if (!Number.isFinite(exp) || Date.now() > exp) return false;

  const payload = `${expStr}.${nonce}`;
  const hmacKey = crypto
    .createHash('sha256')
    .update(`${getSigningKey()}:${passcode}`)
    .digest();
  const expectedSig = crypto.createHmac('sha256', hmacKey).update(payload).digest('base64url');

  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length) return false;
  return crypto.timingSafeEqual(sigBuf, expBuf);
}

export function extractToken(req) {
  const headerToken = req.headers['x-ultron-token'];
  if (typeof headerToken === 'string' && headerToken.trim()) {
    return headerToken.trim();
  }
  const cookieHeader = req.headers.cookie || '';
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const k = part.slice(0, idx).trim();
    const v = part.slice(idx + 1).trim();
    if (k === 'ultron_session' && v) {
      return decodeURIComponent(v);
    }
  }
  return '';
}

export function issueSession(req, res) {
  const passcode = getConfiguredPasscode();
  const token = signToken(passcode);
  const isHttps = req.secure || req.headers['x-forwarded-proto'] === 'https';
  res.cookie('ultron_session', token, {
    httpOnly: true,
    sameSite: isHttps ? 'none' : 'lax',
    secure: Boolean(isHttps),
    maxAge: TOKEN_TTL_MS,
    path: '/',
  });
  return token;
}

export function clearSession(res) {
  res.clearCookie('ultron_session', { path: '/' });
}

export function isAuthenticated(req) {
  const passcode = getConfiguredPasscode();
  if (!passcode) return true;
  return verifyToken(extractToken(req));
}

export function requireAuth(req, res, next) {
  if (req.path === '/health' || req.path.startsWith('/auth/')) {
    return next();
  }
  if (!isAuthenticated(req)) {
    return res.status(401).json({ error: 'Passcode required', locked: true });
  }
  return next();
}
