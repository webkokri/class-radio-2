import { useSyncExternalStore } from 'react';

/* Live radio data from the Studio backend (streams, on air, now playing, announcements, ads).
   Shared by every component; refreshed every 20 seconds while something is showing it.
   Stays null on hosting without a backend, and the site falls back to its built-in content. */
const BASE = (import.meta.env.VITE_API_URL || '/api').replace(/\/$/, '');
let data = null;
let timer = null;
let misses = 0;
const subs = new Set();

export async function refreshRadio() {
  try {
    const r = await fetch(`${BASE}/radio`, { cache: 'no-store' });
    if (!r.ok || !(r.headers.get('content-type') || '').includes('json')) throw new Error('unavailable');
    data = await r.json();
    misses = 0;
    subs.forEach((f) => f());
  } catch {
    misses += 1;
  }
  return data;
}

const tick = async () => {
  if (!document.hidden) await refreshRadio();
  if (subs.size && misses < 3) timer = setTimeout(tick, 20000);
  else timer = null;
};

/* Song changes arrive the moment they happen over one open connection (Server-Sent Events); the 20-second refresh above
   stays as a safety net. When the tab comes back into view everything is refreshed at once. */
let live = null;
const openLive = () => {
  if (live || typeof EventSource === 'undefined') return;
  live = new EventSource(`${BASE}/radio/live`);
  live.addEventListener('track', (e) => {
    try {
      const { track, recent } = JSON.parse(e.data);
      data = { ...(data || {}), track, recent };
      subs.forEach((f) => f());
    } catch { /* ignore a bad message */ }
  });
};
const closeLive = () => { live?.close(); live = null; };
const onVisible = () => { if (document.hidden) { closeLive(); return; } refreshRadio(); if (subs.size) openLive(); };
if (typeof document !== 'undefined') document.addEventListener('visibilitychange', onVisible);

const subscribe = (f) => {
  subs.add(f);
  if (!timer) timer = setTimeout(tick, 0);
  openLive();
  return () => {
    subs.delete(f);
    if (!subs.size) {
      clearTimeout(timer);
      timer = null;
      closeLive();
    }
  };
};

export const useRadio = () => useSyncExternalStore(subscribe, () => data, () => null);
export const getRadioData = () => data;

export const clock12 = (hhmm) => {
  const [h, m] = String(hhmm || '').split(':').map(Number);
  if (Number.isNaN(h)) return '';
  return `${h % 12 === 0 ? 12 : h % 12}${m ? `:${String(m).padStart(2, '0')}` : ''} ${h < 12 ? 'AM' : 'PM'}`;
};
