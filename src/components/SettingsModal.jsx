import React, { useEffect, useState } from 'react';
import { CheckCircle2, Key, Save, Volume2, Wifi, X } from 'lucide-react';
import { api, getApiBaseUrl, setApiBaseUrl } from '../lib/api.js';
import { speakText } from '../lib/speech.js';

export function SettingsModal({ open, onClose, onSaved }) {
  const [serverUrl, setServerUrl] = useState(() => getApiBaseUrl());
  const [form, setForm] = useState({});
  const [configured, setConfigured] = useState({});
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');

  useEffect(() => {
    if (!open) return;
    setServerUrl(getApiBaseUrl());
    api.getSettings().then((res) => {
      setForm(res.settings || {});
      setConfigured(res.configured || {});
      setStatusMsg('');
    });
  }, [open]);

  if (!open) return null;

  const setField = (key, val) => setForm((prev) => ({ ...prev, [key]: val }));

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setStatusMsg('');
    try {
      setApiBaseUrl(serverUrl);
      const res = await api.updateSettings(form);
      setForm(res.settings || {});
      setConfigured(res.configured || {});
      setStatusMsg('Settings saved securely to SQLite vault.');
      onSaved?.();
    } catch (err) {
      setStatusMsg(`Save failed: ${err.message}`);
    } finally {
      setSaving(false);
    }
  };

  const handleTestServer = async () => {
    setStatusMsg('');
    try {
      setApiBaseUrl(serverUrl);
      await api.testConnection(serverUrl);
      setStatusMsg('Connected to ULTRON backend server.');
    } catch (err) {
      setStatusMsg(`Connection failed: ${err.message}`);
    }
  };

  const testVoice = async () => {
    await api.updateSettings(form);
    onSaved?.();
    speakText('ULTRON voice systems calibrated. All telemetry channels standing by.', {
      onProvider: (prov, reason) => {
        setStatusMsg(
          prov === 'elevenlabs'
            ? `ElevenLabs voice ${form.ELEVENLABS_VOICE_ID} active!`
            : reason || 'Browser fallback voice played.'
        );
      },
    });
  };

  const FieldRow = ({ label, k, placeholder, isSecret }) => (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <label style={{ fontSize: 12.5, fontWeight: 500, color: 'var(--text-secondary)' }}>{label}</label>
        {configured[k] && (
          <span className="badge live" style={{ fontSize: 9.5, padding: '1px 6px' }}>
            <CheckCircle2 size={10} /> Configured
          </span>
        )}
      </div>
      <input
        className="input mono"
        type={isSecret ? 'password' : 'text'}
        placeholder={placeholder}
        value={form[k] || ''}
        onChange={(e) => setField(k, e.target.value)}
      />
    </div>
  );

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 60,
        background: 'rgba(3, 5, 9, 0.8)',
        backdropFilter: 'blur(8px)',
        display: 'grid',
        placeItems: 'center',
        padding: 16,
      }}
    >
      <div
        className="panel"
        style={{
          width: 'min(720px, 100%)',
          maxHeight: '90vh',
          overflowY: 'auto',
          borderColor: 'rgba(34, 211, 238, 0.3)',
        }}
      >
        <div className="panel-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Key size={18} color="var(--crimson)" />
            <span style={{ fontWeight: 700, fontSize: 16 }}>ULTRON API Keys & Connector Vault</span>
          </div>
          <button className="btn btn-sm" onClick={onClose}>
            <X size={15} />
          </button>
        </div>

        <form onSubmit={handleSave} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
            <label style={{ fontSize: 12.5, fontWeight: 500, color: 'var(--text-secondary)' }}>
              Separate Backend Server URL (for Android APK / Split Hosting; blank = same origin)
            </label>
            <div style={{ display: 'flex', gap: 8 }}>
              <input
                className="input mono"
                placeholder="https://ultron-voice-assistant.onrender.com"
                value={serverUrl}
                onChange={(e) => setServerUrl(e.target.value)}
              />
              <button type="button" className="btn btn-sm btn-cyan" onClick={handleTestServer}>
                <Wifi size={14} /> Test
              </button>
            </div>
          </div>

          <div className="grid-2" style={{ gap: 12 }}>
            <FieldRow label="Gemini API Key" k="GEMINI_API_KEY" placeholder="AQ... or AIza..." isSecret />
            <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
              <label style={{ fontSize: 12.5, fontWeight: 500, color: 'var(--text-secondary)' }}>Gemini Model</label>
              <select
                className="select mono"
                value={form.GEMINI_MODEL || 'gemini-3-flash-preview'}
                onChange={(e) => setField('GEMINI_MODEL', e.target.value)}
              >
                <option value="gemini-3-flash-preview">gemini-3-flash-preview</option>
                <option value="gemini-flash-latest">gemini-flash-latest</option>
                <option value="gemini-3.1-flash-lite">gemini-3.1-flash-lite</option>
                <option value="gemini-3.1-pro-preview">gemini-3.1-pro-preview</option>
              </select>
            </div>
          </div>

          <div className="grid-2" style={{ gap: 12 }}>
            <FieldRow label="ElevenLabs API Key" k="ELEVENLABS_API_KEY" placeholder="sk_..." isSecret />
            <FieldRow label="ElevenLabs Voice ID" k="ELEVENLABS_VOICE_ID" placeholder="pNInz6obpgDQGcFmaJgB" />
          </div>

          <div className="grid-2" style={{ gap: 12 }}>
            <FieldRow label="YouTube Data API Key (Optional)" k="YOUTUBE_API_KEY" placeholder="AIza..." isSecret />
            <FieldRow label="YouTube Channel ID or @handle" k="YOUTUBE_CHANNEL_ID" placeholder="UC... or @YourChannel" />
          </div>

          <div className="grid-2" style={{ gap: 12 }}>
            <FieldRow label="Finnhub API Key (Optional Backup)" k="FINNHUB_API_KEY" placeholder="Finnhub token" isSecret />
            <FieldRow label="Google Calendar ICS Feed URL" k="GOOGLE_CALENDAR_ICS_URL" placeholder="https://calendar.google.com/calendar/ical/.../basic.ics" />
          </div>

          <div className="grid-2" style={{ gap: 12 }}>
            <FieldRow label="Google Calendar OAuth Token (Optional)" k="GOOGLE_CALENDAR_TOKEN" placeholder="ya29..." isSecret />
            <FieldRow label="Your Name (How ULTRON addresses you)" k="USER_NAME" placeholder="Commander" />
          </div>

          <div className="grid-2" style={{ gap: 12 }}>
            <FieldRow label="Access Passcode Gate (ULTRON_PASSCODE)" k="ULTRON_PASSCODE" placeholder="Optional PIN / passcode to lock UI" isSecret />
            <FieldRow label="Assistant Name" k="ASSISTANT_NAME" placeholder="ULTRON" />
          </div>

          <div style={{ borderTop: '1px solid var(--border-subtle)', paddingTop: 12 }}>
            <div style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 10 }}>
              Optional Twilio PSTN Calling (leave blank to use device tel: dialer)
            </div>
            <div className="grid-3" style={{ gap: 10 }}>
              <FieldRow label="Twilio Account SID" k="TWILIO_ACCOUNT_SID" placeholder="AC..." />
              <FieldRow label="Twilio Auth Token" k="TWILIO_AUTH_TOKEN" placeholder="Auth token" isSecret />
              <FieldRow label="Twilio From Number" k="TWILIO_FROM_NUMBER" placeholder="+1555..." />
            </div>
          </div>

          {statusMsg && (
            <div style={{ fontSize: 13, color: 'var(--cyan)' }}>{statusMsg}</div>
          )}

          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
            <button type="button" className="btn btn-cyan" onClick={testVoice}>
              <Volume2 size={15} /> Save & Test Voice
            </button>
            <div style={{ display: 'flex', gap: 8 }}>
              <button type="button" className="btn" onClick={onClose}>
                Close
              </button>
              <button type="submit" className="btn btn-primary" disabled={saving}>
                <Save size={15} /> {saving ? 'Saving...' : 'Save Configuration'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
