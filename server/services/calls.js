import { db } from '../db.js';
import { getSetting } from './settings.js';

export function listCallsMeetings(type) {
  let sql = 'SELECT * FROM calls_meetings';
  const params = [];
  if (type && type !== 'all') {
    sql += ' WHERE type = ?';
    params.push(type);
  }
  sql += ' ORDER BY created_at DESC';
  return db.prepare(sql).all(...params).map((row) => ({
    ...row,
    action_items: safeJsonParse(row.action_items, []),
  }));
}

function safeJsonParse(str, fallback) {
  try {
    return str ? JSON.parse(str) : fallback;
  } catch {
    return fallback;
  }
}

export function createCallMeeting({
  type = 'meeting',
  title,
  contact_name = '',
  contact_phone = '',
  status = 'completed',
  transcript = '',
  summary = '',
  action_items = [],
  brief = '',
  duration_sec = 0,
}) {
  if (!title) throw new Error('Title is required');
  const now = new Date().toISOString();
  const res = db.prepare(
    `INSERT INTO calls_meetings (type, title, contact_name, contact_phone, status, transcript, summary, action_items, brief, duration_sec, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    type,
    title.trim(),
    contact_name,
    contact_phone,
    status,
    transcript,
    summary,
    JSON.stringify(action_items || []),
    brief,
    duration_sec || 0,
    now
  );
  const created = db.prepare('SELECT * FROM calls_meetings WHERE id = ?').get(res.lastInsertRowid);
  return { ...created, action_items: safeJsonParse(created.action_items, []) };
}

export function updateCallMeeting(id, patch) {
  const existing = db.prepare('SELECT * FROM calls_meetings WHERE id = ?').get(id);
  if (!existing) return null;

  const actionItemsJson =
    patch.action_items !== undefined ? JSON.stringify(patch.action_items) : existing.action_items;

  db.prepare(
    `UPDATE calls_meetings
     SET title = ?, contact_name = ?, contact_phone = ?, status = ?, transcript = ?, summary = ?, action_items = ?, brief = ?, duration_sec = ?
     WHERE id = ?`
  ).run(
    patch.title ?? existing.title,
    patch.contact_name ?? existing.contact_name,
    patch.contact_phone ?? existing.contact_phone,
    patch.status ?? existing.status,
    patch.transcript ?? existing.transcript,
    patch.summary ?? existing.summary,
    actionItemsJson,
    patch.brief ?? existing.brief,
    patch.duration_sec ?? existing.duration_sec,
    id
  );
  const updated = db.prepare('SELECT * FROM calls_meetings WHERE id = ?').get(id);
  return { ...updated, action_items: safeJsonParse(updated.action_items, []) };
}

export function deleteCallMeeting(id) {
  const res = db.prepare('DELETE FROM calls_meetings WHERE id = ?').run(id);
  return res.changes > 0;
}

export async function initiateOutboundCall({ to, contactName = 'Contact', purpose = 'Executive check-in', twimlMessage }) {
  if (!to) throw new Error('Destination phone number is required');

  const sid = getSetting('TWILIO_ACCOUNT_SID', '');
  const token = getSetting('TWILIO_AUTH_TOKEN', '');
  const from = getSetting('TWILIO_FROM_NUMBER', '');

  if (sid && token && from) {
    const sayText = twimlMessage || `Hello ${contactName}. This is ULTRON calling regarding ${purpose}.`;
    const twiml = `<Response><Say voice="alice">${sayText.replace(/[<>&]/g, '')}</Say></Response>`;
    const body = new URLSearchParams({ To: to, From: from, Twiml: twiml });
    const auth = Buffer.from(`${sid}:${token}`).toString('base64');

    const res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(sid)}/Calls.json`, {
      method: 'POST',
      headers: {
        Authorization: `Basic ${auth}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: body.toString(),
      signal: AbortSignal.timeout(8000),
    });

    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.message || `Twilio error ${res.status}`);
    }

    const record = createCallMeeting({
      type: 'call',
      title: `Outbound Call: ${contactName}`,
      contact_name: contactName,
      contact_phone: to,
      status: 'dialed_twilio',
      summary: `Twilio call dispatched (SID: ${data.sid}). Purpose: ${purpose}`,
      brief: sayText,
    });

    return { mode: 'twilio', twilioSid: data.sid, record };
  }

  // Fallback: log call + return tel: URI so Android/Desktop dialer can launch directly
  const record = createCallMeeting({
    type: 'call',
    title: `Call: ${contactName}`,
    contact_name: contactName,
    contact_phone: to,
    status: 'ready_tel',
    summary: `Call logged & ready via device dialer (tel:${to}). Purpose: ${purpose}`,
    brief: twimlMessage || `Talking points for ${contactName}: ${purpose}`,
  });

  return {
    mode: 'device_tel',
    telUri: `tel:${to.replace(/\s+/g, '')}`,
    record,
    note: 'Twilio credentials not set — use device dialer link or add Twilio in Settings for server-side PSTN calling.',
  };
}
