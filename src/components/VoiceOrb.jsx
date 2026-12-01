import React from 'react';
import { Loader2, Mic, MicOff, Volume2 } from 'lucide-react';

export function VoiceOrb({ state = 'idle', level = 0, onToggleMic, onStopSpeaking }) {
  const barMultipliers = [0.45, 0.72, 1, 0.85, 0.6, 0.92, 0.55, 0.78, 0.4];
  const activeLevel = state === 'speaking' ? Math.max(0.22, level) : state === 'listening' ? Math.max(0.3, level) : 0.08;

  const handleClick = () => {
    if (state === 'speaking') {
      onStopSpeaking?.();
    } else {
      onToggleMic?.();
    }
  };

  const stateLabel =
    state === 'listening'
      ? 'LISTENING — SPEAK NOW'
      : state === 'thinking'
        ? 'GEMINI NEURAL PROCESSING...'
        : state === 'speaking'
          ? 'TRANSMITTING VOICE (TAP TO MUTE)'
          : 'STANDBY — TAP ORB TO SPEAK';

  return (
    <div className="orb-stage">
      <button
        type="button"
        className={`orb-button ${state}`}
        onClick={handleClick}
        style={{
          transform: state === 'speaking' ? `scale(${1 + level * 0.08})` : undefined,
        }}
        title={stateLabel}
      >
        <div className="orb-ring" />
        {state === 'thinking' ? (
          <Loader2 size={40} color="#fbbf24" className="spin" />
        ) : state === 'speaking' ? (
          <Volume2 size={42} color="#ff8a95" />
        ) : state === 'listening' ? (
          <Mic size={42} color="#67e8f9" />
        ) : (
          <MicOff size={36} color="#f87171" />
        )}
      </button>

      <div className="eq-bars" aria-hidden="true">
        {barMultipliers.map((mult, idx) => {
          const height = Math.max(6, Math.round(6 + activeLevel * mult * 30));
          return (
            <div
              key={idx}
              className={`eq-bar ${state === 'listening' ? 'listening' : ''}`}
              style={{ height }}
            />
          );
        })}
      </div>

      <div
        className="mono"
        style={{
          marginTop: 8,
          fontSize: 11,
          letterSpacing: '0.09em',
          color:
            state === 'listening'
              ? 'var(--cyan)'
              : state === 'speaking'
                ? '#ff7a87'
                : state === 'thinking'
                  ? 'var(--amber)'
                  : 'var(--text-muted)',
        }}
      >
        {stateLabel}
      </div>
    </div>
  );
}
