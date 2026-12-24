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
// listeners told which table was written (the SEO engine uses this to refresh pages the moment Studio saves)
export const writeHooks = new Set();
export const run = async (sql, args) => {
  const r = await (await connect()).run(sql, args);
  const m = /^\s*(?:INSERT\s+(?:OR\s+\w+\s+)?INTO|UPDATE|DELETE\s+FROM)\s+(c1220_\w+)/i.exec(sql);
  if (m) for (const fn of writeHooks) { try { fn(m[1]); } catch { /* ignore */ } }
  return r;
};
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
  `CREATE TABLE IF NOT EXISTS c1220_articles (
     id VARCHAR(36) NOT NULL PRIMARY KEY, slug VARCHAR(190) NOT NULL UNIQUE, title VARCHAR(300) NOT NULL,
     dek TEXT, category VARCHAR(80) NOT NULL DEFAULT 'Local', tags TEXT, content LONGTEXT,
     hero_image VARCHAR(500), status VARCHAR(20) NOT NULL DEFAULT 'draft', author VARCHAR(200),
     published_at VARCHAR(40), created_at VARCHAR(40) NOT NULL, updated_at VARCHAR(40) NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS c1220_autoblog_log (
     id VARCHAR(36) NOT NULL PRIMARY KEY, created_at VARCHAR(40) NOT NULL, source VARCHAR(10) NOT NULL DEFAULT 'auto',
     topic VARCHAR(300), status VARCHAR(10) NOT NULL, title VARCHAR(300), article_id VARCHAR(36), message TEXT,
     model VARCHAR(60), input_tokens INT, output_tokens INT)`,
  `CREATE TABLE IF NOT EXISTS c1220_ad_products (
     id VARCHAR(36) NOT NULL PRIMARY KEY, name VARCHAR(160) NOT NULL, placement VARCHAR(20) NOT NULL, days INT NOT NULL,
     price_cents INT NOT NULL DEFAULT 0, description VARCHAR(400), active INT NOT NULL DEFAULT 0, created_at VARCHAR(40) NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS c1220_ad_orders (
     id VARCHAR(36) NOT NULL PRIMARY KEY, token VARCHAR(64) NOT NULL UNIQUE, status VARCHAR(20) NOT NULL,
     product_name VARCHAR(160) NOT NULL, placement VARCHAR(20) NOT NULL, days INT NOT NULL,
     price_cents INT NOT NULL, tax_cents INT NOT NULL, total_cents INT NOT NULL, currency VARCHAR(3) NOT NULL,
     business VARCHAR(200) NOT NULL, contact_name VARCHAR(200) NOT NULL, email VARCHAR(255) NOT NULL, phone VARCHAR(60),
     link VARCHAR(500) NOT NULL, image VARCHAR(500) NOT NULL, alt VARCHAR(200), start_on VARCHAR(10) NOT NULL, notes TEXT,
     stripe_session VARCHAR(120), stripe_payment VARCHAR(120), paid_at VARCHAR(40), refunded_at VARCHAR(40),
     reviewed_by VARCHAR(255), reviewed_at VARCHAR(40), review_note VARCHAR(600), campaign_id VARCHAR(36), created_at VARCHAR(40) NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS c1220_settings (
     setting_key VARCHAR(100) NOT NULL PRIMARY KEY, setting_value LONGTEXT NOT NULL, updated_at VARCHAR(40) NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS c1220_schedule (
     id VARCHAR(36) NOT NULL PRIMARY KEY, show_name VARCHAR(200) NOT NULL, host VARCHAR(200), show_slug VARCHAR(120),
     days VARCHAR(20) NOT NULL, start_time VARCHAR(5) NOT NULL, end_time VARCHAR(5) NOT NULL, active INT NOT NULL DEFAULT 1, created_at VARCHAR(40) NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS c1220_tracks (
     id VARCHAR(36) NOT NULL PRIMARY KEY, title VARCHAR(300) NOT NULL, artist VARCHAR(300), source VARCHAR(20) NOT NULL, created_at VARCHAR(40) NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS c1220_requests (
     id VARCHAR(36) NOT NULL PRIMARY KEY, name VARCHAR(120) NOT NULL, song VARCHAR(200) NOT NULL, artist VARCHAR(200),
     dedication TEXT, status VARCHAR(12) NOT NULL DEFAULT 'new', created_at VARCHAR(40) NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS c1220_episodes (
     id VARCHAR(36) NOT NULL PRIMARY KEY, title VARCHAR(300) NOT NULL, show_name VARCHAR(200), description TEXT, audio_url VARCHAR(700) NOT NULL,
     image VARCHAR(500), duration VARCHAR(20), published_on VARCHAR(10), active INT NOT NULL DEFAULT 1, plays INT NOT NULL DEFAULT 0, created_at VARCHAR(40) NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS c1220_announcements (
     id VARCHAR(36) NOT NULL PRIMARY KEY, message VARCHAR(400) NOT NULL, link VARCHAR(500), level VARCHAR(12) NOT NULL DEFAULT 'info',
     starts_on VARCHAR(10), ends_on VARCHAR(10), active INT NOT NULL DEFAULT 1, created_at VARCHAR(40) NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS c1220_campaigns (
     id VARCHAR(36) NOT NULL PRIMARY KEY, advertiser VARCHAR(200) NOT NULL, placement VARCHAR(20) NOT NULL, image VARCHAR(500) NOT NULL, link VARCHAR(500),
     alt VARCHAR(200), starts_on VARCHAR(10), ends_on VARCHAR(10), active INT NOT NULL DEFAULT 1, impressions INT NOT NULL DEFAULT 0, clicks INT NOT NULL DEFAULT 0, created_at VARCHAR(40) NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS c1220_listens (
     id VARCHAR(36) NOT NULL PRIMARY KEY, day VARCHAR(10) NOT NULL, started_at VARCHAR(40) NOT NULL, last_seen VARCHAR(40) NOT NULL, seconds INT NOT NULL DEFAULT 0)`,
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
  `CREATE TABLE IF NOT EXISTS c1220_app_keys (
     id VARCHAR(36) NOT NULL PRIMARY KEY, name VARCHAR(120) NOT NULL, platform VARCHAR(20) NOT NULL DEFAULT 'any',
     key_hash VARCHAR(64) NOT NULL UNIQUE, prefix VARCHAR(16) NOT NULL, active INT NOT NULL DEFAULT 1,
     created_by VARCHAR(255), created_at VARCHAR(40) NOT NULL, last_used VARCHAR(40), requests INT NOT NULL DEFAULT 0)`,
  `CREATE TABLE IF NOT EXISTS c1220_devices (
     id VARCHAR(36) NOT NULL PRIMARY KEY, token VARCHAR(500) NOT NULL UNIQUE, platform VARCHAR(20) NOT NULL,
     app_key_id VARCHAR(36), app_version VARCHAR(30), topics VARCHAR(300), created_at VARCHAR(40) NOT NULL, last_seen VARCHAR(40) NOT NULL)`,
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

// ---- generic JSON settings (key → value) ----
export async function getSetting(key, fallback = null) {
  const r = await one('SELECT setting_value FROM c1220_settings WHERE setting_key = ?', [key]);
  if (!r) return fallback;
  try { return JSON.parse(r.setting_value); } catch { return fallback; }
}
export async function setSetting(key, value) {
  const json = JSON.stringify(value);
  if (await one('SELECT setting_key FROM c1220_settings WHERE setting_key = ?', [key])) await run('UPDATE c1220_settings SET setting_value = ?, updated_at = ? WHERE setting_key = ?', [json, now(), key]);
  else await run('INSERT INTO c1220_settings (setting_key, setting_value, updated_at) VALUES (?, ?, ?)', [key, json, now()]);
}
export const delSetting = (key) => run('DELETE FROM c1220_settings WHERE setting_key = ?', [key]);
