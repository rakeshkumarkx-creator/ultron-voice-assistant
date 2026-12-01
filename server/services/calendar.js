import { db } from '../db.js';
import { getSetting } from './settings.js';

export function listCalendarEvents({ from, to } = {}) {
  let sql = 'SELECT * FROM calendar_events WHERE 1=1';
  const params = [];
  if (from) {
    sql += ' AND end_time >= ?';
    params.push(from);
  }
  if (to) {
    sql += ' AND start_time <= ?';
    params.push(to);
  }
  sql += ' ORDER BY start_time ASC';
  return db.prepare(sql).all(...params);
}

export function createCalendarEvent({
  title,
  description = '',
  start_time,
  end_time,
  location = '',
  attendees = '',
  meeting_link = '',
  source = 'local',
  external_id = null,
}) {
  if (!title || !start_time) throw new Error('Title and start_time are required');
  const startIso = new Date(start_time).toISOString();
  const endIso = end_time
    ? new Date(end_time).toISOString()
    : new Date(new Date(startIso).getTime() + 30 * 60000).toISOString();
  const now = new Date().toISOString();

  const res = db.prepare(
    `INSERT INTO calendar_events (external_id, title, description, start_time, end_time, location, attendees, source, meeting_link, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(external_id, title.trim(), description, startIso, endIso, location, attendees, source, meeting_link, now);

  return db.prepare('SELECT * FROM calendar_events WHERE id = ?').get(res.lastInsertRowid);
}

export function deleteCalendarEvent(id) {
  const res = db.prepare('DELETE FROM calendar_events WHERE id = ?').run(id);
  return res.changes > 0;
}

function parseIcsDate(raw) {
  if (!raw) return null;
  const clean = raw.replace(/^.*:/, '').trim();
  // YYYYMMDDTHHMMSSZ or YYYYMMDDTHHMMSS
  const m = clean.match(/^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})(Z)?)?$/);
  if (!m) return null;
  const [, y, mo, d, hh = '09', mm = '00', ss = '00', z] = m;
  const iso = `${y}-${mo}-${d}T${hh}:${mm}:${ss}${z ? 'Z' : ''}`;
  const dt = new Date(iso);
  return Number.isNaN(dt.getTime()) ? null : dt.toISOString();
}

function parseIcsEvents(icsText) {
  const unfolded = icsText.replace(/\r?\n[ \t]/g, '');
  const blocks = unfolded.split('BEGIN:VEVENT').slice(1);
  const events = [];

  for (const block of blocks) {
    const endIdx = block.indexOf('END:VEVENT');
    const body = endIdx >= 0 ? block.slice(0, endIdx) : block;
    const lines = body.split(/\r?\n/);
    const map = {};
    for (const line of lines) {
      const colonIdx = line.indexOf(':');
      if (colonIdx === -1) continue;
      const key = line.slice(0, colonIdx).split(';')[0].toUpperCase();
      const val = line.slice(colonIdx + 1).replace(/\\n/g, '\n').replace(/\\,/g, ',');
      map[key] = val;
    }
    const start = parseIcsDate(map.DTSTART);
    if (!start) continue;
    const end = parseIcsDate(map.DTEND) || new Date(new Date(start).getTime() + 45 * 60000).toISOString();
    events.push({
      external_id: map.UID || `${start}-${map.SUMMARY || 'event'}`,
      title: map.SUMMARY || 'Calendar Event',
      description: map.DESCRIPTION || '',
      start_time: start,
      end_time: end,
      location: map.LOCATION || '',
      attendees: '',
      meeting_link: map.URL || '',
    });
  }
  return events;
}

export async function syncExternalCalendar() {
  const icsUrl = getSetting('GOOGLE_CALENDAR_ICS_URL', '');
  const googleToken = getSetting('GOOGLE_CALENDAR_TOKEN', '');
  const googleCalId = getSetting('GOOGLE_CALENDAR_ID', 'primary') || 'primary';

  let synced = [];
  let provider = 'none';

  if (googleToken) {
    provider = 'google-oauth';
    const timeMin = new Date(Date.now() - 7 * 86400000).toISOString();
    const res = await fetch(
      `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(googleCalId)}/events?singleEvents=true&orderBy=startTime&timeMin=${encodeURIComponent(timeMin)}&maxResults=40`,
      {
        headers: { Authorization: `Bearer ${googleToken}` },
        signal: AbortSignal.timeout(8000),
      }
    );
    if (!res.ok) throw new Error(`Google Calendar HTTP ${res.status}`);
    const data = await res.json();
    synced = (data.items || []).map((ev) => ({
      external_id: ev.id,
      title: ev.summary || 'Busy',
      description: ev.description || '',
      start_time: ev.start?.dateTime || new Date(`${ev.start?.date}T09:00:00`).toISOString(),
      end_time: ev.end?.dateTime || new Date(`${ev.end?.date}T10:00:00`).toISOString(),
      location: ev.location || '',
      attendees: (ev.attendees || []).map((a) => a.email).join(', '),
      meeting_link: ev.hangoutLink || '',
    }));
  } else if (icsUrl) {
    provider = 'ics';
    const res = await fetch(icsUrl, { signal: AbortSignal.timeout(8000) });
    if (!res.ok) throw new Error(`ICS feed HTTP ${res.status}`);
    const text = await res.text();
    synced = parseIcsEvents(text).slice(0, 60);
  } else {
    return {
      syncedCount: 0,
      provider: 'local',
      message: 'No external ICS URL or Google OAuth token configured. Managing local SQLite calendar.',
    };
  }

  db.prepare("DELETE FROM calendar_events WHERE source = ?").run(provider);
  const now = new Date().toISOString();
  const stmt = db.prepare(
    `INSERT INTO calendar_events (external_id, title, description, start_time, end_time, location, attendees, source, meeting_link, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );
  for (const ev of synced) {
    stmt.run(
      ev.external_id,
      ev.title,
      ev.description,
      ev.start_time,
      ev.end_time,
      ev.location,
      ev.attendees,
      provider,
      ev.meeting_link,
      now
    );
  }

  return {
    syncedCount: synced.length,
    provider,
    message: `Synced ${synced.length} events from ${provider}.`,
  };
}

export function getUpcomingEventsText(limit = 8) {
  const startOfDay = new Date();
  startOfDay.setHours(0, 0, 0, 0);
  const rows = db
    .prepare('SELECT title, start_time, end_time, location, attendees FROM calendar_events WHERE end_time >= ? ORDER BY start_time ASC LIMIT ?')
    .all(startOfDay.toISOString(), limit);
  if (!rows.length) return 'No upcoming events scheduled.';
  return rows
    .map((e) => `- ${new Date(e.start_time).toLocaleString()} | ${e.title}${e.location ? ` (${e.location})` : ''}${e.attendees ? ` with ${e.attendees}` : ''}`)
    .join('\n');
}
