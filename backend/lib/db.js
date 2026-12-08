// Portable DB layer. SQLite (libSQL file) for development, MySQL/MariaDB in production (DB_DIALECT=mysql).
// All SQL in this project is plain ANSI with `?` placeholders so it runs unchanged on both.
import { randomUUID } from 'node:crypto';

const env = (k, d) => process.env[k] ?? d;
export const dialect = () => env('DB_DIALECT', 'libsql');

let _conn;
async function connect() {
  if (_conn) return _conn;
  if (dialect() === 'mysql') {
    const mysql = await import('mysql2/promise');
    const pool = mysql.createPool({
      host: env('CMS_MYSQL_HOST', 'localhost'), port: Number(env('CMS_MYSQL_PORT', 3306)),
      user: env('CMS_MYSQL_USER'), password: env('CMS_MYSQL_PASSWORD'), database: env('CMS_MYSQL_DATABASE'),
      connectionLimit: 5, charset: 'utf8mb4',
    });
    _conn = {
      all: async (sql, args = []) => (await pool.query(sql, args))[0],
      run: async (sql, args = []) => { await pool.query(sql, args); },
    };
  } else {
    const { createClient } = await import('@libsql/client');
    const c = createClient({ url: env('CMS_LIBSQL_URL', 'file:./data/classic1220.db'), authToken: env('CMS_LIBSQL_AUTH_TOKEN') });
    _conn = {
      all: async (sql, args = []) => (await c.execute({ sql, args })).rows.map((r) => ({ ...r })),
      run: async (sql, args = []) => { await c.execute({ sql, args }); },
    };
  }
  return _conn;
}

export const all = async (sql, args) => (await connect()).all(sql, args);
export const one = async (sql, args) => (await all(sql, args))[0] ?? null;
export const run = async (sql, args) => (await connect()).run(sql, args);
export const uuid = randomUUID;
export const now = () => new Date().toISOString();

// ---- content blocks (site data) with draft / publish ----
export async function getContent() {
  const rows = await all('SELECT content_key, content_value, draft_value, updated_at FROM c1220_content');
  return rows;
}
export async function setContent(key, value, { draft = false } = {}) {
  const json = JSON.stringify(value);
  const existing = await one('SELECT content_key FROM c1220_content WHERE content_key = ?', [key]);
  if (draft) {
    if (existing) await run('UPDATE c1220_content SET draft_value = ? WHERE content_key = ?', [json, key]);
    else await run('INSERT INTO c1220_content (content_key, content_value, draft_value, updated_at) VALUES (?, ?, ?, ?)', [key, 'null', json, now()]);
  } else if (existing) {
    await run('UPDATE c1220_content SET content_value = ?, draft_value = NULL, updated_at = ? WHERE content_key = ?', [json, now(), key]);
  } else {
    await run('INSERT INTO c1220_content (content_key, content_value, updated_at) VALUES (?, ?, ?)', [key, json, now()]);
  }
}

const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS c1220_pages (
     id VARCHAR(36) NOT NULL PRIMARY KEY, slug VARCHAR(120) NOT NULL UNIQUE, title VARCHAR(300) NOT NULL,
     status VARCHAR(20) NOT NULL DEFAULT 'draft', tree LONGTEXT, draft_tree LONGTEXT, settings TEXT,
     created_at VARCHAR(40) NOT NULL, updated_at VARCHAR(40) NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS c1220_content (
     content_key VARCHAR(100) NOT NULL PRIMARY KEY,
     content_value LONGTEXT NOT NULL, draft_value LONGTEXT,
     updated_at VARCHAR(40) NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS c1220_newsletter (
     id VARCHAR(36) NOT NULL PRIMARY KEY, email VARCHAR(255) NOT NULL UNIQUE,
     source VARCHAR(60) NOT NULL, created_at VARCHAR(40) NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS c1220_contact_messages (
     id VARCHAR(36) NOT NULL PRIMARY KEY, name VARCHAR(200) NOT NULL, email VARCHAR(255) NOT NULL,
     topic VARCHAR(100) NOT NULL, message TEXT NOT NULL, status VARCHAR(20) NOT NULL DEFAULT 'new', created_at VARCHAR(40) NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS c1220_admins (
     id VARCHAR(36) NOT NULL PRIMARY KEY, email VARCHAR(255) NOT NULL UNIQUE, name VARCHAR(200) NOT NULL,
     password_hash VARCHAR(255) NOT NULL, role VARCHAR(20) NOT NULL DEFAULT 'editor',
     created_at VARCHAR(40) NOT NULL, last_login VARCHAR(40))`,
  `CREATE TABLE IF NOT EXISTS c1220_media (
     id VARCHAR(36) NOT NULL PRIMARY KEY, filename VARCHAR(255) NOT NULL, url VARCHAR(500) NOT NULL,
     mime VARCHAR(100) NOT NULL, size_bytes INT NOT NULL DEFAULT 0, alt VARCHAR(300), created_at VARCHAR(40) NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS c1220_activity (
     id VARCHAR(36) NOT NULL PRIMARY KEY, admin_email VARCHAR(255) NOT NULL, action VARCHAR(60) NOT NULL,
     target VARCHAR(300), created_at VARCHAR(40) NOT NULL)`,
];

export async function ensureSchema() {
  for (const sql of SCHEMA) await run(sql);
}

export async function logActivity(email, action, target = '') {
  try { await run('INSERT INTO c1220_activity (id, admin_email, action, target, created_at) VALUES (?, ?, ?, ?, ?)', [uuid(), email, action, String(target).slice(0, 300), now()]); } catch { /* never block on logging */ }
}
