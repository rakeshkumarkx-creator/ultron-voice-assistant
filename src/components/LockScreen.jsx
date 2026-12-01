import React, { useState } from 'react';
import { Globe, Lock, ShieldCheck, Wifi } from 'lucide-react';
import { api, getApiBaseUrl, setApiBaseUrl } from '../lib/api.js';

export function LockScreen({ onUnlocked, serverOffline = false }) {
  const [serverUrl, setServerUrl] = useState(() => getApiBaseUrl());
  const [showServerField, setShowServerField] = useState(() => serverOffline || Boolean(getApiBaseUrl()));
  const [passcode, setPasscode] = useState('');
  const [error, setError] = useState('');
  const [statusMsg, setStatusMsg] = useState('');
  const [loading, setLoading] = useState(false);

  const handleTestServer = async () => {
    setError('');
    setStatusMsg('');
    try {
      setApiBaseUrl(serverUrl);
      const res = await api.testConnection(serverUrl);
      setStatusMsg(
        res.protected
          ? 'Server online (passcode required).'
          : 'Server online! Tap Unlock / Connect to enter.'
      );
    } catch (err) {
      setError(err.message || 'Cannot reach ULTRON server');
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (loading) return;
    setLoading(true);
    setError('');
    setStatusMsg('');
    try {
      setApiBaseUrl(serverUrl);
      const auth = await api.authStatus();
      if (!auth.protected) {
        onUnlocked?.();
        return;
      }
      if (!passcode.trim()) {
        setError('Please enter your access passcode.');
        return;
      }
      await api.login(passcode);
      setPasscode('');
      onUnlocked?.();
    } catch (err) {
      setError(err.message || 'Connection or passcode error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      style={{
        minHeight: '100vh',
        display: 'grid',
        placeItems: 'center',
        padding: 20,
      }}
    >
      <div
        className="panel"
        style={{
          width: 'min(440px, 100%)',
          padding: 28,
          borderColor: 'rgba(255, 59, 78, 0.38)',
          boxShadow: '0 24px 60px rgba(0, 0, 0, 0.6)',
        }}
      >
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center', gap: 10 }}>
          <div className="brand-core" style={{ width: 52, height: 52, borderRadius: 14, fontSize: 20 }}>
            {serverOffline ? <Globe size={22} /> : <Lock size={22} />}
          </div>
          <div style={{ fontWeight: 700, fontSize: 19, letterSpacing: '0.08em' }}>
            {serverOffline ? 'ULTRON // CONNECT SERVER' : 'ULTRON // LOCKED'}
          </div>
          <p style={{ margin: 0, fontSize: 13.5, color: 'var(--text-secondary)', lineHeight: 1.5 }}>
            {serverOffline
              ? 'Enter your separate ULTRON backend server URL (e.g. Render, Railway, or LAN IP) to connect.'
              : 'Enter your access passcode to unlock voice control, memory vault, and API telemetry.'}
          </p>
        </div>

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 12, marginTop: 20 }}>
          {showServerField ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <label style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                Backend Server URL (leave empty for same host)
              </label>
              <div style={{ display: 'flex', gap: 6 }}>
                <input
                  className="input mono"
                  placeholder="https://ultron-voice-assistant.onrender.com"
                  value={serverUrl}
                  onChange={(e) => setServerUrl(e.target.value)}
                />
                <button type="button" className="btn btn-sm btn-cyan" onClick={handleTestServer} title="Test Server">
                  <Wifi size={14} />
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => setShowServerField(true)}
              style={{ alignSelf: 'flex-end' }}
            >
              <Globe size={13} /> Change Server URL
            </button>
          )}

          {!serverOffline && (
            <input
              className="input mono"
              type="password"
              autoFocus
              placeholder="Access Passcode (ULTRON_PASSCODE)"
              value={passcode}
              onChange={(e) => setPasscode(e.target.value)}
            />
          )}

          {statusMsg && <div style={{ fontSize: 12.5, color: 'var(--cyan)', textAlign: 'center' }}>{statusMsg}</div>}
          {error && <div style={{ fontSize: 12.5, color: '#fca5a5', textAlign: 'center' }}>{error}</div>}

          <button className="btn btn-primary" type="submit" disabled={loading}>
            <ShieldCheck size={16} />
            <span>{loading ? 'Connecting...' : serverOffline ? 'Connect to Server' : 'Unlock ULTRON'}</span>
          </button>
        </form>
      </div>
    </div>
  );
}
