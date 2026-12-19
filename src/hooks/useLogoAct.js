import { useEffect, useState } from 'react';
import { previewParam } from '../lib/preview.js';

/* The logo's own moves follow the same rhythm as its weather and occasion effects: it is still for a random one to
   two minutes, then dances for a random ten to twenty seconds (one random move after another), then rests again.
   The weather and occasion effects are extra: they run on their own schedule and ride along on the logo while it
   dances (a Santa hat jumps with it). While developing, ?logo=ACT plays one move on repeat to preview it. */
export const ACTS = ['tada', 'spin', 'jelly', 'jump', 'notes', 'shine', 'swing'];
const LENGTH_MS = { tada: 1400, spin: 1400, jelly: 1300, jump: 1500, notes: 2600, shine: 1600, swing: 2000 };

const REST_MS = [60000, 120000];
const ACTIVE_MS = [10000, 20000];
const between = ([lo, hi]) => lo + Math.random() * (hi - lo);

export function useLogoAct() {
  const [act, setAct] = useState('');

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    const forced = previewParam('logo');
    const timers = new Set();
    const later = (fn, ms) => {
      const t = setTimeout(() => { timers.delete(t); fn(); }, ms);
      timers.add(t);
    };
    let last = '';
    let bag = []; // every move gets a turn, in a new random order each round
    const nextMove = () => {
      if (forced && ACTS.includes(forced)) return forced;
      if (!bag.length) {
        bag = [...ACTS].sort(() => Math.random() - 0.5);
        if (bag[bag.length - 1] === last) bag.unshift(bag.pop()); // never the same one twice in a row
      }
      return bag.pop();
    };

    const rest = (first) => later(begin, forced ? 800 : first ? 15000 + Math.random() * 25000 : between(REST_MS));
    // a dance: moves back to back until the time is up, then rest
    const begin = () => {
      if (document.hidden) return later(begin, 5000); // wait until someone is looking
      const until = Date.now() + (forced ? 9000 : between(ACTIVE_MS));
      const play = () => {
        if (Date.now() >= until || document.hidden) { setAct(''); return rest(false); }
        last = nextMove();
        setAct(last);
        later(() => { setAct(''); later(play, 350); }, LENGTH_MS[last]);
        return undefined;
      };
      return play();
    };
    rest(true);
    return () => timers.forEach(clearTimeout);
  }, []);

  return act;
}
