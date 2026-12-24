// Radio station logic: stream sources, playlist resolving, on-air schedule, now-playing metadata.
import { lookup } from 'node:dns/promises';
import { isIP } from 'node:net';
import { all, one, run, uuid, now, getSetting, setSetting } from './db.js';
import { findArt as findCover, splitSong } from './song.js';

export const DEFAULTS = {
  timezone: 'America/Toronto',
  streams: [{ label: 'Main stream', url: '', type: 'auto', enabled: true }],
  metadata: { source: 'manual', statusUrl: '' },   // manual | server (Icecast/Shoutcast status) | push (studio software)
  requestsOpen: true,
};
export const STREAM_TYPES = ['auto', 'mp3', 'aac', 'hls', 'm3u', 'pls', 'ogg'];
export const getRadio = async () => ({ ...DEFAULTS, ...(await getSetting('radio', {})) });

const webUrl = (v) => { try { const u = new URL(String(v).trim()); return u.protocol === 'http:' || u.protocol === 'https:' ? u.href : ''; } catch { return ''; } };

export function cleanRadio(b) {
  const streams = (Array.isArray(b.streams) ? b.streams : []).slice(0, 8)
    .map((s) => ({ label: String(s.label || 'Stream').slice(0, 80), url: webUrl(s.url), type: STREAM_TYPES.includes(s.type) ? s.type : 'auto', enabled: s.enabled !== false }))
    .filter((s) => s.url);
  const source = ['manual', 'server', 'push', 'stream'].includes(b.metadata?.source) ? b.metadata.source : 'manual';
  let timezone = String(b.timezone || DEFAULTS.timezone);
  try { new Intl.DateTimeFormat('en-CA', { timeZone: timezone }); } catch { timezone = DEFAULTS.timezone; }
  return { timezone, streams, metadata: { source, statusUrl: webUrl(b.metadata?.statusUrl) }, requestsOpen: b.requestsOpen !== false };
}

export function typeOf(url, declared = 'auto') {
  if (declared !== 'auto') return declared;
  const p = (() => { try { return new URL(url).pathname.toLowerCase(); } catch { return ''; } })();
  const ext = p.match(/\.(m3u8|m3u|pls|mp3|aac|ogg|oga|opus)$/)?.[1];
  if (ext === 'm3u8') return 'hls';
  if (ext === 'oga' || ext === 'opus') return 'ogg';
  return ext || 'mp3';   // Icecast / Shoutcast mounts usually have no extension
}

/* ---------- fetching remote stream files (staff-entered addresses only) ---------- */
const privateIp = (ip) => /^(127\.|10\.|192\.168\.|169\.254\.|0\.|172\.(1[6-9]|2\d|3[01])\.)/.test(ip) || ip === '::1' || /^(fc|fd|fe80)/i.test(ip) || ip.startsWith('::ffff:');
async function assertPublic(url) {
  if (process.env.ALLOW_PRIVATE_STREAMS === '1') return;
  const host = new URL(url).hostname.replace(/^\[|\]$/g, '');
  const addresses = isIP(host) ? [{ address: host }] : await lookup(host, { all: true });
  if (addresses.some((a) => privateIp(a.address))) throw new Error('That address is on a private network.');
}
async function fetchSmall(url, { max = 64 * 1024, timeout = 6000, redirects = 3 } = {}) {
  await assertPublic(url);
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), timeout);
  try {
    const r = await fetch(url, { signal: ctrl.signal, redirect: 'manual', headers: { 'User-Agent': 'Classic1220-Studio' } });
    if (r.status >= 300 && r.status < 400 && r.headers.get('location') && redirects > 0) return fetchSmall(new URL(r.headers.get('location'), url).href, { max, timeout, redirects: redirects - 1 });
    const contentType = (r.headers.get('content-type') || '').toLowerCase();
    // an audio stream never ends: report what it is and stop reading
    if (/^(audio\/(mpeg|aac|aacp|ogg|opus|mp4)|application\/ogg)/.test(contentType)) { ctrl.abort(); return { ok: r.ok, status: r.status, contentType, text: '' }; }
    const chunks = []; let size = 0;
    if (r.body) for await (const c of r.body) { chunks.push(c); size += c.length; if (size >= max) break; }
    return { ok: r.ok, status: r.status, contentType, text: Buffer.concat(chunks).toString('utf8', 0, max) };
  } finally { clearTimeout(t); ctrl.abort(); }
}

/** .m3u / .pls → the stream addresses inside. An .m3u that is really HLS is played as HLS. */
export function parsePlaylist(text, base) {
  if (/#EXT-X-/.test(text)) return { hls: true, urls: [base] };
  const lines = text.split(/\r?\n/).map((l) => l.trim());
  const raw = /^\[playlist\]/i.test(lines[0] || '') ? lines.map((l) => l.match(/^File\d+\s*=\s*(.+)$/i)?.[1]).filter(Boolean) : lines.filter((l) => l && !l.startsWith('#'));
  const urls = raw.map((l) => { try { return webUrl(new URL(l, base).href); } catch { return ''; } }).filter(Boolean);
  return { hls: false, urls };
}

const cache = new Map();
async function cached(key, ms, fn) {
  const hit = cache.get(key);
  if (hit && Date.now() - hit.t < ms) return hit.v;
  const v = fn();
  cache.set(key, { t: Date.now(), v });
  if (cache.size > 100) cache.delete(cache.keys().next().value);
  return v;
}

/** The playable sources, in failover order. */
export async function playableStreams(settings) {
  const out = [];
  for (const s of settings.streams.filter((x) => x.enabled && x.url)) {
    const type = typeOf(s.url, s.type);
    if (type !== 'm3u' && type !== 'pls') { out.push({ label: s.label, url: s.url, type }); continue; }
    const list = await cached(`pl:${s.url}`, 5 * 60e3, async () => {
      try { return parsePlaylist((await fetchSmall(s.url)).text, s.url); } catch { return { hls: false, urls: [] }; }
    });
    if (list.hls) out.push({ label: s.label, url: s.url, type: 'hls' });
    else if (list.urls.length) list.urls.slice(0, 4).forEach((url) => { const t = typeOf(url); out.push({ label: s.label, url, type: t === 'm3u' || t === 'pls' ? 'mp3' : t }); });
    else out.push({ label: s.label, url: s.url, type });
  }
  return out;
}

/** Used by the "Test" button in Studio. */
export async function testStream(url, declared) {
  const href = webUrl(url);
  if (!href) return { ok: false, message: 'Enter a full address starting with http:// or https://' };
  try {
    const type = typeOf(href, declared);
    const r = await fetchSmall(href);
    if (!r.ok) return { ok: false, type, message: `The server answered ${r.status}.` };
    const warn = href.startsWith('http://') ? ' Warning: an http:// stream is blocked by browsers on an https:// website.' : '';
    if (type === 'm3u' || type === 'pls' || type === 'hls') {
      const list = parsePlaylist(r.text, href);
      if (list.hls) return { ok: true, type: 'hls', message: `HLS playlist found.${warn}` };
      if (!list.urls.length) return { ok: false, type, message: 'No stream addresses found inside that playlist.' };
      return { ok: true, type, message: `Playlist with ${list.urls.length} stream address(es).${warn}`, entries: list.urls };
    }
    if (r.contentType.startsWith('text/html')) return { ok: false, type, message: 'That is a web page, not an audio stream.' };
    return { ok: true, type, message: `Reachable (${r.contentType || 'unknown type'}).${warn}` };
  } catch (e) {
    return { ok: false, message: e.name === 'AbortError' ? 'Timed out.' : e.cause?.code || e.message };
  }
}

/* ---------- now playing ---------- */
export async function addTrack(title, artist, source) {
  title = String(title || '').trim().slice(0, 300); artist = String(artist || '').trim().slice(0, 300);
  if (!title) return false;
  const last = await one('SELECT title, artist FROM c1220_tracks ORDER BY created_at DESC LIMIT 1');
  if (last && last.title === title && (last.artist || '') === artist) return false;
  await run('INSERT INTO c1220_tracks (id, title, artist, source, created_at) VALUES (?, ?, ?, ?, ?)', [uuid(), title, artist, source, now()]);
  return true;
}
export function readStatus(text) {
  const t = String(text || '').trim();
  if (!t || t.startsWith('<')) return null;
  try {
    const j = JSON.parse(t);
    const src = [].concat(j.icestats?.source || [])[0];
    if (src) return src.title ? (src.artist ? { artist: src.artist, title: src.title } : splitSong(src.title)) : null;   // Icecast status-json.xsl
    if (j.songtitle) return splitSong(j.songtitle);                                                              // Shoutcast v2 stats?json=1
    return j.title ? { title: j.title, artist: j.artist || '' } : null;
  } catch { return t.length < 300 && !t.includes('\n') ? splitSong(t) : null; }                                   // Shoutcast /currentsong
}
// Stations often append their own name to the title ("Artist - Song - On Classic 1220"); drop it so covers can be found.
const tidySong = (song) => song && { artist: song.artist, title: String(song.title).replace(/\s+[-–]\s+On\s+Classic\s*1220.*$/i, '').trim() };

/** Reads the song title the live stream itself broadcasts (ICY metadata, used by Shoutcast and Icecast). */
export async function readStreamTitle(url, timeout = 8000) {
  await assertPublic(url);
  const ctrl = new AbortController(); const t = setTimeout(() => ctrl.abort(), timeout);
  try {
    const r = await fetch(url, { signal: ctrl.signal, headers: { 'Icy-MetaData': '1', 'User-Agent': 'Classic1220-Studio' } });
    const every = Number(r.headers.get('icy-metaint'));
    if (!r.ok || !every || !r.body) return null;
    let buf = Buffer.alloc(0);
    for await (const chunk of r.body) {
      buf = Buffer.concat([buf, chunk]);
      if (buf.length > every) {
        const len = buf[every] * 16;
        if (buf.length >= every + 1 + len) {
          const m = /StreamTitle='((?:[^']|'(?!;))*)'/.exec(buf.toString('utf8', every + 1, every + 1 + len));
          return m?.[1]?.trim() ? tidySong(splitSong(m[1].trim())) : null;
        }
      }
      if (buf.length > every + 5000) return null;
    }
    return null;
  } catch { return null; } finally { clearTimeout(t); ctrl.abort(); }
}

export const pollMetadata = (settings, ttl = 15e3) => {
  const { source, statusUrl } = settings.metadata;
  if (source === 'stream') {
    const s = settings.streams.find((x) => x.enabled && x.url && !['hls', 'm3u', 'pls'].includes(typeOf(x.url, x.type)));
    if (!s) return Promise.resolve();
    return cached(`icy:${s.url}`, ttl, async () => { const song = await readStreamTitle(s.url); if (song?.title) await addTrack(song.title, song.artist, 'stream'); });
  }
  if (source !== 'server' || !statusUrl) return Promise.resolve();
  return cached(`meta:${statusUrl}`, ttl, async () => {
    try { const song = tidySong(readStatus((await fetchSmall(statusUrl, { timeout: 4000 })).text)); if (song) await addTrack(song.title, song.artist, 'server'); } catch { /* try again later */ }
  });
};

/** Album cover for a song, from the public iTunes Search API (no key). Cached; '' when nothing matches. */
export const findArt = (title, artist) => findCover(title, artist, async (url) => {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 4000);
  try {
    const r = await fetch(url, { signal: ctrl.signal, headers: { 'User-Agent': 'Classic1220-Studio' } });
    return r.ok ? r.json() : {};
  } finally { clearTimeout(t); }
});

/** The song on air (if one was logged in the last 20 minutes) and the recent list. */
export async function nowPlaying(withArt = true) {
  const recent = await all('SELECT title, artist, created_at FROM c1220_tracks ORDER BY created_at DESC LIMIT 10');
  let track = recent[0] && Date.now() - new Date(recent[0].created_at) < 20 * 60e3 ? recent[0] : null;
  if (track && withArt) track = { ...track, art: await findArt(track.title, track.artist) };
  return { track, recent };
}

/* ---------- live updates: pages and apps hold one open connection (Server-Sent Events) and are told the moment the song changes ---------- */
const live = { clients: new Set(), timer: null, sig: null, busy: false };
const send = (data, only) => { const msg = `event: track\ndata: ${JSON.stringify(data)}\n\n`; (only ? [only] : live.clients).forEach((res) => { try { res.write(msg); } catch { live.clients.delete(res); } }); };
async function liveTick() {
  if (live.busy || !live.clients.size) return;
  live.busy = true;
  try {
    await pollMetadata(await getRadio(), 4e3);
    const np = await nowPlaying(false);
    const sig = np.track ? `${np.track.title}|${np.track.artist}` : '';
    if (sig === live.sig) return;
    live.sig = sig;
    send(np);                                  // the new title goes out at once…
    if (np.track) {
      const art = await findArt(np.track.title, np.track.artist);   // …and the cover follows when it has been found
      if (art && live.sig === sig) send({ track: { ...np.track, art }, recent: np.recent });
    }
  } catch { /* next tick */ } finally { live.busy = false; }
}
export async function addLiveClient(req, res) {
  if (live.clients.size >= 1000) { res.writeHead(503); res.end(); return; }
  res.writeHead(200, { 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-cache, no-transform', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' });
  res.write('retry: 3000\n\n');
  live.clients.add(res);
  const beat = setInterval(() => { try { res.write(': keep-alive\n\n'); } catch { /* closed */ } }, 25e3);
  req.on('close', () => { clearInterval(beat); live.clients.delete(res); if (!live.clients.size) { clearInterval(live.timer); live.timer = null; live.sig = null; } });
  if (!live.timer) { live.timer = setInterval(liveTick, 5e3); live.timer.unref?.(); }
  try { await pollMetadata(await getRadio(), 4e3); const np = await nowPlaying(true); live.sig ??= np.track ? `${np.track.title}|${np.track.artist}` : ''; send(np, res); } catch { /* the first tick will follow */ }
}

/* ---------- schedule ---------- */
const DAY = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
export function localClock(timezone, date = new Date()) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: timezone, weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(date).map((x) => [x.type, x.value]));
  return { day: DAY[p.weekday], minutes: Number(p.hour) * 60 + Number(p.minute), date: `${p.year}-${p.month}-${p.day}` };
}
const mins = (hhmm) => { const [h, m] = String(hhmm).split(':').map(Number); return h * 60 + (m || 0); };
const dayList = (s) => String(s.days).split(',').filter((x) => x !== '').map(Number);

/** What is on now and what is next. Slots may run past midnight; an end of 00:00 means midnight. */
export function onAir(slots, clock) {
  const week = 7 * 1440;
  const at = clock.day * 1440 + clock.minutes;
  let current = null; let next = null; let best = Infinity;
  for (const s of slots.filter((x) => Number(x.active))) {
    const start = mins(s.start_time); let end = mins(s.end_time);
    if (end <= start) end += 1440;
    for (const d of dayList(s)) {
      const from = d * 1440 + start;
      const since = (at - from + week) % week;
      if (since < end - start) current = s;
      const wait = (from - at + week) % week;
      if (wait > 0 && wait < best) { best = wait; next = { ...s, nextDay: d }; }
    }
  }
  return { current, next };
}
export const slots = () => all('SELECT * FROM c1220_schedule ORDER BY start_time, show_name');

/* Starter schedule taken from the show times on the website. Runs once. */
export async function seedRadio() {
  if (await getSetting('radio_seeded')) return;
  const W = '1,2,3,4,5'; const E = '6,0';
  const rows = [
    ['Morning Wake Up Call', 'Tony Stuart', 'morning-wake-up-call', W, '06:00', '09:00', 1],
    ['Ella Mack Smart Living Show', 'Ella Mack', 'ella-mack', W, '15:00', '18:00', 0],
    ["The 'X' Zone Radio/TV Show", 'Rob McConnell', 'x-zone-radio', W, '22:00', '00:00', 1],
    ['8 Days This Week', 'Tony Stuart & Aaron Badgley', '8-days-this-week', E, '11:00', '12:00', 1],
    ['From Memphis to Merseyside', 'Classic 1220', 'from-memphis-to-merseyside', E, '13:00', '15:00', 1],
    ['Musicology', 'Larry Love', 'musicology', E, '18:00', '19:00', 1],
    ['Rock N Roll Bandstand', 'Robert E Sox', 'rock-n-roll-bandstand', E, '19:00', '21:00', 1],
    ['Old School Dance', 'Walter Scott James & Allnight Esquire', 'old-school-dance', E, '21:00', '23:00', 1],
  ];
  if (!(await one('SELECT id FROM c1220_schedule LIMIT 1')))
    for (const r of rows) await run('INSERT INTO c1220_schedule (id, show_name, host, show_slug, days, start_time, end_time, active, created_at) VALUES (?,?,?,?,?,?,?,?,?)', [uuid(), ...r, now()]);
  await setSetting('radio_seeded', true);
}
