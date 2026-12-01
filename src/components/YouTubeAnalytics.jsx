import React, { useEffect, useState } from 'react';
import { Clock, Eye, RefreshCw, Sparkles, Users, Volume2, Youtube } from 'lucide-react';
import { api } from '../lib/api.js';
import { speakText } from '../lib/speech.js';

export function YouTubeAnalytics({ refreshKey }) {
  const [days, setDays] = useState(28);
  const [data, setData] = useState(null);
  const [brief, setBrief] = useState('');
  const [loading, setLoading] = useState(true);
  const [briefLoading, setBriefLoading] = useState(false);

  const load = async (d = days) => {
    setLoading(true);
    try {
      const res = await api.getYouTube(d);
      setData(res);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load(days);
  }, [days, refreshKey]);

  const generateInsights = async () => {
    if (!data) return;
    setBriefLoading(true);
    try {
      const res = await api.getYouTubeBrief(data);
      setBrief(res.brief);
      if (res.brief) speakText(res.brief);
    } finally {
      setBriefLoading(false);
    }
  };

  const maxViews = Math.max(1, ...(data?.dailySeries || []).map((d) => d.views));

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div className="panel" style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <Youtube size={20} color="var(--crimson)" />
          <div>
            <div style={{ fontWeight: 700, fontSize: 15 }}>
              {data?.channel?.title || 'YouTube Analytics'}
            </div>
            <div className="mono" style={{ fontSize: 11, color: 'var(--text-muted)' }}>
              {data?.channel?.handle || ''}
            </div>
          </div>
          {data && (
            <span className={`badge ${data.dataMode === 'LIVE' ? 'live' : 'demo'}`}>
              {data.dataMode} METRICS
            </span>
          )}
        </div>

        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {[7, 28, 90].map((d) => (
            <button key={d} className={`btn btn-sm ${days === d ? 'btn-cyan' : ''}`} onClick={() => setDays(d)}>
              {d}D
            </button>
          ))}
          <button className="btn btn-sm" onClick={() => load(days)} disabled={loading}>
            <RefreshCw size={14} />
          </button>
          <button className="btn btn-sm btn-primary" onClick={generateInsights} disabled={briefLoading || !data}>
            <Sparkles size={14} /> {briefLoading ? 'Analyzing...' : 'Gemini Strategy & Speak'}
          </button>
        </div>
      </div>

      {data?.note && (
        <div style={{ fontSize: 12.5, color: 'var(--text-secondary)', padding: '0 4px' }}>{data.note}</div>
      )}

      {brief && (
        <div className="panel" style={{ borderColor: 'rgba(255, 59, 78, 0.35)', background: 'rgba(255, 59, 78, 0.06)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
            <span className="mono" style={{ fontSize: 11, color: '#ff7a87', fontWeight: 600 }}>
              GEMINI CREATOR STRATEGIST
            </span>
            <button className="btn btn-sm" onClick={() => speakText(brief)}>
              <Volume2 size={13} /> Speak
            </button>
          </div>
          <div style={{ fontSize: 14, lineHeight: 1.55 }}>{brief}</div>
        </div>
      )}

      {data && (
        <>
          <div className="grid-4">
            <div className="panel">
              <div style={{ fontSize: 12, color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: 6 }}>
                <Eye size={14} color="var(--cyan)" /> Views ({days}D)
              </div>
              <div className="mono" style={{ fontSize: 24, fontWeight: 700, marginTop: 8 }}>
                {data.kpis.views.toLocaleString()}
              </div>
              {data.kpis.viewsDeltaPct !== null && (
                <div style={{ fontSize: 12, color: 'var(--emerald)', marginTop: 4 }}>
                  +{data.kpis.viewsDeltaPct}% vs prior
                </div>
              )}
            </div>

            <div className="panel">
              <div style={{ fontSize: 12, color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: 6 }}>
                <Clock size={14} color="var(--amber)" /> Watch Time (Hrs)
              </div>
              <div className="mono" style={{ fontSize: 24, fontWeight: 700, marginTop: 8 }}>
                {data.kpis.watchTimeHours.toLocaleString()}
              </div>
              <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 4 }}>
                Avg Duration: {data.kpis.avgViewDuration}
              </div>
            </div>

            <div className="panel">
              <div style={{ fontSize: 12, color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: 6 }}>
                <Users size={14} color="var(--emerald)" /> Subscribers
              </div>
              <div className="mono" style={{ fontSize: 24, fontWeight: 700, marginTop: 8 }}>
                {data.channel.subscribers.toLocaleString()}
              </div>
              {data.channel.subscriberDelta !== null && (
                <div style={{ fontSize: 12, color: 'var(--emerald)', marginTop: 4 }}>
                  +{data.channel.subscriberDelta.toLocaleString()} new
                </div>
              )}
            </div>

            <div className="panel">
              <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>CTR / Est. Revenue</div>
              <div className="mono" style={{ fontSize: 24, fontWeight: 700, marginTop: 8 }}>
                {data.kpis.ctrPct !== null ? `${data.kpis.ctrPct}%` : `${data.channel.totalViews.toLocaleString()}`}
              </div>
              <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 4 }}>
                {data.kpis.estimatedRevenueUsd !== null
                  ? `Est. Rev: $${data.kpis.estimatedRevenueUsd.toLocaleString()}`
                  : 'Total Channel Views'}
              </div>
            </div>
          </div>

          <div className="grid-2">
            <div className="panel">
              <div className="panel-header">
                <span style={{ fontWeight: 600 }}>Daily / Recent View Velocity</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'flex-end', gap: 8, height: 165, paddingTop: 14 }}>
                {(data.dailySeries || []).map((pt, i) => {
                  const hPct = Math.max(8, Math.round((pt.views / maxViews) * 100));
                  return (
                    <div
                      key={i}
                      style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', height: '100%', justifyContent: 'flex-end' }}
                      title={`${pt.date}: ${pt.views.toLocaleString()} views`}
                    >
                      <div
                        style={{
                          width: '100%',
                          height: `${hPct}%`,
                          borderRadius: '6px 6px 2px 2px',
                          background: 'linear-gradient(180deg, #ff3b4e, rgba(255, 59, 78, 0.25))',
                        }}
                      />
                      <div className="mono" style={{ fontSize: 9.5, color: 'var(--text-muted)', marginTop: 6 }}>
                        {pt.date.slice(5)}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="panel">
              <div className="panel-header">
                <span style={{ fontWeight: 600 }}>Top Performing Videos</span>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {(data.topVideos || []).map((v) => (
                  <div
                    key={v.id}
                    style={{
                      padding: 11,
                      borderRadius: 10,
                      background: 'rgba(255,255,255,0.03)',
                      border: '1px solid var(--border-subtle)',
                    }}
                  >
                    <div style={{ fontWeight: 600, fontSize: 13.5, marginBottom: 4 }}>{v.title}</div>
                    <div className="mono" style={{ display: 'flex', gap: 14, fontSize: 11.5, color: 'var(--text-secondary)', flexWrap: 'wrap' }}>
                      <span>{v.views.toLocaleString()} views</span>
                      <span>{v.likes.toLocaleString()} likes</span>
                      {v.ctrPct !== null && <span>{v.ctrPct}% CTR</span>}
                      {v.avgRetentionPct !== null && <span>{v.avgRetentionPct}% retention</span>}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
