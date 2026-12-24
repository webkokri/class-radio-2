// Private JSON API for the Classic 1220 mobile apps:  /api/app/v1/…   (every call needs an app key — see lib/appkeys.js).
// Key management for staff lives under /api/admin/app-keys (administrators only).
import fs from 'node:fs';
import { all, one, run, uuid, now, logActivity, getSetting } from '../lib/db.js';
import { ok, fail, send, readJson, str, isEmail } from '../lib/http.js';
import { adminGuard } from '../lib/guard.js';
import { appGuard, createKey, listKeys, setActive, removeKey, PLATFORMS } from '../lib/appkeys.js';
import * as radio from '../lib/radio.js';
import * as articles from '../lib/articles.js';

const running = (row, today) => Number(row.active) && (!row.starts_on || row.starts_on <= today) && (!row.ends_on || row.ends_on >= today);
const slim = (s) => s && { show: s.show_name, host: s.host, slug: s.show_slug, start: s.start_time, end: s.end_time, day: s.nextDay };

export function appRoutes(r) {
  const app = appGuard(r);
  const admin = adminGuard(r);

  /* ---------- everything the home screen needs, in one call ---------- */
  async function snapshot() {
    const settings = await radio.getRadio();
    await radio.pollMetadata(settings);
    const clock = radio.localClock(settings.timezone);
    const slots = await radio.slots();
    const { current, next } = radio.onAir(slots, clock);
    const recent = await all('SELECT title, artist, created_at FROM c1220_tracks ORDER BY created_at DESC LIMIT 10');
    let track = recent[0] && Date.now() - new Date(recent[0].created_at) < 20 * 60e3 ? recent[0] : null;
    if (track) track = { ...track, art: await radio.findArt(track.title, track.artist) };
    return {
      serverTime: now(), timezone: settings.timezone,
      streams: await radio.playableStreams(settings),
      onAir: slim(current), upNext: slim(next), track, recent,
      requestsOpen: settings.requestsOpen,
      announcements: (await all('SELECT * FROM c1220_announcements ORDER BY created_at DESC')).filter((a) => running(a, clock.date)).map((a) => ({ id: a.id, message: a.message, link: a.link, level: a.level })),
      _slots: slots,
    };
  }

  app.get('/api/app/v1/config', async (c) => {
    const { _slots, ...s } = await snapshot();
    const clock = radio.localClock(s.timezone);
    const ads = {};
    for (const a of await all('SELECT * FROM c1220_campaigns')) if (running(a, clock.date)) (ads[a.placement] ||= []).push({ id: a.id, image: a.image, link: a.link, alt: a.alt || a.advertiser });
    send(c.res, 200, { ...s, ads, schedule: _slots.filter((x) => Number(x.active)).map((x) => ({ ...slim(x), days: x.days.split(',').filter((d) => d !== '').map(Number) })), app: { platform: c.app.platform, name: c.app.name }, occasionsOff: await getSetting('occasions_off', []) });
  });

  // open connection that announces each song change instantly (Server-Sent Events: `event: track`, data = { track, recent })
  app.get('/api/app/v1/live', async (c) => { await radio.addLiveClient(c.req, c.res); });

  app.get('/api/app/v1/now-playing', async (c) => { const { _slots, ...s } = await snapshot(); send(c.res, 200, { onAir: s.onAir, upNext: s.upNext, track: s.track, recent: s.recent, serverTime: s.serverTime }); });

  app.get('/api/app/v1/schedule', async (c) => {
    const { timezone } = await radio.getRadio();
    send(c.res, 200, { timezone, schedule: (await radio.slots()).filter((x) => Number(x.active)).map((x) => ({ ...slim(x), days: x.days.split(',').filter((d) => d !== '').map(Number) })) });
  });

  // The app's setup file (backend/app-config.json) plus the server's own address. Only reachable with an app key.
  app.get('/api/app/v1/manifest', async (c) => {
    const host = c.req.headers['x-forwarded-host'] || c.req.headers.host; const proto = String(c.req.headers['x-forwarded-proto'] || '').includes('https') ? 'https' : 'http';
    let file = {};
    try { file = JSON.parse(fs.readFileSync(new URL('../app-config.json', import.meta.url), 'utf8')); } catch { /* use defaults */ }
    send(c.res, 200, { ...file, baseUrl: `${proto}://${host}/api/app/v1`, assetsUrl: `${proto}://${host}`, serverTime: now() });
  });

  /* ---------- news ---------- */
  app.get('/api/app/v1/articles', async (c) => {
    const limit = Math.min(Number(c.query.get('limit')) || 30, 100);
    send(c.res, 200, { articles: await articles.listPublished({ category: c.query.get('category'), limit, exclude: c.query.get('exclude') }) });
  });
  app.get('/api/app/v1/articles/:slug', async (c) => {
    const article = await articles.getPublished(c.params.slug);
    if (!article) return fail(c.res, 404, 'Article not found');
    send(c.res, 200, { article, related: await articles.listPublished({ category: article.category, limit: 3, exclude: article.slug }) });
  });

  /* ---------- podcasts ---------- */
  app.get('/api/app/v1/episodes', async (c) => {
    const { timezone } = await radio.getRadio(); const today = radio.localClock(timezone).date;
    const rows = await all('SELECT id, title, show_name, description, audio_url, image, duration, published_on FROM c1220_episodes WHERE active = 1 ORDER BY published_on DESC, created_at DESC LIMIT 200');
    send(c.res, 200, { episodes: rows.filter((e) => !e.published_on || e.published_on <= today) });
  });
  app.post('/api/app/v1/episodes/:id/play', async (c) => { await run('UPDATE c1220_episodes SET plays = plays + 1 WHERE id = ?', [c.params.id]); ok(c.res); });

  /* ---------- listener actions ---------- */
  app.post('/api/app/v1/requests', async (c) => {
    const b = await readJson(c.req);
    if (!(await radio.getRadio()).requestsOpen) return fail(c.res, 400, 'Song requests are closed right now.');
    const name = str(b.name, 120), song = str(b.song, 200);
    if (!name || !song) return fail(c.res, 400, 'Your name and a song title are required.');
    await run('INSERT INTO c1220_requests (id, name, song, artist, dedication, status, created_at) VALUES (?,?,?,?,?,?,?)', [uuid(), name, song, str(b.artist, 200), str(b.dedication, 500), 'new', now()]);
    ok(c.res);
  });
  app.post('/api/app/v1/contact', async (c) => {
    const b = await readJson(c.req);
    const name = str(b.name, 200), email = str(b.email, 255), message = str(b.message, 5000);
    if (!name || !isEmail(email) || !message) return fail(c.res, 400, 'Name, a valid email and a message are required.');
    await run('INSERT INTO c1220_contact_messages (id, name, email, topic, message, created_at) VALUES (?,?,?,?,?,?)', [uuid(), name, email, str(b.topic, 100) || 'Mobile app', message, now()]);
    ok(c.res);
  });
  app.post('/api/app/v1/newsletter', async (c) => {
    const email = str((await readJson(c.req)).email, 255).toLowerCase();
    if (!isEmail(email)) return fail(c.res, 400, 'Please enter a valid email address.');
    if (!(await one('SELECT id FROM c1220_newsletter WHERE email = ?', [email]))) await run('INSERT INTO c1220_newsletter (id, email, source, created_at) VALUES (?,?,?,?)', [uuid(), email, `app-${c.app.platform}`, now()]);
    ok(c.res);
  });

  /* ---------- statistics ---------- */
  // call every 30 s while audio plays; "session" is a random UUID the app keeps per install
  app.post('/api/app/v1/heartbeat', async (c) => {
    const id = str((await readJson(c.req)).session, 36);
    if (!/^[a-f0-9-]{36}$/.test(id)) return fail(c.res, 400, 'Bad session.');
    const row = await one('SELECT last_seen, seconds FROM c1220_listens WHERE id = ?', [id]);
    const { timezone } = await radio.getRadio();
    if (!row) await run('INSERT INTO c1220_listens (id, day, started_at, last_seen, seconds) VALUES (?,?,?,?,?)', [id, radio.localClock(timezone).date, now(), now(), 0]);
    else { const gap = Math.round((Date.now() - new Date(row.last_seen)) / 1000); await run('UPDATE c1220_listens SET last_seen = ?, seconds = ? WHERE id = ?', [now(), Number(row.seconds) + (gap <= 90 ? gap : 0), id]); }
    ok(c.res);
  });
  app.post('/api/app/v1/ad-event', async (c) => {
    const b = await readJson(c.req);
    const col = b.event === 'click' ? 'clicks' : 'impressions';
    await run(`UPDATE c1220_campaigns SET ${col} = ${col} + 1 WHERE id = ?`, [str(b.id, 36)]);
    ok(c.res);
  });

  /* ---------- push-notification registry (the app sends its FCM / APNs token here) ---------- */
  app.post('/api/app/v1/devices', async (c) => {
    const b = await readJson(c.req);
    const token = str(b.token, 500), platform = ['ios', 'android'].includes(b.platform) ? b.platform : '';
    if (token.length < 20 || !platform) return fail(c.res, 400, 'A push token and platform (ios or android) are required.');
    const topics = (Array.isArray(b.topics) ? b.topics : []).map((t) => str(t, 40)).filter(Boolean).slice(0, 10).join(',');
    const old = await one('SELECT id FROM c1220_devices WHERE token = ?', [token]);
    if (old) await run('UPDATE c1220_devices SET platform = ?, app_key_id = ?, app_version = ?, topics = ?, last_seen = ? WHERE id = ?', [platform, c.app.id, str(b.appVersion, 30), topics, now(), old.id]);
    else await run('INSERT INTO c1220_devices (id, token, platform, app_key_id, app_version, topics, created_at, last_seen) VALUES (?,?,?,?,?,?,?,?)', [uuid(), token, platform, c.app.id, str(b.appVersion, 30), topics, now(), now()]);
    ok(c.res);
  });
  app.del('/api/app/v1/devices', async (c) => { await run('DELETE FROM c1220_devices WHERE token = ?', [str((await readJson(c.req)).token, 500)]); ok(c.res); });

  /* ---------- Studio: manage the keys (administrators only) ---------- */
  admin.get('/api/admin/app-keys', async (c) => ok(c.res, { apiUrl: (process.env.API_PUBLIC_URL || '').replace(/\/+$/, ''), keys: await listKeys(), devices: Number((await one('SELECT COUNT(*) AS n FROM c1220_devices')).n) }), 'admin');
  admin.post('/api/admin/app-keys', async (c) => {
    const b = await readJson(c.req); const name = str(b.name, 120);
    if (!name) return fail(c.res, 400, 'Give the key a name, e.g. "iPhone app".');
    const k = await createKey({ name, platform: PLATFORMS.includes(b.platform) ? b.platform : 'any', by: c.admin.email });
    await logActivity(c.admin.email, 'created app key', name);
    ok(c.res, { ...k, note: 'Copy this key now — it cannot be shown again.' });
  }, 'admin');
  admin.put('/api/admin/app-keys/:id', async (c) => { await setActive(c.params.id, (await readJson(c.req)).active !== false); await logActivity(c.admin.email, 'changed app key', c.params.id); ok(c.res); }, 'admin');
  admin.del('/api/admin/app-keys/:id', async (c) => { await removeKey(c.params.id); await logActivity(c.admin.email, 'deleted app key', c.params.id); ok(c.res); }, 'admin');
}
