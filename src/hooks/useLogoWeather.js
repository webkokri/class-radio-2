import { useEffect, useState } from 'react';
import { WEATHER_CITIES, fetchWeather } from '../data/live.js';

/* What the logo should be wearing, from the live St. Catharines weather.
   Add ?weather=snow, ?weather=rain or ?weather=hot to the address to preview a look. */
export const HOT_C = 27; // "feels like" at or above this: sunglasses and an iced drink
export const COLD_C = 0; // temperature at or below this: snow on the logo

export function moodFor({ sky, tempC, feelsC }) {
  if (sky === 'snow') return 'snow';
  if (sky === 'rain' || sky === 'storm') return 'rain';
  if (tempC <= COLD_C) return 'snow';
  if (feelsC >= HOT_C) return 'hot';
  return '';
}

const preview = () => {
  const v = new URLSearchParams(window.location.search).get('weather');
  return ['snow', 'rain', 'hot'].includes(v) ? v : null;
};

export function useLogoWeather() {
  const [state, setState] = useState(() => ({ mood: preview() || '', text: '' }));
  useEffect(() => {
    if (preview()) return undefined;
    const ctrl = new AbortController();
    const load = () =>
      fetchWeather(WEATHER_CITIES[0], ctrl.signal)
        .then((w) => setState({ mood: moodFor(w), text: `${WEATHER_CITIES[0].name}: ${w.tempC}°C, ${w.label}` }))
        .catch(() => {}); // no weather → the plain logo
    load();
    const t = setInterval(load, 15 * 60 * 1000);
    return () => {
      clearInterval(t);
      ctrl.abort();
    };
  }, []);
  return state;
}
