import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { STATION } from '../data/station.js';
import { getRadioData, refreshRadio, useRadio } from '../lib/radio.js';
import { expandPlaylist, typeOf } from '../lib/streams.js';
import { postApi } from '../lib/api.js';

/* One audio player for the whole site: the live stream (with failover) and podcast episodes. */
const PlayerContext = createContext(null);
let hlsModule = null;
const loadHls = async () => (hlsModule ||= (await import('hls.js')).default);

const liveSources = () => {
  const list = getRadioData()?.streams || [];
  if (list.length) return list;
  return STATION.streamUrl ? [{ label: 'Live', url: STATION.streamUrl, type: typeOf(STATION.streamUrl) }] : [];
};

const stored = (key, fallback) => {
  try {
    const v = localStorage.getItem(key);
    return v === null ? fallback : Number(v);
  } catch {
    return fallback;
  }
};

const sessionId = () =>
  crypto.randomUUID ? crypto.randomUUID() : '10000000-1000-4000-8000-100000000000'.replace(/[018]/g, (c) => (c ^ (crypto.getRandomValues(new Uint8Array(1))[0] & (15 >> (c / 4)))).toString(16));

// one listener per browser tab, however often they press play
const listenerId = () => {
  try {
    const id = sessionStorage.getItem('c1220-listener') || sessionId();
    sessionStorage.setItem('c1220-listener', id);
    return id;
  } catch {
    return sessionId();
  }
};

export function PlayerProvider({ children }) {
  const radio = useRadio();
  const audioRef = useRef(null);
  const hlsRef = useRef(null);
  const attemptRef = useRef(0);
  const currentRef = useRef(null);
  const [current, setCurrent] = useState(null); // null | { kind: 'live' } | { kind: 'episode', ...episode }
  const [status, setStatus] = useState('idle'); // idle | loading | playing | paused
  const [error, setError] = useState('');
  const [volume, setVolumeState] = useState(() => stored('c1220-volume', 0.9));
  const [time, setTime] = useState({ at: 0, length: 0 });
  currentRef.current = current;

  const detach = useCallback(() => {
    hlsRef.current?.destroy();
    hlsRef.current = null;
    const a = audioRef.current;
    if (!a) return;
    a.pause();
    a.removeAttribute('src');
    a.load();
  }, []);

  const getAudio = () => {
    if (audioRef.current) return audioRef.current;
    const a = new Audio();
    a.preload = 'none';
    a.volume = volume;
    a.addEventListener('playing', () => { setStatus('playing'); setError(''); });
    a.addEventListener('waiting', () => setStatus('loading'));
    a.addEventListener('pause', () => setStatus((s) => (s === 'idle' ? s : 'paused')));
    a.addEventListener('timeupdate', () => setTime({ at: a.currentTime, length: Number.isFinite(a.duration) ? a.duration : 0 }));
    a.addEventListener('ended', () => currentRef.current?.kind === 'episode' && setStatus('paused'));
    audioRef.current = a;
    return a;
  };

  /* Try one source; resolves true once audio is actually playing. */
  const trySource = useCallback(async (source, token) => {
    const a = getAudio();
    detach();
    let Hls = null;
    if (source.type === 'hls') Hls = await loadHls();
    if (token !== attemptRef.current) return false;
    return new Promise((resolve) => {
      let done = false;
      const finish = (ok) => {
        if (done) return;
        done = true;
        clearTimeout(timer);
        a.removeEventListener('playing', good);
        a.removeEventListener('error', bad);
        resolve(ok);
      };
      const good = () => finish(true);
      const bad = () => finish(false);
      const timer = setTimeout(bad, 12000);
      a.addEventListener('playing', good);
      a.addEventListener('error', bad);
      if (Hls?.isSupported()) {
        const hls = new Hls({ liveSyncDurationCount: 3 });
        hlsRef.current = hls;
        hls.on(Hls.Events.ERROR, (_, d) => d.fatal && bad());
        hls.loadSource(source.url);
        hls.attachMedia(a);
      } else {
        a.src = source.url; // MP3, AAC, OGG — and HLS natively on iPhone / Safari
      }
      a.play().catch((e) => e.name !== 'AbortError' && bad());
    });
  }, [detach]);

  const stop = useCallback(() => {
    attemptRef.current += 1;
    detach();
    setCurrent(null);
    setStatus('idle');
    setError('');
  }, [detach]);

  const playLive = useCallback(async () => {
    const token = (attemptRef.current += 1);
    setCurrent({ kind: 'live' });
    setStatus('loading');
    setError('');
    if (!getRadioData()) await refreshRadio();
    const sources = liveSources();
    if (!sources.length) {
      setStatus('paused');
      setError('The live stream has not been set up yet. Listen on TuneIn or at 1220 AM.');
      return;
    }
    for (const source of sources) {
      for (const candidate of await expandPlaylist(source)) {
        if (token !== attemptRef.current) return;
        if (await trySource(candidate, token)) return;
        if (token !== attemptRef.current) return;
      }
    }
    detach();
    setStatus('paused');
    setError('The live stream could not start. Please try again.');
  }, [detach, trySource]);

  // stopping live drops the buffer, so pressing play always resumes at the live point
  const toggle = useCallback(() => {
    if (currentRef.current?.kind === 'live' && (status === 'playing' || status === 'loading')) {
      attemptRef.current += 1;
      detach();
      setStatus('paused');
      return;
    }
    playLive();
  }, [status, detach, playLive]);

  const playEpisode = useCallback(async (episode) => {
    const a = getAudio();
    if (currentRef.current?.kind === 'episode' && currentRef.current.id === episode.id) {
      if (a.paused) a.play().catch(() => {});
      else a.pause();
      return;
    }
    attemptRef.current += 1;
    detach();
    setCurrent({ ...episode, kind: 'episode' });
    setStatus('loading');
    setError('');
    a.src = episode.audio_url;
    try {
      await a.play();
      postApi('/radio/episode-play', { id: episode.id }).catch(() => {});
    } catch (e) {
      if (e.name !== 'AbortError') {
        setStatus('paused');
        setError('That episode could not be played.');
      }
    }
  }, [detach]);

  const setVolume = useCallback((v) => {
    setVolumeState(v);
    if (audioRef.current) audioRef.current.volume = v;
    try { localStorage.setItem('c1220-volume', String(v)); } catch { /* ignore */ }
  }, []);
  const seek = useCallback((t) => { if (audioRef.current) audioRef.current.currentTime = t; }, []);

  const live = current?.kind === 'live';
  const playing = live && (status === 'playing' || status === 'loading');

  // fetch the HLS library ahead of the first tap when the stream needs it
  useEffect(() => {
    if ((radio?.streams || []).some((s) => s.type === 'hls')) loadHls().catch(() => {});
  }, [radio]);

  // anonymous listener statistics
  useEffect(() => {
    if (!(live && status === 'playing')) return undefined;
    const session = listenerId();
    const beat = () => postApi('/radio/heartbeat', { session }).catch(() => {});
    beat();
    const t = setInterval(beat, 30000);
    return () => clearInterval(t);
  }, [live, status === 'playing']); // eslint-disable-line react-hooks/exhaustive-deps

  // lock-screen / headphone controls
  useEffect(() => {
    if (!('mediaSession' in navigator) || !current) return;
    const track = radio?.track;
    navigator.mediaSession.metadata = new window.MediaMetadata({
      title: current.kind === 'episode' ? current.title : track?.title || radio?.onAir?.show || STATION.name,
      artist: current.kind === 'episode' ? current.show_name || STATION.name : track?.artist || `${STATION.name} ${STATION.callSign}`,
      artwork: [{ src: current.image || STATION.logo }],
    });
    navigator.mediaSession.setActionHandler('play', () => (current.kind === 'live' ? playLive() : audioRef.current?.play()));
    navigator.mediaSession.setActionHandler('pause', () => (current.kind === 'live' ? toggle() : audioRef.current?.pause()));
  }, [current, radio, playLive, toggle]);

  useEffect(() => () => detach(), [detach]);

  return (
    <PlayerContext.Provider value={{ playing, toggle, error, current, status, stop, playEpisode, volume, setVolume, time, seek }}>
      {children}
    </PlayerContext.Provider>
  );
}

export function usePlayer() {
  const ctx = useContext(PlayerContext);
  if (!ctx) throw new Error('usePlayer must be used inside <PlayerProvider>');
  return ctx;
}
