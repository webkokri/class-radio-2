import { useEffect, useState } from 'react';
import { occasionById, occasionOn, onDisabledChange } from '../data/occasions.js';
import { previewParam } from '../lib/preview.js';

/* The Canadian occasion happening today, or null. While developing, ?occasion=ID previews one at any time and a
   ?weather=… preview shows the weather alone. */

function current() {
  if (typeof window === 'undefined') return null;
  const forced = previewParam('occasion');
  if (forced) return occasionById(forced);
  if (previewParam('weather')) return null;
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
