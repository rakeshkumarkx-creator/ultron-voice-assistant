import React, { useEffect, useRef, useState } from 'react';
import {
  CheckSquare,
  Mic,
  MicOff,
  Phone,
  PhoneCall,
  Sparkles,
  Square,
  Trash2,
  Volume2,
} from 'lucide-react';
import { api } from '../lib/api.js';
import { createSpeechRecognizer, isSpeechRecognitionSupported, speakText } from '../lib/speech.js';

export function CallsMeetings({ refreshKey, onDataChanged }) {
  const [items, setItems] = useState([]);
  const [filter, setFilter] = useState('all');

  // Outbound Dialer
  const [contactName, setContactName] = useState('');
  const [phone, setPhone] = useState('');
  const [purpose, setPurpose] = useState('');
  const [dialResult, setDialResult] = useState(null);
  const [dialing, setDialing] = useState(false);

  // Meeting Copilot
  const [meetingTitle, setMeetingTitle] = useState('');
  const [meetingContact, setMeetingContact] = useState('');
  const [transcript, setTranscript] = useState('');
  const [recording, setRecording] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [error, setError] = useState('');

  const recRef = useRef(null);

  const load = () => {
    api.listCallsMeetings(filter).then((d) => setItems(d.items || [])).catch(() => {});
  };

  useEffect(() => {
    load();
    return () => recRef.current?.stop();
  }, [filter, refreshKey]);

  const handleDial = async (e) => {
    e.preventDefault();
    if (!phone.trim()) return;
    setDialing(true);
    setError('');
    try {
      const res = await api.dialCall({
        to: phone.trim(),
        contactName: contactName.trim() || 'Contact',
        purpose: purpose.trim() || 'Executive sync',
      });
      setDialResult(res);
      load();
      onDataChanged?.();
    } catch (err) {
      setError(err.message);
    } finally {
      setDialing(false);
    }
  };

  const toggleMeetingMic = () => {
    if (recording) {
      recRef.current?.stop();
      setRecording(false);
      return;
    }
    if (!isSpeechRecognitionSupported()) {
      setError('Speech recognition is unavailable in this browser. Paste transcript manually.');
      return;
    }
    setError('');
    const rec = createSpeechRecognizer({
      continuous: true,
      onFinal: (text) => {
        setTranscript((prev) => `${prev}${prev ? '\n' : ''}${text}`);
      },
      onError: (err) => {
        if (err !== 'no-speech' && err !== 'aborted') setError(`Mic error: ${err}`);
        setRecording(false);
      },
      onEnd: () => setRecording(false),
    });
    recRef.current = rec;
    setRecording(true);
    rec.start();
  };

  const handleAnalyze = async (e) => {
    e.preventDefault();
    if (!transcript.trim()) return;
    setAnalyzing(true);
    setError('');
    try {
      const res = await api.analyzeMeeting({
        title: meetingTitle.trim() || 'Live Meeting',
        contactName: meetingContact.trim(),
        transcript: transcript.trim(),
        saveMemory: true,
      });
      setMeetingTitle('');
      setMeetingContact('');
      setTranscript('');
      load();
      onDataChanged?.();
      if (res.analysis?.summary) {
        speakText(`Meeting analyzed. ${res.analysis.summary}`);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setAnalyzing(false);
    }
  };

  const toggleActionItem = async (item, idx) => {
    const next = (item.action_items || []).map((a, i) => (i === idx ? { ...a, done: !a.done } : a));
    await api.updateCallMeeting(item.id, { action_items: next });
    load();
  };

  const handleDelete = async (id) => {
    await api.deleteCallMeeting(id);
    load();
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {error && (
        <div className="panel" style={{ borderColor: 'var(--border-accent)', color: '#fca5a5', fontSize: 13 }}>
          {error}
        </div>
      )}

      <div className="grid-2">
        {/* Outbound Call Dialer & Pre-Call Brief */}
        <div className="panel">
          <div className="panel-header">
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <PhoneCall size={17} color="var(--crimson)" />
              <span style={{ fontWeight: 600 }}>Call Dialer & Briefing</span>
            </div>
            <span className="badge cyan">TWILIO / TEL:</span>
          </div>

          <form onSubmit={handleDial} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div className="grid-2" style={{ gap: 10 }}>
              <input
                className="input"
                placeholder="Contact Name (e.g. Marcus Vance)"
                value={contactName}
                onChange={(e) => setContactName(e.target.value)}
              />
              <input
                className="input"
                placeholder="Phone (+15550192834)"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
              />
            </div>
            <input
              className="input"
              placeholder="Call purpose / talking points..."
              value={purpose}
              onChange={(e) => setPurpose(e.target.value)}
            />
            <div style={{ display: 'flex', gap: 8 }}>
              <button className="btn btn-primary" type="submit" disabled={dialing || !phone.trim()} style={{ flex: 1 }}>
                <Phone size={15} />
                <span>{dialing ? 'Preparing Call...' : 'Initiate / Prepare Call'}</span>
              </button>
              {purpose.trim() && (
                <button
                  type="button"
                  className="btn"
                  onClick={() => speakText(`Pre-call brief for ${contactName || 'your contact'}: ${purpose}`)}
                >
                  <Volume2 size={15} />
                  <span>Brief Me</span>
                </button>
              )}
            </div>
          </form>

          {dialResult && (
            <div
              style={{
                marginTop: 12,
                padding: 12,
                borderRadius: 10,
                background: 'rgba(16, 185, 129, 0.08)',
                border: '1px solid rgba(16, 185, 129, 0.25)',
                fontSize: 13,
              }}
            >
              <div style={{ fontWeight: 600, marginBottom: 4 }}>
                {dialResult.mode === 'twilio' ? 'Twilio PSTN Call Dispatched' : 'Call Logged & Ready'}
              </div>
              <div style={{ color: 'var(--text-secondary)', marginBottom: 8 }}>
                {dialResult.note || `Twilio Call SID: ${dialResult.twilioSid}`}
              </div>
              {dialResult.telUri && (
                <a href={dialResult.telUri} className="btn btn-sm btn-cyan">
                  <Phone size={13} /> Open Device Dialer ({dialResult.telUri})
                </a>
              )}
            </div>
          )}
        </div>

        {/* Live Meeting Copilot */}
        <div className="panel">
          <div className="panel-header">
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Sparkles size={17} color="var(--cyan)" />
              <span style={{ fontWeight: 600 }}>AI Meeting Copilot</span>
            </div>
            <button
              type="button"
              className={`btn btn-sm ${recording ? 'btn-primary' : 'btn-cyan'}`}
              onClick={toggleMeetingMic}
            >
              {recording ? <MicOff size={13} /> : <Mic size={13} />}
              <span>{recording ? 'Stop Live Capture' : 'Live Mic Capture'}</span>
            </button>
          </div>

          <form onSubmit={handleAnalyze} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div className="grid-2" style={{ gap: 10 }}>
              <input
                className="input"
                placeholder="Meeting Title"
                value={meetingTitle}
                onChange={(e) => setMeetingTitle(e.target.value)}
              />
              <input
                className="input"
                placeholder="Attendees / Contact"
                value={meetingContact}
                onChange={(e) => setMeetingContact(e.target.value)}
              />
            </div>
            <textarea
              className="textarea"
              rows={4}
              placeholder="Live speech transcript appears here, or paste meeting notes to extract summary, action items & memory..."
              value={transcript}
              onChange={(e) => setTranscript(e.target.value)}
            />
            <button className="btn btn-primary" type="submit" disabled={analyzing || !transcript.trim()}>
              <Sparkles size={15} />
              <span>{analyzing ? 'Gemini Extracting Summary & Actions...' : 'Analyze & Save to Memory'}</span>
            </button>
          </form>
        </div>
      </div>

      {/* Calls & Meetings Log */}
      <div className="panel">
        <div className="panel-header">
          <span style={{ fontWeight: 600 }}>Calls & Meetings Intelligence Log</span>
          <div style={{ display: 'flex', gap: 6 }}>
            {['all', 'call', 'meeting'].map((f) => (
              <button
                key={f}
                className={`btn btn-sm ${filter === f ? 'btn-cyan' : ''}`}
                onClick={() => setFilter(f)}
              >
                {f.toUpperCase()}
              </button>
            ))}
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {items.map((item) => (
            <div
              key={item.id}
              style={{
                background: 'rgba(255,255,255,0.03)',
                border: '1px solid var(--border-subtle)',
                borderRadius: 12,
                padding: 14,
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <span className={`badge ${item.type === 'call' ? 'crimson' : 'cyan'}`}>{item.type}</span>
                    <span style={{ fontWeight: 600, fontSize: 14.5 }}>{item.title}</span>
                    {item.contact_name && (
                      <span style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>
                        • {item.contact_name} {item.contact_phone ? `(${item.contact_phone})` : ''}
                      </span>
                    )}
                  </div>
                  <div className="mono" style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 4 }}>
                    {new Date(item.created_at).toLocaleString()} • Status: {item.status}
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 6 }}>
                  {item.contact_phone && (
                    <a className="btn btn-sm btn-cyan" href={`tel:${item.contact_phone.replace(/\s+/g, '')}`}>
                      <Phone size={12} /> Dial
                    </a>
                  )}
                  {item.summary && (
                    <button className="btn btn-sm" onClick={() => speakText(item.summary)}>
                      <Volume2 size={12} /> Speak
                    </button>
                  )}
                  <button className="btn btn-sm" onClick={() => handleDelete(item.id)}>
                    <Trash2 size={12} />
                  </button>
                </div>
              </div>

              {item.summary && (
                <p style={{ margin: '10px 0 6px', fontSize: 13.5, color: 'var(--text-primary)', lineHeight: 1.5 }}>
                  {item.summary}
                </p>
              )}
              {item.brief && (
                <div style={{ fontSize: 12.5, color: 'var(--cyan)', marginBottom: 8 }}>
                  Brief: {item.brief}
                </div>
              )}

              {item.action_items?.length > 0 && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 8 }}>
                  {item.action_items.map((act, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => toggleActionItem(item, idx)}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 8,
                        background: 'transparent',
                        border: 'none',
                        color: act.done ? 'var(--text-muted)' : 'var(--text-secondary)',
                        textDecoration: act.done ? 'line-through' : 'none',
                        fontSize: 13,
                        cursor: 'pointer',
                        textAlign: 'left',
                        padding: 0,
                      }}
                    >
                      {act.done ? <CheckSquare size={14} color="var(--emerald)" /> : <Square size={14} />}
                      <span>
                        {act.task} {act.owner ? `(${act.owner})` : ''}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
