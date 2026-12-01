import React from 'react';
import {
  Activity,
  Brain,
  Calendar,
  Cpu,
  PhoneCall,
  Settings,
  TrendingUp,
  Youtube,
} from 'lucide-react';

const NAV_ITEMS = [
  { id: 'voice', label: 'Voice Core', icon: Cpu },
  { id: 'calls', label: 'Calls & Meetings', icon: PhoneCall },
  { id: 'stocks', label: 'Pre-Market Stocks', icon: TrendingUp },
  { id: 'youtube', label: 'YouTube Analytics', icon: Youtube },
  { id: 'calendar', label: 'Calendar Sync', icon: Calendar },
  { id: 'memory', label: 'Memory Vault', icon: Brain },
];

export function Sidebar({ activeTab, onSelectTab, onOpenSettings, voiceStatus }) {
  return (
    <aside className="sidebar">
      <div className="brand-lockup">
        <div className="brand-core">U</div>
        <div>
          <div style={{ fontWeight: 700, fontSize: 15, letterSpacing: '0.08em' }}>ULTRON</div>
          <div className="mono" style={{ fontSize: 11, color: 'var(--text-muted)' }}>
            VOICE OS // v1.0
          </div>
        </div>
      </div>

      <nav className="nav-list">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              className={`nav-item ${activeTab === item.id ? 'active' : ''}`}
              onClick={() => onSelectTab(item.id)}
            >
              <Icon size={17} />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      <div
        style={{
          borderTop: '1px solid var(--border-subtle)',
          paddingTop: 14,
          display: 'flex',
          flexDirection: 'column',
          gap: 10,
        }}
      >
        <div
          style={{
            background: 'rgba(255,255,255,0.03)',
            border: '1px solid var(--border-subtle)',
            borderRadius: 10,
            padding: '10px 11px',
            fontSize: 11.5,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
            <span style={{ color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: 5 }}>
              <Activity size={13} color="var(--crimson)" /> Voice Engine
            </span>
            <span className={`badge ${voiceStatus?.elevenlabsConfigured ? 'live' : 'demo'}`}>
              {voiceStatus?.elevenlabsConfigured ? '11Labs' : 'Fallback'}
            </span>
          </div>
          <div className="mono" style={{ fontSize: 10.5, color: 'var(--text-muted)', wordBreak: 'break-all' }}>
            ID: {voiceStatus?.voiceId || 'pNInz6obpgDQGcFmaJgB'}
          </div>
        </div>

        <button className="btn" onClick={onOpenSettings} style={{ width: '100%', justifyContent: 'flex-start' }}>
          <Settings size={15} />
          <span>API Keys & Settings</span>
        </button>
      </div>
    </aside>
  );
}

export function MobileNav({ activeTab, onSelectTab }) {
  return (
    <div className="mobile-nav">
      {NAV_ITEMS.map((item) => {
        const Icon = item.icon;
        const active = activeTab === item.id;
        return (
          <button
            key={item.id}
            className={`btn btn-sm ${active ? 'btn-primary' : ''}`}
            onClick={() => onSelectTab(item.id)}
            style={{ flexShrink: 0 }}
          >
            <Icon size={14} />
            <span>{item.label}</span>
          </button>
        );
      })}
    </div>
  );
}
