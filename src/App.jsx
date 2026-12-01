import React, { useEffect, useState } from 'react';
import { Lock, Settings } from 'lucide-react';
import { api, onUnauthorized } from './lib/api.js';
import { MobileNav, Sidebar } from './components/Sidebar.jsx';
import { VoiceConsole } from './components/VoiceConsole.jsx';
import { CallsMeetings } from './components/CallsMeetings.jsx';
import { StockReports } from './components/StockReports.jsx';
import { YouTubeAnalytics } from './components/YouTubeAnalytics.jsx';
import { CalendarView } from './components/CalendarView.jsx';
import { MemoryVault } from './components/MemoryVault.jsx';
import { SettingsModal } from './components/SettingsModal.jsx';
import { LockScreen } from './components/LockScreen.jsx';

const TAB_TITLES = {
  voice: 'Command Center // Voice Core',
  calls: 'Calls & Meetings Copilot',
  stocks: 'Pre-Market Stock Reports',
  youtube: 'YouTube Creator Analytics',
  calendar: 'Calendar Sync & Agenda',
  memory: 'Persistent Memory Vault',
};

export default function App() {
  const [activeTab, setActiveTab] = useState('voice');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [voiceStatus, setVoiceStatus] = useState(null);
  const [authState, setAuthState] = useState({ checked: false, protected: false, authenticated: true, offline: false });
  const [refreshKey, setRefreshKey] = useState(0);

  const loadHealth = () => {
    api
      .health()
      .then((res) => setVoiceStatus(res.voice || null))
      .catch(() => {});
  };

  const checkAuth = () => {
    api
      .authStatus()
      .then((res) => {
        setAuthState({
          checked: true,
          protected: Boolean(res.protected),
          authenticated: Boolean(res.authenticated),
          offline: false,
        });
        if (res.authenticated) {
          loadHealth();
        }
      })
      .catch(() => {
        setAuthState({ checked: true, protected: false, authenticated: false, offline: true });
      });
  };

  useEffect(() => {
    onUnauthorized(() => {
      setAuthState((prev) => ({ ...prev, checked: true, protected: true, authenticated: false }));
    });
    checkAuth();
  }, []);

  useEffect(() => {
    if (authState.checked && authState.authenticated) {
      loadHealth();
    }
  }, [refreshKey]);

  const bumpRefresh = () => setRefreshKey((k) => k + 1);

  if (!authState.checked) {
    return (
      <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', color: 'var(--text-secondary)' }}>
        <div className="mono" style={{ fontSize: 13 }}>INITIALIZING ULTRON CORE...</div>
      </div>
    );
  }

  if (authState.offline || (authState.protected && !authState.authenticated)) {
    return (
      <LockScreen
        serverOffline={authState.offline}
        onUnlocked={() => {
          checkAuth();
          bumpRefresh();
        }}
      />
    );
  }

  const handleLock = async () => {
    await api.logout().catch(() => {});
    setAuthState((prev) => ({ ...prev, authenticated: false }));
  };

  return (
    <div className="app-shell">
      <Sidebar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        onOpenSettings={() => setSettingsOpen(true)}
        voiceStatus={voiceStatus}
      />

      <div className="main-area">
        <header className="topbar">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span style={{ fontWeight: 700, fontSize: 15.5 }}>{TAB_TITLES[activeTab]}</span>
            <span className="badge live">GEMINI ONLINE</span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span className={`badge ${voiceStatus?.elevenlabsConfigured ? 'live' : 'demo'}`}>
              {voiceStatus?.elevenlabsConfigured ? '11LABS READY' : '11LABS KEY NEEDED'}
            </span>
            {authState.protected && (
              <button className="btn btn-sm" onClick={handleLock} title="Lock ULTRON">
                <Lock size={14} />
                <span>Lock</span>
              </button>
            )}
            <button className="btn btn-sm" onClick={() => setSettingsOpen(true)}>
              <Settings size={14} />
              <span>Settings</span>
            </button>
          </div>
        </header>

        <MobileNav activeTab={activeTab} onSelectTab={setActiveTab} />

        <main className="content-scroll">
          {activeTab === 'voice' && (
            <VoiceConsole onDataChanged={bumpRefresh} voiceStatus={voiceStatus} />
          )}
          {activeTab === 'calls' && (
            <CallsMeetings refreshKey={refreshKey} onDataChanged={bumpRefresh} />
          )}
          {activeTab === 'stocks' && <StockReports refreshKey={refreshKey} />}
          {activeTab === 'youtube' && <YouTubeAnalytics refreshKey={refreshKey} />}
          {activeTab === 'calendar' && <CalendarView refreshKey={refreshKey} />}
          {activeTab === 'memory' && <MemoryVault refreshKey={refreshKey} />}
        </main>
      </div>

      <SettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        onSaved={() => {
          checkAuth();
          loadHealth();
          bumpRefresh();
        }}
      />
    </div>
  );
}
