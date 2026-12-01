import React, { useState } from 'react';
import { Lock, ShieldCheck } from 'lucide-react';
import { api } from '../lib/api.js';

export function LockScreen({ onUnlocked }) {
  const [passcode, setPasscode] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!passcode.trim() || loading) return;
    setLoading(true);
    setError('');
    try {
      await api.login(passcode);
      setPasscode('');
      onUnlocked?.();
    } catch (err) {
      setError(err.message || 'Invalid passcode');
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
          width: 'min(420px, 100%)',
          padding: 28,
          borderColor: 'rgba(255, 59, 78, 0.38)',
          boxShadow: '0 24px 60px rgba(0, 0, 0, 0.6)',
        }}
      >
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center', gap: 10 }}>
          <div
            className="brand-core"
            style={{ width: 52, height: 52, borderRadius: 14, fontSize: 20 }}
          >
            <Lock size={22} />
          </div>
          <div style={{ fontWeight: 700, fontSize: 19, letterSpacing: '0.08em' }}>ULTRON // LOCKED</div>
          <p style={{ margin: 0, fontSize: 13.5, color: 'var(--text-secondary)', lineHeight: 1.5 }}>
            Enter your access passcode to unlock voice control, memory vault, and API telemetry.
          </p>
        </div>

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 12, marginTop: 20 }}>
          <input
            className="input mono"
            type="password"
            autoFocus
            placeholder="Access Passcode (ULTRON_PASSCODE)"
            value={passcode}
            onChange={(e) => setPasscode(e.target.value)}
          />
          {error && (
            <div style={{ fontSize: 12.5, color: '#fca5a5', textAlign: 'center' }}>{error}</div>
          )}
          <button className="btn btn-primary" type="submit" disabled={loading || !passcode.trim()}>
            <ShieldCheck size={16} />
            <span>{loading ? 'Verifying...' : 'Unlock ULTRON'}</span>
          </button>
        </form>
      </div>
    </div>
  );
}
