import express from 'express';
import cors from 'cors';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import db from './db.js';
import { hashPassword, verifyPassword, signToken, requireAuth, optionalAuth } from './auth.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const UPLOAD_DIR = path.join(__dirname, 'uploads');
if (!fs.existsSync(UPLOAD_DIR)) fs.mkdirSync(UPLOAD_DIR);

const app = express();
app.use(cors());
app.use(express.json({ limit: '10mb' })); // doodles arrive as base64 PNGs
app.use('/uploads', express.static(UPLOAD_DIR));

const USERNAME_RE = /^[a-zA-Z0-9_]{3,20}$/;

const toUserResponse = (row) => ({ id: row.id, username: row.username });

const toDoodleResponse = (row) => ({
  id: row.id,
  title: row.title,
  createdAt: row.created_at,
  isPublic: !!row.is_public,
  url: `/uploads/${row.filename}`,
  owner: row.username // present when joined with users, e.g. on the public feed
});

/* -------------------------------------------------------------------- */
/* Auth                                                                  */
/* -------------------------------------------------------------------- */

// POST /api/auth/register - create an account { username, password }
app.post('/api/auth/register', (req, res) => {
  const { username, password } = req.body || {};

  if (typeof username !== 'string' || !USERNAME_RE.test(username)) {
    return res.status(400).json({
      error: 'Username must be 3-20 characters: letters, numbers, underscores only.'
    });
  }
  if (typeof password !== 'string' || password.length < 6) {
    return res.status(400).json({ error: 'Password must be at least 6 characters.' });
  }

  const existing = db.prepare('SELECT id FROM users WHERE username = ?').get(username);
  if (existing) {
    return res.status(409).json({ error: 'That username is already taken.' });
  }

  const passwordHash = hashPassword(password);
  const createdAt = new Date().toISOString();
  const info = db
    .prepare('INSERT INTO users (username, password_hash, created_at) VALUES (?, ?, ?)')
    .run(username, passwordHash, createdAt);

  const user = { id: info.lastInsertRowid, username };
  res.status(201).json({ token: signToken(user), user: toUserResponse(user) });
});

// POST /api/auth/login - { username, password }
app.post('/api/auth/login', (req, res) => {
  const { username, password } = req.body || {};

  if (typeof username !== 'string' || typeof password !== 'string') {
    return res.status(400).json({ error: 'Username and password are required.' });
  }

  const row = db.prepare('SELECT * FROM users WHERE username = ?').get(username);
  if (!row || !verifyPassword(password, row.password_hash)) {
    return res.status(401).json({ error: 'Incorrect username or password.' });
  }

  res.json({ token: signToken(row), user: toUserResponse(row) });
});

// GET /api/auth/me - whoami, using the current token
app.get('/api/auth/me', requireAuth, (req, res) => {
  const row = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);
  if (!row) return res.status(404).json({ error: 'User not found.' });
  res.json({ user: toUserResponse(row) });
});

/* -------------------------------------------------------------------- */
/* Doodles                                                               */
/* -------------------------------------------------------------------- */

// GET /api/doodles - list the signed-in user's own doodles, newest first.
// Supports ?q=search to filter by title.
app.get('/api/doodles', requireAuth, (req, res) => {
  const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
  const rows = q
    ? db
        .prepare('SELECT * FROM doodles WHERE user_id = ? AND title LIKE ? ORDER BY id DESC')
        .all(req.user.id, `%${q}%`)
    : db.prepare('SELECT * FROM doodles WHERE user_id = ? ORDER BY id DESC').all(req.user.id);

  res.json(rows.map(toDoodleResponse));
});

// GET /api/doodles/public - browse doodles every user has marked public.
// Works for logged-out visitors too.
app.get('/api/doodles/public', optionalAuth, (req, res) => {
  const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
  const rows = q
    ? db
        .prepare(
          `SELECT doodles.*, users.username FROM doodles
           JOIN users ON users.id = doodles.user_id
           WHERE doodles.is_public = 1 AND doodles.title LIKE ?
           ORDER BY doodles.id DESC`
        )
        .all(`%${q}%`)
    : db
        .prepare(
          `SELECT doodles.*, users.username FROM doodles
           JOIN users ON users.id = doodles.user_id
           WHERE doodles.is_public = 1
           ORDER BY doodles.id DESC`
        )
        .all();

  res.json(rows.map(toDoodleResponse));
});

// POST /api/doodles - save a new doodle { title, dataUrl, isPublic }
app.post('/api/doodles', requireAuth, (req, res) => {
  const { title, dataUrl, isPublic } = req.body || {};

  if (typeof dataUrl !== 'string' || !dataUrl.startsWith('data:image/png;base64,')) {
    return res.status(400).json({ error: 'dataUrl must be a base64-encoded PNG.' });
  }

  const base64 = dataUrl.replace(/^data:image\/png;base64,/, '');
  const filename = `doodle-${Date.now()}-${req.user.id}.png`;

  try {
    fs.writeFileSync(path.join(UPLOAD_DIR, filename), base64, 'base64');
  } catch (err) {
    return res.status(500).json({ error: 'Could not write image to disk.' });
  }

  const createdAt = new Date().toISOString();
  const cleanTitle = (title || 'Untitled doodle').slice(0, 80);

  const info = db
    .prepare(
      'INSERT INTO doodles (user_id, title, filename, is_public, created_at) VALUES (?, ?, ?, ?, ?)'
    )
    .run(req.user.id, cleanTitle, filename, isPublic ? 1 : 0, createdAt);

  res.status(201).json(
    toDoodleResponse({
      id: info.lastInsertRowid,
      title: cleanTitle,
      filename,
      is_public: isPublic ? 1 : 0,
      created_at: createdAt
    })
  );
});

// PATCH /api/doodles/:id - rename and/or toggle public visibility.
// Body: { title?, isPublic? }. Only the owner can edit.
app.patch('/api/doodles/:id', requireAuth, (req, res) => {
  const id = Number(req.params.id);
  const row = db.prepare('SELECT * FROM doodles WHERE id = ?').get(id);

  if (!row) return res.status(404).json({ error: 'Doodle not found.' });
  if (row.user_id !== req.user.id) {
    return res.status(403).json({ error: "You can't edit someone else's doodle." });
  }

  const { title, isPublic } = req.body || {};
  const nextTitle = typeof title === 'string' && title.trim() ? title.trim().slice(0, 80) : row.title;
  const nextPublic = typeof isPublic === 'boolean' ? (isPublic ? 1 : 0) : row.is_public;

  db.prepare('UPDATE doodles SET title = ?, is_public = ? WHERE id = ?').run(nextTitle, nextPublic, id);

  res.json(toDoodleResponse({ ...row, title: nextTitle, is_public: nextPublic }));
});

// DELETE /api/doodles/:id - only the owner can delete
app.delete('/api/doodles/:id', requireAuth, (req, res) => {
  const id = Number(req.params.id);
  const row = db.prepare('SELECT * FROM doodles WHERE id = ?').get(id);

  if (!row) return res.status(404).json({ error: 'Doodle not found.' });
  if (row.user_id !== req.user.id) {
    return res.status(403).json({ error: "You can't delete someone else's doodle." });
  }

  const filePath = path.join(UPLOAD_DIR, row.filename);
  if (fs.existsSync(filePath)) fs.unlinkSync(filePath);

  db.prepare('DELETE FROM doodles WHERE id = ?').run(id);
  res.status(204).end();
});

const PORT = process.env.PORT || 4000;
app.listen(PORT, () => {
  console.log(`Doodle Gallery API running at http://localhost:${PORT}`);
});
