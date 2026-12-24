// Radio API: public player data + forms, studio-software hook, and the admin tools.
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { all, one, run, uuid, now, getSetting, setSetting, logActivity } from '../lib/db.js';
import { ok, fail, send, readJson, str, clientIp } from '../lib/http.js';
import { adminGuard } from '../lib/guard.js';
import { rateLimit } from '../lib/limit.js';
import * as radio from '../lib/radio.js';
import { saveAudio } from '../lib/media.js';
import { bookingOpen } from '../lib/adsales.js';

const isoDay = (v) => (/^\d{4}-\d{2}-\d{2}$/.test(v) ? v : '');
const running = (row, today) => Number(row.active) && (!row.starts_on || row.starts_on <= today) && (!row.ends_on || row.ends_on >= today);
const safeLink = (v) => (/^(https?:\/\/|\/|mailto:|tel:)/i.test(str(v, 500)) ? str(v, 500) : '');
const safeMedia = (v) => (/^(https?:\/\/|\/uploads\/|\/images\/)/i.test(str(v, 700)) ? str(v, 700) : '');
const hash = (k) => createHash('sha256').update(k).digest();

/* Table-backed tools: field → cleaner. Used for list / create / update / delete in Studio. */
const text = (n) => (v) => str(v, n);
const bool = (v) => (v === false || v === 0 || v === '0' ? 0 : 1);
const time = (v) => (/^([01]\d|2[0-3]):[0-5]\d$/.test(v) ? v : '');
const TOOLS = {
  schedule: { table: 'c1220_schedule', order: 'start_time, show_name', label: 'schedule slot', required: ['show_name', 'days', 'start_time', 'end_time'], name: 'show_name',
    fields: { show_name: text(200), host: text(200), show_slug: text(120), days: (v) => [...new Set(String(v || '').split(',').filter((d) => /^[0-6]$/.test(d)))].join(','), start_time: time, end_time: time, active: bool } },
  episodes: { table: 'c1220_episodes', order: 'published_on DESC, created_at DESC', label: 'episode', required: ['title', 'audio_url'], name: 'title',
    fields: { title: text(300), show_name: text(200), description: text(3000), audio_url: safeMedia, image: safeMedia, duration: text(20), published_on: isoDay, active: bool } },
  announcements: { table: 'c1220_announcements', order: 'created_at DESC', label: 'announcement', required: ['message'], name: 'message',
    fields: { message: text(400), link: safeLink, level: (v) => (['info', 'alert', 'contest'].includes(v) ? v : 'info'), starts_on: isoDay, ends_on: isoDay, active: bool } },
  campaigns: { table: 'c1220_campaigns', order: 'created_at DESC', label: 'ad campaign', required: ['advertiser', 'image', 'placement'], name: 'advertiser',
    fields: { advertiser: text(200), placement: (v) => (['leaderboard', 'rectangle', 'footer'].includes(v) ? v : ''), image: safeMedia, link: safeLink, alt: text(200), starts_on: isoDay, ends_on: isoDay, active: bool } },
};

export function radioRoutes(r) {
  const limit = rateLimit(10);
  const beats = rateLimit(120);
  const { get, post, put, del } = adminGuard(r);
  const log = (c, action, target) => logActivity(c.admin.email, action, target);

  /* ================= public ================= */
  r.get('/api/radio', async (c) => {
    const settings = await radio.getRadio();
    await radio.pollMetadata(settings);
    const clock = radio.localClock(settings.timezone);
    const { current, next } = radio.onAir(await radio.slots(), clock);
    const slim = (s) => s && { show: s.show_name, host: s.host, slug: s.show_slug, start: s.start_time, end: s.end_time, day: s.nextDay };
    const { track: fresh, recent } = await radio.nowPlaying(true);
    const ads = {};
    for (const a of await all('SELECT * FROM c1220_campaigns')) if (running(a, clock.date)) (ads[a.placement] ||= []).push({ id: a.id, src: a.image, href: a.link, alt: a.alt || a.advertiser });
    send(c.res, 200, {
      streams: await radio.playableStreams(settings),
      onAir: slim(current), upNext: slim(next), track: fresh, recent,
      schedule: (await radio.slots()).filter((s) => Number(s.active)).map((s) => ({ ...slim(s), days: s.days.split(',').map(Number) })),
      announcements: (await all('SELECT * FROM c1220_announcements ORDER BY created_at DESC')).filter((a) => running(a, clock.date)).map((a) => ({ id: a.id, message: a.message, link: a.link, level: a.level })),
      ads, requestsOpen: settings.requestsOpen, timezone: settings.timezone, booking: await bookingOpen(),
    }, { 'Cache-Control': 'no-store' });
  });

  // open connection that announces each song change the moment it happens (the website and the apps listen to this)
  const liveLimit = rateLimit(30);
  r.get('/api/radio/live', async (c) => { if (liveLimit(c)) return; await radio.addLiveClient(c.req, c.res); });

  r.get('/api/episodes', async (c) => {
    const rows = await all('SELECT id, title, show_name, description, audio_url, image, duration, published_on FROM c1220_episodes WHERE active = 1 ORDER BY published_on DESC, created_at DESC LIMIT 200');
    const { timezone } = await radio.getRadio();
    const today = radio.localClock(timezone).date;
    send(c.res, 200, { episodes: rows.filter((e) => !e.published_on || e.published_on <= today) }, { 'Cache-Control': 'no-cache' });
  });

  r.post('/api/radio/requests', async (c) => {
    if (limit(c)) return;
    const b = await readJson(c.req);
    if (!(await radio.getRadio()).requestsOpen) return fail(c.res, 400, 'Song requests are closed right now.');
    const name = str(b.name, 120), song = str(b.song, 200);
    if (!name || !song) return fail(c.res, 400, 'Your name and a song title are required.');
    await run('INSERT INTO c1220_requests (id, name, song, artist, dedication, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)', [uuid(), name, song, str(b.artist, 200), str(b.dedication, 500), 'new', now()]);
    ok(c.res);
  });

  // anonymous listening statistics: the web player pings every 30 seconds while audio plays
  r.post('/api/radio/heartbeat', async (c) => {
    if (beats(c)) return;
    const id = str((await readJson(c.req)).session, 36);
    if (!/^[a-f0-9-]{36}$/.test(id)) return fail(c.res, 400, 'Bad session.');
    const row = await one('SELECT last_seen, seconds FROM c1220_listens WHERE id = ?', [id]);
    const { timezone } = await radio.getRadio();
    if (!row) await run('INSERT INTO c1220_listens (id, day, started_at, last_seen, seconds) VALUES (?, ?, ?, ?, ?)', [id, radio.localClock(timezone).date, now(), now(), 0]);
    else {
      const gap = Math.round((Date.now() - new Date(row.last_seen)) / 1000);
      await run('UPDATE c1220_listens SET last_seen = ?, seconds = ? WHERE id = ?', [now(), Number(row.seconds) + (gap <= 90 ? gap : 0), id]);
    }
    ok(c.res);
  });

  r.post('/api/radio/ad-event', async (c) => {
    if (beats(c)) return;
    const b = await readJson(c.req);
    const col = b.event === 'click' ? 'clicks' : 'impressions';
    await run(`UPDATE c1220_campaigns SET ${col} = ${col} + 1 WHERE id = ?`, [str(b.id, 36)]);
    ok(c.res);
  });

  r.post('/api/radio/episode-play', async (c) => {
    if (beats(c)) return;
    await run('UPDATE c1220_episodes SET plays = plays + 1 WHERE id = ?', [str((await readJson(c.req)).id, 36)]);
    ok(c.res);
  });

  // Studio / playout software sends the current song here:  /api/radio/now-playing?key=…&artist=…&title=…
  const push = async (c) => {
    if (beats(c)) return;
    const body = c.req.method === 'POST' ? await readJson(c.req).catch(() => ({})) : {};
    const key = String(c.req.headers['x-api-key'] || c.query.get('key') || body.key || '');
    const saved = await getSetting('radio_key');
    if (!saved || !key || !timingSafeEqual(hash(key), Buffer.from(saved, 'hex'))) return fail(c.res, 401, 'Wrong or missing key.');
    const title = body.title || c.query.get('title');
    if (!str(title, 300)) return fail(c.res, 400, 'A title is required.');
    ok(c.res, { ok: true, added: await radio.addTrack(title, body.artist || c.query.get('artist'), 'push') });
  };
  r.get('/api/radio/now-playing', push);
  r.post('/api/radio/now-playing', push);

  /* ================= admin ================= */
  get('/api/admin/radio/overview', async (c) => {
    const settings = await radio.getRadio();
    await radio.pollMetadata(settings);
    const clock = radio.localClock(settings.timezone);
    const { current, next } = radio.onAir(await radio.slots(), clock);
    const listening = await one('SELECT COUNT(*) AS n FROM c1220_listens WHERE last_seen > ?', [new Date(Date.now() - 75e3).toISOString()]);
    const days = [...Array(14)].map((_, i) => radio.localClock(settings.timezone, new Date(Date.now() - (13 - i) * 864e5)).date);
    const rows = await all('SELECT day, COUNT(*) AS sessions, SUM(seconds) AS seconds FROM c1220_listens WHERE day >= ? GROUP BY day', [days[0]]);
    const by = Object.fromEntries(rows.map((x) => [x.day, x]));
    ok(c.res, {
      listeners: Number(listening.n), current, next, clock,
      stats: days.map((day) => ({ day, sessions: Number(by[day]?.sessions || 0), hours: Math.round((Number(by[day]?.seconds || 0) / 3600) * 10) / 10 })),
      tracks: await all('SELECT * FROM c1220_tracks ORDER BY created_at DESC LIMIT 25'),
      newRequests: Number((await one("SELECT COUNT(*) AS n FROM c1220_requests WHERE status = 'new'")).n),
      streams: await radio.playableStreams(settings), source: settings.metadata.source,
    });
  });
  post('/api/admin/radio/now-playing', async (c) => {
    const b = await readJson(c.req);
    if (!str(b.title, 300)) return fail(c.res, 400, 'Enter a song title.');
    await radio.addTrack(b.title, b.artist, 'manual'); await log(c, 'set now playing', str(b.title, 200)); ok(c.res);
  });
  del('/api/admin/radio/tracks/:id', async (c) => { await run('DELETE FROM c1220_tracks WHERE id = ?', [c.params.id]); ok(c.res); });

  // Holiday animations switched off in Studio; the website and the apps both leave these out.
  get('/api/admin/radio/occasions', async (c) => ok(c.res, { off: await getSetting('occasions_off', []) }));
  put('/api/admin/radio/occasions', async (c) => {
    const b = await readJson(c.req);
    const off = [...new Set(Array.isArray(b.off) ? b.off : [])].filter((id) => typeof id === 'string' && /^[a-z]{2,40}$/.test(id)).slice(0, 60);
    await setSetting('occasions_off', off); await log(c, 'updated holiday animations', off.join(', ') || 'all on'); ok(c.res, { off });
  });

  get('/api/admin/radio/settings', async (c) => ok(c.res, { settings: await radio.getRadio(), types: radio.STREAM_TYPES, hasKey: !!(await getSetting('radio_key')) }));
  put('/api/admin/radio/settings', async (c) => {
    const settings = radio.cleanRadio(await readJson(c.req));
    await setSetting('radio', settings); await log(c, 'updated stream settings', `${settings.streams.length} stream(s)`); ok(c.res, { settings });
  }, 'admin');
  post('/api/admin/radio/test', async (c) => { const b = await readJson(c.req); ok(c.res, await radio.testStream(b.url, b.type)); }, 'admin');
  post('/api/admin/radio/key', async (c) => {
    const key = randomBytes(24).toString('base64url');
    await setSetting('radio_key', hash(key).toString('hex')); await log(c, 'created a now-playing key', ''); ok(c.res, { key });
  }, 'admin');

  get('/api/admin/radio/requests', async (c) => ok(c.res, { items: await all('SELECT * FROM c1220_requests ORDER BY created_at DESC LIMIT 500') }));
  put('/api/admin/radio/requests/:id', async (c) => {
    const b = await readJson(c.req); const status = ['new', 'queued', 'played', 'declined'].includes(b.status) ? b.status : 'new';
    await run('UPDATE c1220_requests SET status = ? WHERE id = ?', [status, c.params.id]); ok(c.res);
  });
  del('/api/admin/radio/requests/:id', async (c) => { await run('DELETE FROM c1220_requests WHERE id = ?', [c.params.id]); ok(c.res); });

  post('/api/admin/radio/audio', async (c) => {
    const name = str(c.query.get('filename'), 200) || 'audio';
    const f = await saveAudio(c.req, name);
    await run('INSERT INTO c1220_media (id, filename, url, mime, size_bytes, alt, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)', [uuid(), name, f.url, f.mime, f.size, '', now()]);
    await log(c, 'uploaded audio', name); ok(c.res, { url: f.url });
  });

  for (const [kind, tool] of Object.entries(TOOLS)) {
    const clean = (b) => Object.fromEntries(Object.entries(tool.fields).map(([k, f]) => [k, f(b[k])]));
    const missing = (row) => tool.required.find((k) => !row[k]);
    get(`/api/admin/radio/${kind}`, async (c) => ok(c.res, { items: await all(`SELECT * FROM ${tool.table} ORDER BY ${tool.order}`) }));
    post(`/api/admin/radio/${kind}`, async (c) => {
      const row = clean(await readJson(c.req));
      if (missing(row)) return fail(c.res, 400, `Please fill in “${missing(row).replace(/_/g, ' ')}”.`);
      const cols = ['id', ...Object.keys(row), 'created_at'];
      await run(`INSERT INTO ${tool.table} (${cols.join(', ')}) VALUES (${cols.map(() => '?').join(', ')})`, [uuid(), ...Object.values(row), now()]);
      await log(c, `added ${tool.label}`, row[tool.name]); ok(c.res);
    });
    put(`/api/admin/radio/${kind}/:id`, async (c) => {
      const row = clean(await readJson(c.req));
      if (missing(row)) return fail(c.res, 400, `Please fill in “${missing(row).replace(/_/g, ' ')}”.`);
      await run(`UPDATE ${tool.table} SET ${Object.keys(row).map((k) => `${k} = ?`).join(', ')} WHERE id = ?`, [...Object.values(row), c.params.id]);
      await log(c, `updated ${tool.label}`, row[tool.name]); ok(c.res);
    });
    del(`/api/admin/radio/${kind}/:id`, async (c) => { await run(`DELETE FROM ${tool.table} WHERE id = ?`, [c.params.id]); await log(c, `deleted ${tool.label}`, c.params.id); ok(c.res); });
  }
}
