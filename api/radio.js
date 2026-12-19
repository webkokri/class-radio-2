// Vercel serverless function: GET /api/radio
// Gives the live site the song on air and its cover art without any other hosting. When the full Studio backend is
// running instead, it answers /api/radio itself and this file is not used.
// Optional settings (Vercel → Project → Settings → Environment Variables):
//   STREAM_URL       the audio stream           NOWPLAYING_URL   the stream server's song information page
import { findArt, splitSong } from './_lib/song.js';

const STREAM_URL = process.env.STREAM_URL || 'https://s19.myradiostream.com:19156/listen.mp3';
const NOWPLAYING_URL = process.env.NOWPLAYING_URL || 'https://s19.myradiostream.com:19156/stats?sid=1&json=1';

const getJson = async (url) => {
  const r = await fetch(url, { signal: AbortSignal.timeout(4500), headers: { 'User-Agent': 'Classic1220-Site' } });
  return r.ok ? r.json() : {};
};

/* the song information page: Shoutcast v2 (stats?json=1) or Icecast (status-json.xsl) */
async function currentSong() {
  const r = await fetch(NOWPLAYING_URL, { signal: AbortSignal.timeout(4500), headers: { 'User-Agent': 'Classic1220-Site' } });
  const text = (await r.text()).trim();
  let json;
  try { json = JSON.parse(text); } catch { return text && text.length < 300 && !text.startsWith('<') ? splitSong(text) : null; }
  const icecast = [].concat(json.icestats?.source || [])[0];
  const raw = json.songtitle || icecast?.title;
  if (!raw) return null;
  return icecast?.artist ? { artist: icecast.artist, title: icecast.title } : splitSong(raw);
}

export default async function handler(req, res) {
  let track = null;
  try {
    const song = await currentSong();
    if (song?.title) track = { ...song, art: await findArt(song.title, song.artist, getJson).catch(() => ''), created_at: new Date().toISOString() };
  } catch { /* the stream's own page is down: the site just shows no song */ }
  res.setHeader('Cache-Control', 'public, s-maxage=15, stale-while-revalidate=30');
  res.status(200).json({
    streams: [{ label: 'Classic 1220', url: STREAM_URL, type: 'mp3' }],
    onAir: null, upNext: null, track, recent: [], schedule: [], announcements: [], ads: {},
    requestsOpen: true, booking: false, timezone: 'America/Toronto',
  });
}
