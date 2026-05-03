/*
  StudyFlow – Backend Server
  Stack: Node.js + Express + SQLite
  File: server.js
*/

const express = require('express');
const cors = require('cors');
const Database = require('better-sqlite3');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 5000;

// ─── MIDDLEWARE ───
app.use(cors());
app.use(express.json());

// ─── DATABASE SETUP ───
const db = new Database(path.join(__dirname, 'studyflow.db'));

// Create tables if they don't exist
db.exec(`
  CREATE TABLE IF NOT EXISTS subjects (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    color TEXT NOT NULL DEFAULT '#7c6aff',
    created_at INTEGER DEFAULT (strftime('%s','now'))
  );

  CREATE TABLE IF NOT EXISTS sessions (
    id TEXT PRIMARY KEY,
    subject_id TEXT NOT NULL,
    day TEXT NOT NULL,
    start_time TEXT NOT NULL,
    end_time TEXT NOT NULL,
    notes TEXT,
    created_at INTEGER DEFAULT (strftime('%s','now')),
    FOREIGN KEY (subject_id) REFERENCES subjects(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS tasks (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    subject_id TEXT,
    due_date TEXT,
    done INTEGER DEFAULT 0,
    created_at INTEGER DEFAULT (strftime('%s','now')),
    FOREIGN KEY (subject_id) REFERENCES subjects(id) ON DELETE SET NULL
  );
`);

// ─── HELPER ───
function uid() {
  return Math.random().toString(36).slice(2, 9);
}

// ════════════════════════════
// SUBJECTS ROUTES
// ════════════════════════════

// GET all subjects
app.get('/api/subjects', (req, res) => {
  const subjects = db.prepare('SELECT * FROM subjects ORDER BY created_at ASC').all();
  res.json(subjects);
});

// POST create subject
app.post('/api/subjects', (req, res) => {
  const { name, color } = req.body;
  if (!name) return res.status(400).json({ error: 'Name is required' });
  const id = uid();
  db.prepare('INSERT INTO subjects (id, name, color) VALUES (?, ?, ?)').run(id, name, color || '#7c6aff');
  res.json({ id, name, color });
});

// DELETE subject
app.delete('/api/subjects/:id', (req, res) => {
  db.prepare('DELETE FROM subjects WHERE id = ?').run(req.params.id);
  res.json({ success: true });
});

// ════════════════════════════
// SESSIONS ROUTES
// ════════════════════════════

// GET all sessions
app.get('/api/sessions', (req, res) => {
  const sessions = db.prepare(`
    SELECT s.*, sub.name as subject_name, sub.color as subject_color
    FROM sessions s
    LEFT JOIN subjects sub ON s.subject_id = sub.id
    ORDER BY s.day, s.start_time
  `).all();
  res.json(sessions);
});

// GET sessions for a specific day
app.get('/api/sessions/day/:day', (req, res) => {
  const sessions = db.prepare(`
    SELECT s.*, sub.name as subject_name, sub.color as subject_color
    FROM sessions s
    LEFT JOIN subjects sub ON s.subject_id = sub.id
    WHERE s.day = ?
    ORDER BY s.start_time
  `).all(req.params.day);
  res.json(sessions);
});

// POST create session
app.post('/api/sessions', (req, res) => {
  const { subjectId, day, start, end, notes } = req.body;
  if (!subjectId || !day || !start || !end) {
    return res.status(400).json({ error: 'subjectId, day, start, end are required' });
  }
  if (start >= end) {
    return res.status(400).json({ error: 'End time must be after start time' });
  }
  const id = uid();
  db.prepare(`
    INSERT INTO sessions (id, subject_id, day, start_time, end_time, notes)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(id, subjectId, day, start, end, notes || '');
  res.json({ id, subjectId, day, start, end, notes });
});

// DELETE session
app.delete('/api/sessions/:id', (req, res) => {
  db.prepare('DELETE FROM sessions WHERE id = ?').run(req.params.id);
  res.json({ success: true });
});

// ════════════════════════════
// TASKS ROUTES
// ════════════════════════════

// GET all tasks
app.get('/api/tasks', (req, res) => {
  const tasks = db.prepare(`
    SELECT t.*, sub.name as subject_name, sub.color as subject_color
    FROM tasks t
    LEFT JOIN subjects sub ON t.subject_id = sub.id
    ORDER BY t.done ASC, t.due_date ASC, t.created_at DESC
  `).all();
  res.json(tasks);
});

// POST create task
app.post('/api/tasks', (req, res) => {
  const { name, subjectId, due } = req.body;
  if (!name) return res.status(400).json({ error: 'Task name is required' });
  const id = uid();
  db.prepare(`
    INSERT INTO tasks (id, name, subject_id, due_date)
    VALUES (?, ?, ?, ?)
  `).run(id, name, subjectId || null, due || null);
  res.json({ id, name, subjectId, due });
});

// PATCH update task (toggle done)
app.patch('/api/tasks/:id', (req, res) => {
  const { done } = req.body;
  db.prepare('UPDATE tasks SET done = ? WHERE id = ?').run(done ? 1 : 0, req.params.id);
  res.json({ success: true });
});

// DELETE task
app.delete('/api/tasks/:id', (req, res) => {
  db.prepare('DELETE FROM tasks WHERE id = ?').run(req.params.id);
  res.json({ success: true });
});

// ─── HEALTH CHECK ───
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', message: 'StudyFlow API is running!' });
});

// ─── START SERVER ───
app.listen(PORT, () => {
  console.log(`✅ StudyFlow server running at http://localhost:${PORT}`);
});

module.exports = app;