// Song information from a stream's "now playing" text, and album artwork from the public iTunes Search API (no key).
// This exact file lives in two places, backend/lib/song.js and api/_lib/song.js. Change both together.

/* "Artist - Title - On Classic 1220"  →  { artist, title }. The station tagline some automation adds is dropped. */
export function splitSong(raw, station = 'classic 1220') {
  const tagline = new RegExp(`\\s*[-–—|]\\s*on\\s+${station.replace(/\s+/g, '\\s*')}\\s*$`, 'i');
  const text = String(raw || '').replace(/\s+/g, ' ').trim().replace(tagline, '');
  const i = text.indexOf(' - ');
  return i > 0 ? { artist: text.slice(0, i).trim(), title: text.slice(i + 3).trim() } : { artist: '', title: text };
}

const norm = (x) => String(x || '').toLowerCase().replace(/\(.*?\)|\[.*?\]/g, ' ').replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, ' ').trim();
function distance(a, b) {
  const row = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i += 1) {
    let prev = row[0];
    row[0] = i;
    for (let j = 1; j <= b.length; j += 1) {
      const keep = row[j];
      row[j] = Math.min(row[j] + 1, row[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = keep;
    }
  }
  return row[b.length];
}
/** 1 = same, 0 = nothing alike. A misspelling such as "Innocense" still scores high. */
export const similar = (a, b) => {
  const x = norm(a);
  const y = norm(b);
  if (!x || !y) return 0;
  return 1 - distance(x, y) / Math.max(x.length, y.length);
};

/** The search result that is this song by this artist, tolerating small spelling differences. */
export function bestMatch(results, title, artist) {
  let best = null;
  let bestScore = 0;
  for (const r of results) {
    if (!r.artworkUrl100) continue;
    const byArtist = artist ? Math.max(similar(r.artistName, artist), norm(r.artistName).includes(norm(artist)) ? 0.9 : 0) : 0.6;
    // a stream often shortens a title ("Suite" for "Suite: Judy Blue Eyes")
    const a = norm(r.trackName);
    const b = norm(title);
    const shortened = Math.min(a.length, b.length) >= 4 && (a.startsWith(`${b} `) || b.startsWith(`${a} `)) ? 0.9 : 0;
    const byTitle = Math.max(similar(r.trackName, title), shortened);
    const score = byTitle * 0.7 + byArtist * 0.3;
    if (byTitle >= 0.78 && byArtist >= 0.5 && score > bestScore) { best = r; bestScore = score; }
  }
  return best;
}

const cache = new Map();
/** Album cover for a song. Cached; '' when nothing matches. `get` fetches a URL and returns parsed JSON. */
export async function findArt(title, artist, get) {
  const key = `${norm(artist)}|${norm(title)}`;
  if (!key.replace('|', '')) return '';
  const hit = cache.get(key);
  if (hit && Date.now() - hit.t < (hit.v ? 6 * 3600e3 : 10 * 60e3)) return hit.v;
  const search = async (term, limit, entity = 'song') => {
    try { return (await get(`https://itunes.apple.com/search?media=music&entity=${entity}&limit=${limit}&term=${encodeURIComponent(term)}`)).results || []; } catch { return []; }
  };
  // the exact words first; then the artist's whole catalogue, which still finds a misspelled title
  let match = bestMatch(await search(`${artist || ''} ${title || ''}`.trim(), 8), title, artist);
  if (!match && artist) {
    // several artists can share a name, so check each one's songs
    const people = (await search(artist, 8, 'musicArtist')).filter((r) => r.artistId && similar(r.artistName, artist) >= 0.85).slice(0, 5);
    const catalogues = await Promise.all(people.map(async (p) => {
      try { return (await get(`https://itunes.apple.com/lookup?id=${p.artistId}&entity=song&limit=200`)).results || []; } catch { return []; }
    }));
    match = bestMatch(catalogues.flat(), title, artist);
  }
  const art = match ? match.artworkUrl100.replace(/\/\d+x\d+bb\./, '/400x400bb.') : '';
  cache.set(key, { t: Date.now(), v: art });
  if (cache.size > 200) cache.delete(cache.keys().next().value);
  return art;
}
