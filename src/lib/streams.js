/* Working out how to play a stream address: MP3, AAC, OGG, HLS (.m3u8), and .m3u / .pls playlists. */
export function typeOf(url, declared = 'auto') {
  if (declared && declared !== 'auto') return declared;
  let path = '';
  try {
    path = new URL(url, window.location.href).pathname.toLowerCase();
  } catch {
    return 'mp3';
  }
  const ext = path.match(/\.(m3u8|m3u|pls|mp3|aac|ogg|oga|opus|m4a|wav)$/)?.[1];
  if (ext === 'm3u8') return 'hls';
  return ext || 'mp3'; // Icecast / Shoutcast mounts usually have no extension
}

/* .m3u / .pls → the addresses inside. (The backend normally does this; this covers hosting without one.) */
export async function expandPlaylist(source) {
  if (source.type !== 'm3u' && source.type !== 'pls') return [source];
  try {
    const text = await (await fetch(source.url, { signal: AbortSignal.timeout(6000) })).text();
    if (text.includes('#EXT-X-')) return [{ ...source, type: 'hls' }];
    const lines = text.split(/\r?\n/).map((l) => l.trim());
    const raw = /^\[playlist\]/i.test(lines[0] || '')
      ? lines.map((l) => l.match(/^File\d+\s*=\s*(.+)$/i)?.[1]).filter(Boolean)
      : lines.filter((l) => l && !l.startsWith('#'));
    const urls = raw.map((l) => new URL(l, source.url).href).filter((u) => /^https?:/.test(u));
    return urls.length ? urls.map((url) => ({ ...source, url, type: typeOf(url) })) : [source];
  } catch {
    return [source];
  }
}
