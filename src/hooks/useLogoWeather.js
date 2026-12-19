import { useSyncExternalStore } from 'react';
import { WEATHER_CITIES, fetchWeather } from '../data/live.js';
import { previewParam } from '../lib/preview.js';
import { useOccasion } from './useOccasion.js';

/* The live weather in St. Catharines (Niagara, Ontario), shared by the logo and the hero background.
   `mood` is what the logo does; `falling` is what is actually coming down ('rain', 'snow' or '').
   While developing (never on the live site) a look can be previewed with ?weather=NAME, e.g. ?weather=fog. */
export const MOODS = ['sunny', 'night', 'partly', 'cloudy', 'fog', 'windy', 'rain', 'storm', 'snow', 'hot'];
export const HOT_C = 27; // "feels like" at or above this: sunglasses and an iced drink
export const COLD_C = 0; // temperature at or below this: snow on the logo
export const WINDY_KMH = 30; // wind at or above this: gusts and flying leaves
export const CHECK_MS = 60 * 60 * 1000; // the weather is checked every hour

export function moodFor({ sky, tempC, feelsC, windKmh, isDay = true }) {
  if (sky === 'storm') return 'storm';
  if (sky === 'snow') return 'snow';
  if (sky === 'rain') return 'rain';
  if (tempC <= COLD_C) return 'snow';
  if (feelsC >= HOT_C) return 'hot';
  if (windKmh >= WINDY_KMH) return 'windy';
  if (sky === 'fog') return 'fog';
  if (sky === 'sun') return isDay ? 'sunny' : 'night';
  if (sky === 'partly') return isDay ? 'partly' : 'night';
  return 'cloudy';
}

export const previewMood = () => {
  const v = previewParam('weather'); // null on the live site, which always follows the real weather
  return MOODS.includes(v) ? v : null;
};

/* what is actually falling: a cold but dry day has none */
export const fallingFor = ({ sky }) => (sky === 'rain' || sky === 'storm' ? 'rain' : sky === 'snow' ? 'snow' : '');

// one shared reading for the whole page
let state = null;
const subs = new Set();
let stop = null;
const publish = (next) => {
  state = next;
  subs.forEach((f) => f());
};

function start() {
  const forced = previewMood();
  if (forced) {
    publish({ mood: forced, falling: forced === 'rain' || forced === 'storm' ? 'rain' : forced === 'snow' ? 'snow' : '', text: '' });
    return () => {};
  }
  const ctrl = new AbortController();
  let checkedAt = 0;
  const load = () => {
    checkedAt = Date.now();
    fetchWeather(WEATHER_CITIES[0], ctrl.signal)
      .then((w) => publish({ mood: moodFor(w), falling: fallingFor(w), text: `${WEATHER_CITIES[0].name}: ${w.tempC}°C, ${w.label}` }))
      .catch(() => { checkedAt = 0; }); // keep the last weather and try again next time
  };
  load();
  const hourly = setInterval(load, CHECK_MS);
  // a computer that slept, or a tab left in the background, catches up as soon as it is looked at again
  const onVisible = () => !document.hidden && Date.now() - checkedAt >= CHECK_MS && load();
  document.addEventListener('visibilitychange', onVisible);
  return () => {
    clearInterval(hourly);
    document.removeEventListener('visibilitychange', onVisible);
    ctrl.abort();
  };
}

const NONE = { mood: '', falling: '', text: '' };
const subscribe = (f) => {
  subs.add(f);
  if (!stop) stop = start();
  return () => {
    subs.delete(f);
    if (!subs.size) {
      stop?.();
      stop = null;
    }
  };
};

/* On a Canadian occasion (data/occasions.js) the logo and hero celebrate it instead of showing the weather;
   its mood is 'oc-ID'. Christmas keeps the snow falling. */
export function useLogoWeather() {
  const weather = useSyncExternalStore(subscribe, () => state || NONE, () => NONE);
  const occasion = useOccasion();
  if (occasion) return { mood: `oc-${occasion.id}`, falling: occasion.falling || '', text: occasion.name };
  return weather;
}
