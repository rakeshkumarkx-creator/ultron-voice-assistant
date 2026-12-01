import React, { useEffect, useState } from 'react';
import { Brain, Pin, Plus, Search, Trash2 } from 'lucide-react';
import { api } from '../lib/api.js';

const CATEGORIES = ['all', 'preference', 'finance', 'project', 'person', 'meeting', 'voice', 'general'];

export function MemoryVault({ refreshKey }) {
  const [memories, setMemories] = useState([]);
  const [category, setCategory] = useState('all');
  const [query, setQuery] = useState('');

  const [newCat, setNewCat] = useState('preference');
  const [newTitle, setNewTitle] = useState('');
  const [newContent, setNewContent] = useState('');
  const [newImportance, setNewImportance] = useState(4);
  const [newPinned, setNewPinned] = useState(true);

  const load = () => {
    api.listMemories({ category, query }).then((d) => setMemories(d.memories || [])).catch(() => {});
  };

  useEffect(() => {
    load();
  }, [category, query, refreshKey]);

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!newContent.trim()) return;
    await api.createMemory({
      category: newCat,
      title: newTitle.trim() || newContent.slice(0, 42),
      content: newContent.trim(),
      importance: Number(newImportance),
      pinned: newPinned,
    });
    setNewTitle('');
    setNewContent('');
    load();
  };

  const togglePin = async (mem) => {
    await api.updateMemory(mem.id, { pinned: !mem.pinned });
    load();
  };

  const handleDelete = async (id) => {
    await api.deleteMemory(id);
    load();
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div className="panel" style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <Brain size={19} color="var(--crimson)" />
          <span style={{ fontWeight: 700, fontSize: 16 }}>Persistent SQLite Memory Vault</span>
          <span className="badge live">{memories.length} ACTIVE FACTS</span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8, width: 'min(320px, 100%)' }}>
          <Search size={15} color="var(--text-muted)" />
          <input
            className="input"
            placeholder="Search long-term memory..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
      </div>

      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
        {CATEGORIES.map((c) => (
          <button
            key={c}
            className={`btn btn-sm ${category === c ? 'btn-cyan' : ''}`}
            onClick={() => setCategory(c)}
          >
            {c.toUpperCase()}
          </button>
        ))}
      </div>

      <div className="grid-2" style={{ gridTemplateColumns: 'minmax(280px, 350px) 1fr' }}>
        <div className="panel">
          <div className="panel-header">
            <span style={{ fontWeight: 600 }}>Store New Memory</span>
          </div>
          <form onSubmit={handleCreate} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <select className="select" value={newCat} onChange={(e) => setNewCat(e.target.value)}>
              {CATEGORIES.filter((c) => c !== 'all').map((c) => (
                <option key={c} value={c}>
                  {c.toUpperCase()}
                </option>
              ))}
            </select>
            <input
              className="input"
              placeholder="Short Title"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
            />
            <textarea
              className="textarea"
              rows={4}
              placeholder="Fact, preference, portfolio rule, or person context ULTRON should always remember..."
              value={newContent}
              onChange={(e) => setNewContent(e.target.value)}
            />
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
              <label style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>
                Priority (1-5):
                <select
                  className="select"
                  style={{ width: 65, marginLeft: 8, padding: '4px 8px' }}
                  value={newImportance}
                  onChange={(e) => setNewImportance(e.target.value)}
                >
                  {[5, 4, 3, 2, 1].map((n) => (
                    <option key={n} value={n}>
                      {n}
                    </option>
                  ))}
                </select>
              </label>

              <label style={{ fontSize: 12.5, color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: 6 }}>
                <input type="checkbox" checked={newPinned} onChange={(e) => setNewPinned(e.target.checked)} />
                Pin to Gemini Context
              </label>
            </div>
            <button className="btn btn-primary" type="submit" disabled={!newContent.trim()}>
              <Plus size={15} /> Save to Memory Vault
            </button>
          </form>
        </div>

        <div className="panel">
          <div className="panel-header">
            <span style={{ fontWeight: 600 }}>Stored Memories</span>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {memories.length === 0 && (
              <div style={{ color: 'var(--text-muted)', fontSize: 13.5 }}>No matching memories found.</div>
            )}
            {memories.map((m) => (
              <div
                key={m.id}
                style={{
                  padding: 13,
                  borderRadius: 11,
                  background: 'rgba(255,255,255,0.03)',
                  border: `1px solid ${m.pinned ? 'rgba(255, 59, 78, 0.35)' : 'var(--border-subtle)'}`,
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <span className="badge cyan">{m.category}</span>
                    <span style={{ fontWeight: 600, fontSize: 14 }}>{m.title}</span>
                    <span className="mono" style={{ fontSize: 10.5, color: 'var(--text-muted)' }}>
                      P{m.importance} • {m.source}
                    </span>
                  </div>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <button
                      className={`btn btn-sm ${m.pinned ? 'btn-primary' : ''}`}
                      onClick={() => togglePin(m)}
                      title="Pin/Unpin"
                    >
                      <Pin size={12} />
                    </button>
                    <button className="btn btn-sm" onClick={() => handleDelete(m.id)}>
                      <Trash2 size={12} />
                    </button>
                  </div>
                </div>
                <p style={{ margin: '8px 0 0', fontSize: 13.5, color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                  {m.content}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
