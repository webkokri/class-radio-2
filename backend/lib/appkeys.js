// Private API keys for the mobile apps. Only a SHA-256 of each key is stored; the key itself is shown once, when it is created.
import { createHash, randomBytes } from 'node:crypto';
import { all, one, run, uuid, now } from './db.js';
import { fail, clientIp } from './http.js';

export const PLATFORMS = ['ios', 'android', 'any'];
const hash = (k) => createHash('sha256').update(k).digest('hex');

export async function createKey({ name, platform, by }) {
  const key = `c1220_app_${randomBytes(24).toString('hex')}`;
  const id = uuid();
  await run('INSERT INTO c1220_app_keys (id, name, platform, key_hash, prefix, active, created_by, created_at) VALUES (?,?,?,?,?,?,?,?)',
    [id, String(name).slice(0, 120), PLATFORMS.includes(platform) ? platform : 'any', hash(key), key.slice(0, 16), 1, by || '', now()]);
  return { id, key };
}
export const listKeys = () => all('SELECT id, name, platform, prefix, active, created_by, created_at, last_used, requests FROM c1220_app_keys ORDER BY created_at DESC');
export const setActive = (id, active) => run('UPDATE c1220_app_keys SET active = ? WHERE id = ?', [active ? 1 : 0, id]);
export const removeKey = (id) => run('DELETE FROM c1220_app_keys WHERE id = ?', [id]);

// request limit per key AND caller address (per minute, in memory): every install of an app shares one key
const windows = new Map();
function overLimit(id, max) {
  const t = Date.now(); const w = windows.get(id);
  const next = w && t - w.t < 60e3 ? { n: w.n + 1, t: w.t } : { n: 1, t };
  if (windows.size > 20000) windows.clear();
  windows.set(id, next);
  return next.n > max;
}
const bad = new Map();   // failed attempts per IP, so keys cannot be guessed
const blocked = (ip) => { const b = bad.get(ip); return b && b.n >= 20 && Date.now() - b.t < 10 * 60e3; };

/** Wraps a mobile route: needs  Authorization: Bearer <key>  (or X-App-Key). Keys are never accepted in the URL. */
export function appGuard(r, { perMinute = 240 } = {}) {
  const guard = (h) => async (c) => {
    const ip = clientIp(c.req);
    if (blocked(ip)) return fail(c.res, 429, 'Too many failed attempts. Try again later.');
    const raw = String(c.req.headers.authorization || '').replace(/^Bearer\s+/i, '') || String(c.req.headers['x-app-key'] || '');
    const row = raw.startsWith('c1220_app_') ? await one('SELECT id, name, platform, active FROM c1220_app_keys WHERE key_hash = ?', [hash(raw)]) : null;
    if (!row || !Number(row.active)) {
      const b = bad.get(ip); bad.set(ip, b && Date.now() - b.t < 10 * 60e3 ? { n: b.n + 1, t: b.t } : { n: 1, t: Date.now() });
      return fail(c.res, 401, 'Missing, wrong or disabled app key.');
    }
    // nginx appends the real address to X-Forwarded-For, so take the last entry (earlier ones can be faked)
    const caller = String(c.req.headers['x-forwarded-for'] || c.req.socket.remoteAddress || '').split(',').pop().trim();
    if (overLimit(`${row.id}|${caller}`, perMinute)) return fail(c.res, 429, 'Too many requests. Slow down.');
    run('UPDATE c1220_app_keys SET last_used = ?, requests = requests + 1 WHERE id = ?', [now(), row.id]).catch(() => {});
    c.app = row;
    return h(c);
  };
  return Object.fromEntries(['get', 'post', 'put', 'del'].map((m) => [m, (path, h) => r[m](path, guard(h))]));
}
