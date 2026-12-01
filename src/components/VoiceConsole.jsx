import React, { useEffect, useRef, useState } from 'react';
import {
  Mic,
  RefreshCw,
  Send,
  Sparkles,
  Square,
  Trash2,
  Volume2,
  Wrench,
} from 'lucide-react';
import { api } from '../lib/api.js';
import { createSpeechRecognizer, isSpeechRecognitionSupported, speakText, stopSpeaking } from '../lib/speech.js';
import { VoiceOrb } from './VoiceOrb.jsx';

const QUICK_PROMPTS = [
  'Give me my pre-market stock report',
  'What is on my calendar today?',
  'Summarize my YouTube channel performance',
  'Remember that I prefer concise bullet briefings before 9 AM',
  'Log a call brief to follow up with Alex on thumbnails',
];

export function VoiceConsole({ onDataChanged, voiceStatus }) {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [interim, setInterim] = useState('');
  const [orbState, setOrbState] = useState('idle'); // idle | listening | thinking | speaking
  const [audioLevel, setAudioLevel] = useState(0);
  const [autoSpeak, setAutoSpeak] = useState(true);
  const [handsFree, setHandsFree] = useState(false);
  const [voiceBanner, setVoiceBanner] = useState('');
  const [error, setError] = useState('');

  const recognizerRef = useRef(null);
  const scrollRef = useRef(null);
  const handsFreeRef = useRef(handsFree);
  handsFreeRef.current = handsFree;

  useEffect(() => {
    api.chatHistory().then((d) => setMessages(d.messages || [])).catch(() => {});
    return () => {
      stopSpeaking();
      recognizerRef.current?.stop();
    };
  }, []);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, interim, orbState]);

  const speakResponse = async (text) => {
    if (!text) return;
    await speakText(text, {
      onStart: () => setOrbState('speaking'),
      onLevel: (lvl) => setAudioLevel(lvl),
      onProvider: (provider, reason) => {
        if (provider === 'browser-fallback' && reason) {
          setVoiceBanner(
            !voiceStatus?.elevenlabsConfigured
              ? 'Browser voice active — add ElevenLabs API Key in Settings to unlock ElevenLabs voice.'
              : reason
          );
        } else if (provider === 'elevenlabs') {
          setVoiceBanner('');
        }
      },
      onEnd: () => {
        setOrbState('idle');
        setAudioLevel(0);
        if (handsFreeRef.current) {
          setTimeout(() => startListening(), 250);
        }
      },
    });
  };

  const handleSend = async (overrideText) => {
    const text = (overrideText ?? input).trim();
    if (!text || orbState === 'thinking') return;

    setError('');
    setInput('');
    setInterim('');
    const optimisticUser = {
      id: `tmp-${Date.now()}`,
      role: 'user',
      content: text,
      tool_calls: [],
      created_at: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, optimisticUser]);
    setOrbState('thinking');

    try {
      const reply = await api.sendChat(text);
      setMessages((prev) => [...prev, reply]);
      if (reply.tool_calls?.length) {
        onDataChanged?.();
      }
      if (autoSpeak) {
        await speakResponse(reply.content);
      } else {
        setOrbState('idle');
      }
    } catch (err) {
      setError(err.message);
      setOrbState('idle');
    }
  };

  const startListening = () => {
    if (!isSpeechRecognitionSupported()) {
      setError('Browser Speech Recognition is unavailable here. Use the text input below or open in Chrome/Edge.');
      return;
    }
    stopSpeaking();
    setError('');
    setInterim('');

    const rec = createSpeechRecognizer({
      continuous: false,
      onInterim: (txt) => setInterim(txt),
      onFinal: (finalTxt) => {
        setInterim('');
        setOrbState('idle');
        handleSend(finalTxt);
      },
      onError: (err) => {
        if (err !== 'no-speech' && err !== 'aborted') {
          setError(`Mic error: ${err}`);
        }
        setOrbState('idle');
      },
      onEnd: () => {
        setOrbState((cur) => (cur === 'listening' ? 'idle' : cur));
      },
    });
    recognizerRef.current = rec;
    setOrbState('listening');
    try {
      rec.start();
    } catch {
      setOrbState('idle');
    }
  };

  const toggleMic = () => {
    if (orbState === 'listening') {
      recognizerRef.current?.stop();
      setOrbState('idle');
    } else {
      startListening();
    }
  };

  const runMorningBriefing = async () => {
    if (orbState === 'thinking') return;
    setError('');
    setOrbState('thinking');
    try {
      const res = await api.morningBriefing();
      const msg = {
        id: `brief-${Date.now()}`,
        role: 'assistant',
        content: res.text,
        tool_calls: [
          { name: 'get_premarket_report', ok: true },
          { name: 'get_calendar_events', ok: true },
          { name: 'get_youtube_analytics', ok: true },
        ],
        created_at: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, msg]);
      if (autoSpeak) {
        await speakResponse(res.text);
      } else {
        setOrbState('idle');
      }
    } catch (err) {
      setError(err.message);
      setOrbState('idle');
    }
  };

  const clearHistory = async () => {
    await api.clearChat();
    setMessages([]);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {voiceBanner && (
        <div
          className="panel"
          style={{
            padding: '10px 14px',
            borderColor: 'rgba(245, 158, 11, 0.35)',
            background: 'rgba(245, 158, 11, 0.08)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            fontSize: 12.5,
            color: '#fde68a',
          }}
        >
          <span>{voiceBanner}</span>
          <button className="btn btn-sm" onClick={() => setVoiceBanner('')}>
            Dismiss
          </button>
        </div>
      )}

      <div className="grid-2" style={{ gridTemplateColumns: 'minmax(280px, 340px) 1fr' }}>
        {/* Left Orb & Controls */}
        <div className="panel" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
          <div>
            <div className="panel-header" style={{ marginBottom: 4 }}>
              <span style={{ fontWeight: 600, fontSize: 14 }}>Neural Voice Core</span>
              <span className="badge crimson">GEMINI + 11LABS</span>
            </div>
            <VoiceOrb
              state={orbState}
              level={audioLevel}
              onToggleMic={toggleMic}
              onStopSpeaking={() => {
                stopSpeaking();
                setOrbState('idle');
                setAudioLevel(0);
              }}
            />
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 12 }}>
            <button className="btn btn-primary" onClick={runMorningBriefing} disabled={orbState === 'thinking'}>
              <Sparkles size={15} />
              <span>Run Morning Executive Briefing</span>
            </button>

            <div style={{ display: 'flex', gap: 8 }}>
              <button
                className={`btn btn-sm ${autoSpeak ? 'btn-cyan' : ''}`}
                style={{ flex: 1 }}
                onClick={() => setAutoSpeak((v) => !v)}
              >
                <Volume2 size={14} />
                <span>Auto-Speak: {autoSpeak ? 'ON' : 'OFF'}</span>
              </button>
              <button
                className={`btn btn-sm ${handsFree ? 'btn-cyan' : ''}`}
                style={{ flex: 1 }}
                onClick={() => setHandsFree((v) => !v)}
              >
                <RefreshCw size={14} />
                <span>Hands-Free: {handsFree ? 'ON' : 'OFF'}</span>
              </button>
            </div>

            {orbState === 'speaking' && (
              <button
                className="btn btn-sm"
                onClick={() => {
                  stopSpeaking();
                  setOrbState('idle');
                }}
              >
                <Square size={13} />
                <span>Stop Audio</span>
              </button>
            )}
          </div>
        </div>

        {/* Right Conversation Console */}
        <div className="panel" style={{ display: 'flex', flexDirection: 'column', height: 520 }}>
          <div className="panel-header">
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span style={{ fontWeight: 600, fontSize: 14 }}>Command Transcript</span>
              <span className="badge cyan">MEMORY ACTIVE</span>
            </div>
            <button className="btn btn-sm" onClick={clearHistory} title="Clear transcript">
              <Trash2 size={13} />
              <span>Clear</span>
            </button>
          </div>

          <div
            ref={scrollRef}
            style={{
              flex: 1,
              overflowY: 'auto',
              display: 'flex',
              flexDirection: 'column',
              gap: 10,
              paddingRight: 4,
            }}
          >
            {messages.length === 0 && (
              <div style={{ color: 'var(--text-secondary)', fontSize: 13.5, padding: '14px 4px' }}>
                <p style={{ marginTop: 0 }}>
                  ULTRON is online. Tap the orb to speak, run your Morning Briefing, or try a command:
                </p>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 10 }}>
                  {QUICK_PROMPTS.map((q) => (
                    <button key={q} className="btn btn-sm" onClick={() => handleSend(q)}>
                      {q}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {messages.map((m) => {
              const isUser = m.role === 'user';
              return (
                <div
                  key={m.id}
                  style={{
                    alignSelf: isUser ? 'flex-end' : 'flex-start',
                    maxWidth: '86%',
                    background: isUser ? 'rgba(34, 211, 238, 0.12)' : 'rgba(255, 255, 255, 0.04)',
                    border: `1px solid ${isUser ? 'rgba(34, 211, 238, 0.3)' : 'var(--border-subtle)'}`,
                    borderRadius: 12,
                    padding: '10px 13px',
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 12,
                      marginBottom: 4,
                    }}
                  >
                    <span
                      className="mono"
                      style={{
                        fontSize: 10.5,
                        color: isUser ? 'var(--cyan)' : '#ff7a87',
                        fontWeight: 600,
                      }}
                    >
                      {isUser ? 'YOU' : 'ULTRON'}
                    </span>
                    {!isUser && (
                      <button
                        className="btn btn-sm"
                        style={{ padding: '2px 7px', fontSize: 11 }}
                        onClick={() => speakResponse(m.content)}
                      >
                        <Volume2 size={11} />
                        <span>Speak</span>
                      </button>
                    )}
                  </div>
                  <div style={{ fontSize: 13.5, lineHeight: 1.5, whiteSpace: 'pre-wrap' }}>{m.content}</div>
                  {m.tool_calls?.length > 0 && (
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 8 }}>
                      {m.tool_calls.map((tc, i) => (
                        <span key={i} className="badge cyan" style={{ fontSize: 10 }}>
                          <Wrench size={10} /> {tc.name}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}

            {interim && (
              <div
                style={{
                  alignSelf: 'flex-end',
                  background: 'rgba(34, 211, 238, 0.06)',
                  border: '1px dashed rgba(34, 211, 238, 0.35)',
                  borderRadius: 10,
                  padding: '8px 12px',
                  fontSize: 13,
                  color: 'var(--cyan)',
                }}
              >
                {interim}...
              </div>
            )}
          </div>

          {error && (
            <div style={{ color: '#fca5a5', fontSize: 12.5, marginTop: 8 }}>{error}</div>
          )}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSend();
            }}
            style={{ display: 'flex', gap: 8, marginTop: 12 }}
          >
            <button
              type="button"
              className={`btn ${orbState === 'listening' ? 'btn-cyan' : ''}`}
              onClick={toggleMic}
              title="Push to talk"
            >
              <Mic size={16} />
            </button>
            <input
              className="input"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask ULTRON anything — stocks, schedule, YouTube, calls, or say 'remember...'"
            />
            <button className="btn btn-primary" type="submit" disabled={!input.trim() || orbState === 'thinking'}>
              <Send size={15} />
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
