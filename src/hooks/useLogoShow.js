import { useEffect, useState } from 'react';

/* The logo is plain most of the time. Every two minutes it acts out the current weather for a few seconds.
   The last time is remembered, so reloading the page does not replay it. */
export const SHOW_MS = 3000; // how long each appearance lasts
export const EVERY_MS = 2 * 60 * 1000; // from one appearance to the next
const FIRST_MS = 2000; // short pause after the page opens
const KEY = 'c1220-logo-show';

const lastShown = () => {
  try { return Number(localStorage.getItem(KEY)) || 0; } catch { return 0; }
};
const remember = (t) => {
  try { localStorage.setItem(KEY, String(t)); } catch { /* ignore */ }
};

export function useLogoShow(ready) {
  const [on, setOn] = useState(false);
  useEffect(() => {
    if (!ready) return undefined; // wait until the weather is known
    // ?weather=… is the preview link: keep the look on screen
    if (new URLSearchParams(window.location.search).has('weather')) {
      setOn(true);
      return undefined;
    }
    let timer;
    const schedule = (wait) => {
      timer = setTimeout(() => {
        if (document.hidden) return schedule(5000); // wait until someone is looking
        remember(Date.now());
        setOn(true);
        timer = setTimeout(() => {
          setOn(false);
          schedule(EVERY_MS - SHOW_MS);
        }, SHOW_MS);
        return undefined;
      }, wait);
    };
    schedule(Math.max(FIRST_MS, lastShown() + EVERY_MS - Date.now()));
    return () => clearTimeout(timer);
  }, [ready]);
  return on;
}
