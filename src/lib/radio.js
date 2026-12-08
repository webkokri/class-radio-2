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

const subscribe = (f) => {
  subs.add(f);
  if (!timer) timer = setTimeout(tick, 0);
  return () => {
    subs.delete(f);
    if (!subs.size) {
      clearTimeout(timer);
      timer = null;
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
