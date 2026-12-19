import { useEffect, useRef, useState } from 'react';
import { previewParam } from '../lib/preview.js';

/* The logo is plain most of the time. After a random wait of one to two minutes it acts out the current weather or
   occasion: it fades in, stays fully visible for ten to twenty seconds (chosen at random each time), then fades out. The next time is remembered, so reloading the
   page does not replay it or restart the wait. */
export const HOLD_RANGE_MS = [10000, 20000]; // fully visible, a different length each time
export const FADE_MS = 1000; // fading in and out
export const MIN_WAIT_MS = 60 * 1000;
export const MAX_WAIT_MS = 120 * 1000;
const KEY = 'c1220-logo-next';

const randomHold = () => HOLD_RANGE_MS[0] + Math.random() * (HOLD_RANGE_MS[1] - HOLD_RANGE_MS[0]);
const randomWait = () => MIN_WAIT_MS + Math.random() * (MAX_WAIT_MS - MIN_WAIT_MS);
const remembered = () => {
  try { return Number(localStorage.getItem(KEY)) || 0; } catch { return 0; }
};
const remember = (at) => {
  try { localStorage.setItem(KEY, String(at)); } catch { /* ignore */ }
};

/* returns { mounted, visible, mood }: keep it mounted until it has faded out */
export function useLogoShow(currentMood) {
  const [show, setShow] = useState({ mounted: false, visible: false, mood: '' });
  const moodRef = useRef(currentMood);
  moodRef.current = currentMood;
  const ready = !!currentMood;

  useEffect(() => {
    if (!ready) return undefined;
    // development only: a ?weather=… or ?occasion=… preview shows the look now and keeps it on screen
    if (previewParam('weather') || previewParam('occasion')) {
      setShow({ mounted: true, visible: false, mood: moodRef.current });
      const t = setTimeout(() => setShow({ mounted: true, visible: true, mood: moodRef.current }), 60);
      return () => clearTimeout(t);
    }
    const timers = new Set();
    const later = (fn, ms) => {
      const t = setTimeout(() => { timers.delete(t); fn(); }, ms);
      timers.add(t);
    };

    const schedule = () => {
      const saved = remembered();
      const wait = saved > Date.now() ? Math.min(saved - Date.now(), MAX_WAIT_MS) : randomWait();
      if (!(saved > Date.now())) remember(Date.now() + wait);
      later(play, wait);
    };
    const play = () => {
      if (document.hidden) return later(play, 5000); // wait until someone is looking
      const mood = moodRef.current;
      const HOLD_MS = randomHold();
      setShow({ mounted: true, visible: false, mood }); // mount invisible…
      later(() => setShow({ mounted: true, visible: true, mood }), 60); // …then fade in
      later(() => setShow({ mounted: true, visible: false, mood }), 60 + FADE_MS + HOLD_MS); // fade out
      later(() => {
        setShow({ mounted: false, visible: false, mood: '' });
        remember(Date.now() + randomWait());
        schedule();
      }, 60 + FADE_MS + HOLD_MS + FADE_MS);
      return undefined;
    };
    schedule();
    return () => timers.forEach(clearTimeout);
  }, [ready]);

  return show;
}
