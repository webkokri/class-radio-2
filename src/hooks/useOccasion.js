import { useEffect, useState } from 'react';
import { occasionById, occasionOn, onDisabledChange } from '../data/occasions.js';

/* The Canadian occasion happening today, or null. ?occasion=ID previews one at any time; a ?weather=… preview
   shows the weather alone. */
const params = () => new URLSearchParams(window.location.search);

function current() {
  if (typeof window === 'undefined') return null;
  const forced = params().get('occasion');
  if (forced) return occasionById(forced);
  if (params().has('weather')) return null;
  return occasionOn();
}

export function useOccasion() {
  const [occasion, setOccasion] = useState(current);
  // switching one on or off in Studio takes effect straight away
  useEffect(() => onDisabledChange(() => setOccasion(current())), []);
  useEffect(() => {
    // a page left open overnight changes over at midnight
    const t = setInterval(() => setOccasion((prev) => {
      const next = current();
      return next?.id === prev?.id ? prev : next;
    }), 60 * 1000);
    return () => clearInterval(t);
  }, []);
  return occasion;
}
