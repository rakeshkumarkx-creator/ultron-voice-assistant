import React, { useEffect, useState } from 'react';
import { Calendar as CalendarIcon, ExternalLink, MapPin, Plus, RefreshCw, Trash2, Users, Volume2 } from 'lucide-react';
import { api } from '../lib/api.js';
import { speakText } from '../lib/speech.js';

export function CalendarView({ refreshKey }) {
  const [events, setEvents] = useState([]);
  const [syncMessage, setSyncMessage] = useState('');
  const [syncing, setSyncing] = useState(false);

  const [title, setTitle] = useState('');
  const [startTime, setStartTime] = useState(() => {
    const d = new Date(Date.now() + 3600000);
    d.setMinutes(0, 0, 0);
    const pad = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  });
  const [location, setLocation] = useState('');
  const [attendees, setAttendees] = useState('');
  const [description, setDescription] = useState('');

  const load = () => {
    api.listEvents().then((d) => setEvents(d.events || [])).catch(() => {});
  };

  useEffect(() => {
    load();
  }, [refreshKey]);

  const handleSync = async () => {
    setSyncing(true);
    setSyncMessage('');
    try {
      const res = await api.syncCalendar();
      setSyncMessage(res.message);
      load();
    } catch (err) {
      setSyncMessage(`Sync failed: ${err.message}`);
    } finally {
      setSyncing(false);
    }
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!title.trim() || !startTime) return;
    await api.createEvent({
      title: title.trim(),
      start_time: new Date(startTime).toISOString(),
      location: location.trim(),
      attendees: attendees.trim(),
      description: description.trim(),
    });
    setTitle('');
    setLocation('');
    setAttendees('');
    setDescription('');
    load();
  };

  const handleDelete = async (id) => {
    await api.deleteEvent(id);
    load();
  };

  const speakAgenda = () => {
    if (!events.length) {
      speakText('Your calendar is currently clear.');
      return;
    }
    const summary = events
      .slice(0, 4)
      .map((ev) => `${ev.title} at ${new Date(ev.start_time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`)
      .join('. ');
    speakText(`Here are your upcoming events: ${summary}.`);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div className="panel" style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <CalendarIcon size={19} color="var(--cyan)" />
          <span style={{ fontWeight: 700, fontSize: 16 }}>Calendar Sync & Agenda</span>
          <span className="badge cyan">{events.length} EVENTS</span>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button className="btn btn-sm" onClick={speakAgenda}>
            <Volume2 size={14} /> Speak Agenda
          </button>
          <button className="btn btn-sm btn-primary" onClick={handleSync} disabled={syncing}>
            <RefreshCw size={14} /> {syncing ? 'Syncing...' : 'Sync External Calendar'}
          </button>
        </div>
      </div>

      {syncMessage && (
        <div className="panel" style={{ fontSize: 13, color: 'var(--cyan)', padding: '10px 14px' }}>
          {syncMessage}
        </div>
      )}

      <div className="grid-2" style={{ gridTemplateColumns: 'minmax(280px, 360px) 1fr' }}>
        <div className="panel">
          <div className="panel-header">
            <span style={{ fontWeight: 600 }}>Schedule Event</span>
          </div>
          <form onSubmit={handleCreate} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <input
              className="input"
              placeholder="Event / Meeting Title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
            <input
              className="input"
              type="datetime-local"
              value={startTime}
              onChange={(e) => setStartTime(e.target.value)}
            />
            <input
              className="input"
              placeholder="Location or Meet URL"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
            />
            <input
              className="input"
              placeholder="Attendees (comma-separated)"
              value={attendees}
              onChange={(e) => setAttendees(e.target.value)}
            />
            <textarea
              className="textarea"
              rows={3}
              placeholder="Agenda / Notes"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
            <button className="btn btn-primary" type="submit" disabled={!title.trim()}>
              <Plus size={15} /> Add to Calendar
            </button>
          </form>
        </div>

        <div className="panel">
          <div className="panel-header">
            <span style={{ fontWeight: 600 }}>Upcoming Schedule</span>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {events.length === 0 && (
              <div style={{ color: 'var(--text-muted)', fontSize: 13.5 }}>No events scheduled.</div>
            )}
            {events.map((ev) => (
              <div
                key={ev.id}
                style={{
                  padding: 13,
                  borderRadius: 11,
                  background: 'rgba(255,255,255,0.03)',
                  border: '1px solid var(--border-subtle)',
                  display: 'flex',
                  justifyContent: 'space-between',
                  gap: 12,
                }}
              >
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <span style={{ fontWeight: 600, fontSize: 14.5 }}>{ev.title}</span>
                    <span className="badge">{ev.source}</span>
                  </div>
                  <div className="mono" style={{ fontSize: 12, color: 'var(--cyan)', marginTop: 4 }}>
                    {new Date(ev.start_time).toLocaleString([], {
                      weekday: 'short',
                      month: 'short',
                      day: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}{' '}
                    – {new Date(ev.end_time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </div>
                  <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap', marginTop: 6, fontSize: 12.5, color: 'var(--text-secondary)' }}>
                    {ev.location && (
                      <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                        <MapPin size={12} /> {ev.location}
                      </span>
                    )}
                    {ev.attendees && (
                      <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                        <Users size={12} /> {ev.attendees}
                      </span>
                    )}
                  </div>
                  {ev.description && (
                    <div style={{ fontSize: 12.5, color: 'var(--text-muted)', marginTop: 6 }}>{ev.description}</div>
                  )}
                </div>

                <div style={{ display: 'flex', gap: 6, alignItems: 'flex-start' }}>
                  {ev.meeting_link && (
                    <a className="btn btn-sm btn-cyan" href={ev.meeting_link} target="_blank" rel="noreferrer">
                      <ExternalLink size={12} /> Join
                    </a>
                  )}
                  <button className="btn btn-sm" onClick={() => handleDelete(ev.id)}>
                    <Trash2 size={12} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
