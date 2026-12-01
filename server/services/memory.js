import { db } from '../db.js';

export function listMemories({ category, query, limit = 100 } = {}) {
  let sql = 'SELECT * FROM memories WHERE 1=1';
  const params = [];

  if (category && category !== 'all') {
    sql += ' AND category = ?';
    params.push(category);
  }
  if (query && query.trim()) {
    sql += ' AND (title LIKE ? OR content LIKE ? OR category LIKE ?)';
    const q = `%${query.trim()}%`;
    params.push(q, q, q);
  }

  sql += ' ORDER BY pinned DESC, importance DESC, updated_at DESC LIMIT ?';
  params.push(limit);

  return db.prepare(sql).all(...params);
}

export function createMemory({ category = 'general', title, content, importance = 3, pinned = false, source = 'user' }) {
  const now = new Date().toISOString();
  const cleanTitle = (title || content.slice(0, 48)).trim();
  const res = db.prepare(
    `INSERT INTO memories (category, title, content, importance, pinned, source, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(category, cleanTitle, content.trim(), Math.min(5, Math.max(1, Number(importance) || 3)), pinned ? 1 : 0, source, now, now);

  return db.prepare('SELECT * FROM memories WHERE id = ?').get(res.lastInsertRowid);
}

export function updateMemory(id, patch) {
  const existing = db.prepare('SELECT * FROM memories WHERE id = ?').get(id);
  if (!existing) return null;

  const now = new Date().toISOString();
  const next = {
    category: patch.category ?? existing.category,
    title: patch.title ?? existing.title,
    content: patch.content ?? existing.content,
    importance: patch.importance !== undefined ? Math.min(5, Math.max(1, Number(patch.importance))) : existing.importance,
    pinned: patch.pinned !== undefined ? (patch.pinned ? 1 : 0) : existing.pinned,
  };

  db.prepare(
    `UPDATE memories
     SET category = ?, title = ?, content = ?, importance = ?, pinned = ?, updated_at = ?
     WHERE id = ?`
  ).run(next.category, next.title, next.content, next.importance, next.pinned, now, id);

  return db.prepare('SELECT * FROM memories WHERE id = ?').get(id);
}

export function deleteMemory(id) {
  const res = db.prepare('DELETE FROM memories WHERE id = ?').run(id);
  return res.changes > 0;
}

export function getMemoryContextForPrompt(limit = 20) {
  const rows = db.prepare(
    'SELECT category, title, content, importance, pinned FROM memories ORDER BY pinned DESC, importance DESC, updated_at DESC LIMIT ?'
  ).all(limit);
  if (!rows.length) return 'No stored memories yet.';
  return rows
    .map((m) => `- [${m.category.toUpperCase()}${m.pinned ? ' | PINNED' : ''}] ${m.title}: ${m.content}`)
    .join('\n');
}
