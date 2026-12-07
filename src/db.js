'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');
const session = require('express-session');
const config = require('./config');

fs.mkdirSync(path.dirname(config.databasePath), { recursive: true });

const db = new DatabaseSync(config.databasePath);
db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA synchronous = NORMAL;
  PRAGMA busy_timeout = 5000;

  CREATE TABLE IF NOT EXISTS enquiries (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    type TEXT NOT NULL,
    name TEXT NOT NULL,
    email TEXT NOT NULL,
    phone TEXT,
    subject TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'new'
      CHECK (status IN ('new', 'contacted', 'closed', 'spam')),
    payload TEXT NOT NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE INDEX IF NOT EXISTS idx_enquiries_created ON enquiries (created_at DESC);
  CREATE INDEX IF NOT EXISTS idx_enquiries_type ON enquiries (type);
  CREATE INDEX IF NOT EXISTS idx_enquiries_status ON enquiries (status);

  CREATE TABLE IF NOT EXISTS sessions (
    sid TEXT PRIMARY KEY,
    data TEXT NOT NULL,
    expires INTEGER NOT NULL
  );

  CREATE INDEX IF NOT EXISTS idx_sessions_expires ON sessions (expires);
`);

const statements = {
  insert: db.prepare(`
    INSERT INTO enquiries (type, name, email, phone, subject, status, payload, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, 'new', ?, ?, ?)
  `),
  get: db.prepare('SELECT * FROM enquiries WHERE id = ?'),
  updateStatus: db.prepare('UPDATE enquiries SET status = ?, updated_at = ? WHERE id = ?'),
  typeCounts: db.prepare('SELECT type, COUNT(*) AS count FROM enquiries GROUP BY type'),
  statusCounts: db.prepare('SELECT status, COUNT(*) AS count FROM enquiries GROUP BY status'),
  getSession: db.prepare('SELECT data, expires FROM sessions WHERE sid = ?'),
  deleteSession: db.prepare('DELETE FROM sessions WHERE sid = ?'),
  upsertSession: db.prepare(`
    INSERT INTO sessions (sid, data, expires) VALUES (?, ?, ?)
    ON CONFLICT(sid) DO UPDATE SET data = excluded.data, expires = excluded.expires
  `),
  touchSession: db.prepare('UPDATE sessions SET expires = ? WHERE sid = ?'),
  cleanSessions: db.prepare('DELETE FROM sessions WHERE expires < ?'),
};

function hydrate(row) {
  if (!row) return null;
  let payload = {};
  try {
    payload = JSON.parse(row.payload);
  } catch {
    payload = {};
  }
  return { ...row, payload };
}

function insertEnquiry(enquiry) {
  const now = new Date().toISOString();
  const result = statements.insert.run(
    enquiry.type,
    enquiry.name,
    enquiry.email,
    enquiry.phone || null,
    enquiry.subject,
    JSON.stringify(enquiry.payload),
    now,
    now,
  );
  return Number(result.lastInsertRowid);
}

function getEnquiry(id) {
  return hydrate(statements.get.get(Number(id)));
}

function updateEnquiryStatus(id, status) {
  statements.updateStatus.run(status, new Date().toISOString(), Number(id));
  return getEnquiry(id);
}

function buildWhere(filters = {}) {
  const clauses = [];
  const params = [];

  if (filters.type) {
    clauses.push('type = ?');
    params.push(filters.type);
  }
  if (filters.status) {
    clauses.push('status = ?');
    params.push(filters.status);
  }
  if (filters.q) {
    const like = `%${filters.q}%`;
    clauses.push('(name LIKE ? OR email LIKE ? OR phone LIKE ? OR subject LIKE ? OR payload LIKE ?)');
    params.push(like, like, like, like, like);
  }

  return {
    where: clauses.length ? `WHERE ${clauses.join(' AND ')}` : '',
    params,
  };
}

function listEnquiries(filters = {}, { limit = 25, offset = 0 } = {}) {
  const { where, params } = buildWhere(filters);
  const rows = db
    .prepare(
      `SELECT * FROM enquiries ${where} ORDER BY created_at DESC, id DESC LIMIT ? OFFSET ?`,
    )
    .all(...params, Number(limit), Number(offset));
  return rows.map(hydrate);
}

function countEnquiries(filters = {}) {
  const { where, params } = buildWhere(filters);
  const row = db.prepare(`SELECT COUNT(*) AS count FROM enquiries ${where}`).get(...params);
  return row ? row.count : 0;
}

function allEnquiries(filters = {}) {
  const { where, params } = buildWhere(filters);
  return db
    .prepare(`SELECT * FROM enquiries ${where} ORDER BY created_at DESC, id DESC`)
    .all(...params)
    .map(hydrate);
}

function summary() {
  const types = Object.fromEntries(statements.typeCounts.all().map((row) => [row.type, row.count]));
  const statuses = Object.fromEntries(
    statements.statusCounts.all().map((row) => [row.status, row.count]),
  );
  return {
    types,
    statuses,
    total: Object.values(types).reduce((sum, count) => sum + count, 0),
  };
}

/* ------------------------------------------------------------------ */
/* express-session store                                               */
/* ------------------------------------------------------------------ */

class SqliteSessionStore extends session.Store {
  constructor() {
    super();
    this.cleanupTimer = setInterval(() => {
      try {
        statements.cleanSessions.run(Date.now());
      } catch (error) {
        console.error('[sessions] cleanup failed:', error.message);
      }
    }, 60 * 60 * 1000);
    this.cleanupTimer.unref?.();
  }

  get(sid, callback) {
    try {
      const row = statements.getSession.get(sid);
      if (!row) return callback(null, null);
      if (row.expires < Date.now()) {
        statements.deleteSession.run(sid);
        return callback(null, null);
      }
      return callback(null, JSON.parse(row.data));
    } catch (error) {
      return callback(error);
    }
  }

  set(sid, session, callback) {
    try {
      const expires = session.cookie?.expires
        ? new Date(session.cookie.expires).getTime()
        : Date.now() + 24 * 60 * 60 * 1000;
      statements.upsertSession.run(sid, JSON.stringify(session), expires);
      callback?.(null);
    } catch (error) {
      callback?.(error);
    }
  }

  touch(sid, session, callback) {
    try {
      const expires = session.cookie?.expires
        ? new Date(session.cookie.expires).getTime()
        : Date.now() + 24 * 60 * 60 * 1000;
      statements.touchSession.run(expires, sid);
      callback?.(null);
    } catch (error) {
      callback?.(error);
    }
  }

  destroy(sid, callback) {
    try {
      statements.deleteSession.run(sid);
      callback?.(null);
    } catch (error) {
      callback?.(error);
    }
  }
}

module.exports = {
  db,
  insertEnquiry,
  getEnquiry,
  updateEnquiryStatus,
  listEnquiries,
  countEnquiries,
  allEnquiries,
  summary,
  SqliteSessionStore,
  close: () => db.close(),
};
