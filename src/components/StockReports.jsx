import React, { useEffect, useState } from 'react';
import { Plus, RefreshCw, Sparkles, TrendingDown, TrendingUp, Volume2, X } from 'lucide-react';
import { api } from '../lib/api.js';
import { speakText } from '../lib/speech.js';

function Sparkline({ data = [], positive }) {
  if (data.length < 2) return null;
  const min = Math.min(...data);
  const max = Math.max(...data);
  const span = max - min || 1;
  const w = 110;
  const h = 30;
  const pts = data
    .map((v, i) => {
      const x = (i / (data.length - 1)) * w;
      const y = h - ((v - min) / span) * (h - 4) - 2;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');

  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} style={{ overflow: 'visible' }}>
      <polyline
        fill="none"
        stroke={positive ? '#10b981' : '#ff3b4e'}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        points={pts}
      />
    </svg>
  );
}

export function StockReports({ refreshKey }) {
  const [report, setReport] = useState(null);
  const [brief, setBrief] = useState('');
  const [loading, setLoading] = useState(true);
  const [briefLoading, setBriefLoading] = useState(false);
  const [newTicker, setNewTicker] = useState('');
  const [error, setError] = useState('');

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const data = await api.getPreMarket();
      setReport(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [refreshKey]);

  const handleAddTicker = async (e) => {
    e.preventDefault();
    if (!newTicker.trim()) return;
    await api.addTicker(newTicker.trim());
    setNewTicker('');
    load();
  };

  const handleRemoveTicker = async (sym) => {
    await api.removeTicker(sym);
    load();
  };

  const generateBrief = async (speak = false) => {
    if (!report) return;
    setBriefLoading(true);
    try {
      const res = await api.getStockBrief(report);
      setBrief(res.brief);
      if (speak && res.brief) {
        speakText(res.brief);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setBriefLoading(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div className="panel" style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <span style={{ fontWeight: 700, fontSize: 16 }}>Pre-Market Intelligence</span>
          {report && (
            <>
              <span className={`badge ${report.dataMode === 'LIVE' ? 'live' : 'demo'}`}>
                {report.dataMode} DATA
              </span>
              <span className="badge cyan">{report.marketTone}</span>
            </>
          )}
        </div>

        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <form onSubmit={handleAddTicker} style={{ display: 'flex', gap: 6 }}>
            <input
              className="input"
              style={{ width: 130, padding: '6px 10px' }}
              placeholder="Add ticker (AMD)"
              value={newTicker}
              onChange={(e) => setNewTicker(e.target.value.toUpperCase())}
            />
            <button className="btn btn-sm" type="submit">
              <Plus size={14} /> Add
            </button>
          </form>
          <button className="btn btn-sm" onClick={load} disabled={loading}>
            <RefreshCw size={14} /> Refresh
          </button>
          <button className="btn btn-sm btn-primary" onClick={() => generateBrief(true)} disabled={briefLoading || !report}>
            <Sparkles size={14} /> {briefLoading ? 'Synthesizing...' : 'AI Brief & Speak'}
          </button>
        </div>
      </div>

      {error && <div className="panel" style={{ color: '#fca5a5', fontSize: 13 }}>{error}</div>}

      {brief && (
        <div className="panel" style={{ borderColor: 'rgba(34, 211, 238, 0.35)', background: 'rgba(34, 211, 238, 0.06)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
            <span className="mono" style={{ fontSize: 11, color: 'var(--cyan)', fontWeight: 600 }}>
              GEMINI PRE-MARKET EXECUTIVE BRIEF
            </span>
            <button className="btn btn-sm" onClick={() => speakText(brief)}>
              <Volume2 size={13} /> Speak
            </button>
          </div>
          <div style={{ fontSize: 14, lineHeight: 1.55 }}>{brief}</div>
        </div>
      )}

      {loading && !report ? (
        <div className="panel" style={{ color: 'var(--text-secondary)' }}>Scanning pre-market tickers...</div>
      ) : (
        <div className="grid-4">
          {(report?.quotes || []).map((q) => {
            const positive = q.preMarketGapPct >= 0;
            return (
              <div key={q.symbol} className="panel" style={{ position: 'relative', padding: 15 }}>
                <button
                  onClick={() => handleRemoveTicker(q.symbol)}
                  title={`Remove ${q.symbol}`}
                  style={{
                    position: 'absolute',
                    top: 10,
                    right: 10,
                    background: 'transparent',
                    border: 'none',
                    color: 'var(--text-muted)',
                    cursor: 'pointer',
                  }}
                >
                  <X size={14} />
                </button>

                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span style={{ fontWeight: 700, fontSize: 16 }}>{q.symbol}</span>
                  <span className={`badge ${q.source === 'LIVE' ? 'live' : 'demo'}`} style={{ fontSize: 9.5, padding: '2px 6px' }}>
                    {q.source}
                  </span>
                </div>
                <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2, marginBottom: 10 }}>
                  {q.label}
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', gap: 8 }}>
                  <div>
                    <div className="mono" style={{ fontSize: 21, fontWeight: 700 }}>
                      ${q.preMarketPrice.toLocaleString()}
                    </div>
                    <div
                      className="mono"
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 4,
                        fontSize: 12.5,
                        fontWeight: 600,
                        color: positive ? 'var(--emerald)' : 'var(--crimson)',
                        marginTop: 2,
                      }}
                    >
                      {positive ? <TrendingUp size={13} /> : <TrendingDown size={13} />}
                      <span>
                        {positive ? '+' : ''}
                        {q.preMarketGapPct}% pre
                      </span>
                    </div>
                  </div>
                  <Sparkline data={q.sparkline} positive={positive} />
                </div>

                <div className="mono" style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 10 }}>
                  Prev Close: ${q.prevClose.toLocaleString()}
                </div>
                {q.catalyst && (
                  <div style={{ fontSize: 11.5, color: 'var(--text-secondary)', marginTop: 6, lineHeight: 1.4 }}>
                    {q.catalyst}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
