/* Canadian occasions that dress up the logo and the hero.
   Every occasion is active on its own day only, except Christmas, which starts a week early (Dec 18 – 25).
   Dates are worked out in Toronto time, so the whole country flips at the same moment as the station.
   Preview any of them by adding ?occasion=ID to the address, e.g. /?occasion=canadaday

   `layers` is what moves in the hero: emoji (or the drawn 'poppy'), how many, and how they move, chosen to suit
   the occasion rather than everything falling:
     fall   drifts down (snow, leaves, petals)        rise  drifts up (hearts, balloons, lamps)
     fly    crosses the sky (bats, sleigh, eagle)      float bobs in place and fades in and out
     pop    appears with a bounce, then fades          hang  swings on a string from the top (lanterns, spiders)
     glide  travels along the bottom (skates, sleigh)  hop   hops along the bottom (bunny)
   Each occasion also has `icon` and `glow` colours for the greeting banner and the warm light in the hero, optional
   `lights` (a string of bulbs across the top), `diyas` (lit lamps along the bottom), `crackers` (rockets and fountains) and `calm` for the solemn days.
   plus size, speed (px/s), period (s, for float/pop), len (px, for hang) and band (where in the sky, for fly). `fireworks` adds bursts of light behind the headline. */

const day = (y, m, d) => Date.UTC(y, m - 1, d);

/* the nth (1-based) given weekday (0 = Sunday) of a month */
function nthWeekday(y, m, weekday, n) {
  const first = new Date(Date.UTC(y, m - 1, 1)).getUTCDay();
  return day(y, m, 1 + ((weekday - first + 7) % 7) + (n - 1) * 7);
}

/* Easter Sunday (Gregorian computus) */
function easter(y) {
  const a = y % 19;
  const b = Math.floor(y / 100);
  const c = y % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  return day(y, month, ((h + l - 7 * m + 114) % 31) + 1);
}

/* Victoria Day: the Monday before May 25 */
function victoriaDay(y) {
  const may24 = new Date(Date.UTC(y, 4, 24)).getUTCDay(); // 0 = Sunday
  return day(y, 5, 24 - ((may24 + 6) % 7));
}

/* The first day in a range that is a given date in another calendar (lunar, Hebrew, Islamic). The browser knows
   these calendars, so the dates are right every year without a table. */
function inCalendar(calendar, y, from, to, match) {
  const fmt = new Intl.DateTimeFormat(`en-u-ca-${calendar}`, { timeZone: 'UTC', month: 'long', day: 'numeric' });
  for (let t = day(y, ...from); t <= day(y, ...to); t += 864e5) {
    const p = Object.fromEntries(fmt.formatToParts(t).map((x) => [x.type, x.value]));
    if (match(p.month, p.day)) return t;
  }
  return null;
}
const lunarNewYear = (y) => inCalendar('chinese', y, [1, 18], [2, 25], (m, d) => m === 'First Month' && d === '1');
const hanukkah = (y) => inCalendar('hebrew', y, [11, 20], [12, 31], (m, d) => m === 'Kislev' && d === '25'); // first full day
// Islamic dates are calculated, so they can be a day off the local moon sighting
const eidAlFitr = (y) => inCalendar('islamic-civil', y, [1, 1], [12, 31], (m, d) => /Shaww/i.test(m) && d === '1');
const eidAlAdha = (y) => inCalendar('islamic-civil', y, [1, 1], [12, 31], (m, d) => /Hijjah/i.test(m) && d === '10');

/* Diwali (the main day, Lakshmi Puja) follows a calendar the browser does not have: add new years here */
const DIWALI = { 2025: [10, 21], 2026: [11, 8], 2027: [10, 29], 2028: [10, 17], 2029: [11, 5], 2030: [10, 26] };
const diwali = (y) => (DIWALI[y] ? day(y, ...DIWALI[y]) : null);

const one = (t) => (t == null ? [] : [[t, t]]);

export const OCCASIONS = [
  {
    id: 'christmas',
    name: 'Merry Christmas',
    icon: '🎄',
    glow: ['#ff3b3b', '#1fa35c'],
    lights: ['#ff4040', '#ffd23b', '#3bd16f', '#46a6ff', '#ff8ad4'],
    ranges: (y) => [[day(y, 12, 18), day(y, 12, 25)]], // a week before, through the day itself
    falling: 'snow',
    layers: [
      { glyphs: ['🔔', '⭐', '🎀'], count: 7, mode: 'hang', size: [18, 26], len: [40, 150] }, // ornaments on strings
      { glyphs: ['✨'], count: 8, mode: 'pop', size: [16, 26], period: [3, 5] }, // twinkling lights
      { glyphs: ['sleigh'], count: 1, mode: 'glide', size: [250, 280], speed: [110, 130], pause: [3, 8] }, // Santa's sleigh and reindeer, sliding along the bottom edge now and then
    ],
  },
  {
    id: 'boxingday',
    name: 'Happy Boxing Day',
    icon: '🎁',
    glow: ['#ff3b3b', '#ffb400'],
    ranges: (y) => one(day(y, 12, 26)),
    falling: 'snow',
    layers: [
      { glyphs: ['🎁'], count: 7, mode: 'pop', size: [24, 38], period: [3, 5] }, // presents appear, bounce, and vanish
      { glyphs: ['🛍️', '🏷️'], count: 3, mode: 'glide', size: [24, 32], speed: [40, 70] }, // shoppers' bags along the bottom
      { glyphs: ['✨'], count: 6, mode: 'pop', size: [14, 22], period: [2.5, 4] },
    ],
  },
  {
    id: 'newyear',
    name: 'Happy New Year',
    icon: '🎆',
    glow: ['#ffb400', '#9b5cff'],
    lights: ['#ffd23b', '#fff3b0', '#ff9ac1'],
    ranges: (y) => [...one(day(y, 1, 1)), ...one(day(y, 12, 31))], // the eve and the day
    fireworks: ['#ffb400', '#ff4d6d', '#2f9bff', '#9b5cff', '#2ecc71'],
    layers: [
      { glyphs: ['🎈', '🎈', '🥂'], count: 12, mode: 'rise', size: [24, 38], speed: [30, 60] },
      { glyphs: ['✨', '🎉', '🎊'], count: 10, mode: 'pop', size: [18, 30], period: [2, 3.5] },
    ],
  },
  {
    id: 'valentines',
    name: 'Happy Valentine’s Day',
    icon: '💝',
    glow: ['#ff4d7d', '#ff9ac1'],
    ranges: (y) => one(day(y, 2, 14)),
    layers: [
      { glyphs: ['❤️', '💖', '💕', '💗'], count: 22, mode: 'rise', size: [14, 30], speed: [40, 85] },
      { glyphs: ['💘', '💌'], count: 4, mode: 'float', size: [24, 34], period: [7, 10] },
    ],
  },
  {
    id: 'stpatricks',
    name: 'Happy St. Patrick’s Day',
    icon: '☘️',
    glow: ['#1fb85a', '#ffd23b'],
    ranges: (y) => one(day(y, 3, 17)),
    layers: [
      { glyphs: ['☘️', '🍀'], count: 12, mode: 'float', size: [18, 32], period: [7, 11] }, // drifting on the breeze
      { glyphs: ['🪙', '🌈', '✨'], count: 6, mode: 'pop', size: [22, 34], period: [3, 5] }, // lucky finds
    ],
  },
  {
    id: 'easter',
    name: 'Happy Easter',
    icon: '🐣',
    glow: ['#ffd23b', '#ff9ac1'],
    ranges: (y) => one(easter(y)),
    layers: [
      { glyphs: ['🐰', '🐣', '🐇'], count: 3, mode: 'hop', size: [28, 38], speed: [45, 80] }, // hopping across the bottom
      { glyphs: ['🥚', '🥚', '🌷'], count: 9, mode: 'pop', size: [20, 32], period: [3, 5] }, // eggs turning up around the hero
    ],
  },
  {
    id: 'mothersday',
    name: 'Happy Mother’s Day',
    icon: '💐',
    glow: ['#ff7aa8', '#ffb3c8'],
    ranges: (y) => one(nthWeekday(y, 5, 0, 2)),
    layers: [
      { glyphs: ['🌸'], count: 14, mode: 'fall', size: [14, 24], speed: [28, 55] }, // petals
      { glyphs: ['💐', '🌷', '🌹'], count: 5, mode: 'float', size: [26, 36], period: [8, 12] },
      { glyphs: ['❤️'], count: 5, mode: 'pop', size: [16, 24], period: [3, 5] },
    ],
  },
  {
    id: 'victoriaday',
    name: 'Happy Victoria Day',
    icon: '👑',
    glow: ['#9b5cff', '#ffd23b'],
    ranges: (y) => one(victoriaDay(y)),
    fireworks: ['#ffb400', '#9b5cff', '#2f9bff', '#ff4d6d'],
    layers: [
      { glyphs: ['👑'], count: 3, mode: 'float', size: [28, 38], period: [7, 10] },
      { glyphs: ['✨'], count: 7, mode: 'pop', size: [16, 26], period: [2, 3.5] },
    ],
  },
  {
    id: 'indigenous',
    name: 'National Indigenous Peoples Day',
    icon: '☀️',
    glow: ['#ffb400', '#ff7a1a'],
    calm: true, // quieter: no bouncing, no sparkle
    ranges: (y) => one(day(y, 6, 21)),
    layers: [
      { glyphs: ['🦅'], count: 2, mode: 'fly', size: [30, 40], speed: [28, 42], band: [0.08, 0.3], pause: [5, 12] }, // soaring, unhurried
      { glyphs: ['🪶'], count: 9, mode: 'fall', size: [16, 24], speed: [14, 26] }, // feathers on the breeze
      { glyphs: ['☀️', '🌾'], count: 3, mode: 'float', size: [30, 40], period: [10, 14] },
    ],
  },
  {
    id: 'fathersday',
    name: 'Happy Father’s Day',
    icon: '🏆',
    glow: ['#2f9bff', '#1fa35c'],
    ranges: (y) => one(nthWeekday(y, 6, 0, 3)),
    layers: [
      { glyphs: ['👔', '🏆', '🎣'], count: 6, mode: 'float', size: [24, 34], period: [7, 11] },
      { glyphs: ['⭐', '🏅'], count: 6, mode: 'pop', size: [18, 28], period: [3, 5] },
    ],
  },
  {
    id: 'canadaday',
    name: 'Happy Canada Day',
    icon: '🍁',
    glow: ['#e8112d', '#ff8a8a'],
    lights: ['#e8112d', '#ffffff', '#e8112d', '#ffffff'],
    ranges: (y) => one(day(y, 7, 1)),
    fireworks: ['#e8112d', '#ffffff', '#ff6a3d', '#ffd24a'],
    layers: [
      { glyphs: ['🍁'], count: 24, mode: 'fall', size: [16, 34], speed: [40, 85] },
      { glyphs: ['🦫', '🏒', '🦆'], count: 3, mode: 'glide', size: [28, 36], speed: [40, 65] }, // a beaver, a puck, a duck along the bottom
    ],
  },
  {
    id: 'thanksgiving',
    name: 'Happy Thanksgiving',
    icon: '🦃',
    glow: ['#ff8a1f', '#b5521b'],
    ranges: (y) => one(nthWeekday(y, 10, 1, 2)), // second Monday of October
    layers: [
      { glyphs: ['🍂', '🍁'], count: 22, mode: 'fall', size: [16, 30], speed: [35, 75] },
      { glyphs: ['🦃'], count: 2, mode: 'glide', size: [30, 38], speed: [26, 42] }, // strutting along the bottom
      { glyphs: ['🥧', '🌽', '🎃'], count: 6, mode: 'pop', size: [24, 34], period: [3.5, 5.5] },
    ],
  },
  {
    id: 'halloween',
    name: 'Happy Halloween',
    icon: '🎃',
    glow: ['#ff7a1a', '#7a2cff'],
    lights: ['#ff7a1a', '#9b5cff', '#7dff6a'],
    ranges: (y) => one(day(y, 10, 31)),
    layers: [
      { glyphs: ['🦇'], count: 9, mode: 'fly', size: [18, 34], speed: [90, 170], band: [0.06, 0.65] },
      { glyphs: ['🕷️'], count: 6, mode: 'hang', size: [18, 26], len: [50, 180] }, // spiders dangling
      { glyphs: ['🎃', '👻'], count: 7, mode: 'pop', size: [26, 38], period: [3, 5] },
      { glyphs: ['👻'], count: 2, mode: 'float', size: [30, 40], period: [8, 12] },
    ],
  },
  {
    id: 'remembrance',
    name: 'Remembrance Day · Lest we forget',
    icon: null,
    glow: ['#d4142a', '#555566'],
    calm: true, // quieter: no bouncing, no sparkle
    ranges: (y) => one(day(y, 11, 11)),
    layers: [
      { glyphs: ['poppy'], count: 14, mode: 'fall', size: [14, 22], speed: [18, 34] }, // quiet and slow
    ],
  },
  {
    id: 'familyday',
    name: 'Happy Family Day',
    icon: '👨‍👩‍👧‍👦',
    glow: ['#4aa8ff', '#ff4d7d'],
    ranges: (y) => one(nthWeekday(y, 2, 1, 3)),
    falling: 'snow',
    layers: [
      { glyphs: ['⛸️', '🛷'], count: 3, mode: 'glide', size: [26, 34], speed: [60, 110] }, // gliding across the ice
      { glyphs: ['☃️', '🧣', '❤️'], count: 6, mode: 'pop', size: [24, 34], period: [3.5, 5.5] },
    ],
  },
  {
    id: 'lunarnewyear',
    name: 'Happy Lunar New Year',
    icon: '🧧',
    glow: ['#e8112d', '#ffc400'],
    lights: ['#ff3b3b', '#ffc400', '#ff3b3b', '#ffc400'],
    ranges: (y) => one(lunarNewYear(y)),
    fireworks: ['#e8112d', '#ffc400', '#ff6a3d', '#ffffff'],
    layers: [
      { glyphs: ['🏮'], count: 6, mode: 'hang', size: [26, 36], len: [30, 120] }, // lanterns swinging
      { glyphs: ['🐉'], count: 1, mode: 'fly', size: [40, 50], speed: [45, 60], band: [0.1, 0.4], pause: [6, 12] }, // the dragon dance
      { glyphs: ['🧧', '✨', '🧨'], count: 8, mode: 'pop', size: [20, 30], period: [2.5, 4] },
    ],
  },
  {
    id: 'vaisakhi',
    name: 'Happy Vaisakhi',
    icon: '🌾',
    glow: ['#ffb400', '#ff7a1a'],
    ranges: (y) => one(day(y, 4, 14)),
    layers: [
      { glyphs: ['🌾', '🌼'], count: 12, mode: 'float', size: [22, 34], period: [7, 11] }, // fields swaying in the breeze
      { glyphs: ['🥁', '🧡', '✨'], count: 6, mode: 'pop', size: [22, 32], period: [3, 5] },
    ],
  },
  {
    id: 'eidfitr',
    name: 'Eid Mubarak',
    icon: '🌙',
    glow: ['#2fb5a0', '#ffd23b'],
    lights: ['#ffd23b', '#fff3b0', '#7de8d6'],
    ranges: (y) => one(eidAlFitr(y)),
    layers: [
      { glyphs: ['🏮', '⭐'], count: 7, mode: 'hang', size: [24, 34], len: [30, 130] }, // lanterns and stars
      { glyphs: ['🌙'], count: 3, mode: 'float', size: [30, 42], period: [9, 13] },
      { glyphs: ['✨'], count: 8, mode: 'pop', size: [14, 24], period: [2.5, 4] },
    ],
  },
  {
    id: 'eidadha',
    name: 'Eid Mubarak',
    icon: '🌙',
    glow: ['#2fb5a0', '#ffd23b'],
    lights: ['#ffd23b', '#fff3b0', '#7de8d6'],
    ranges: (y) => one(eidAlAdha(y)),
    layers: [
      { glyphs: ['🏮', '⭐'], count: 7, mode: 'hang', size: [24, 34], len: [30, 130] },
      { glyphs: ['🌙', '🕌'], count: 3, mode: 'float', size: [30, 42], period: [9, 13] },
      { glyphs: ['✨'], count: 8, mode: 'pop', size: [14, 24], period: [2.5, 4] },
    ],
  },
  {
    id: 'labourday',
    name: 'Happy Labour Day',
    icon: '🛠️',
    glow: ['#ffb400', '#2f9bff'],
    ranges: (y) => one(nthWeekday(y, 9, 1, 1)),
    layers: [
      { glyphs: ['👷', '🚧'], count: 2, mode: 'glide', size: [28, 36], speed: [26, 42] }, // on the job along the bottom
      { glyphs: ['🛠️', '🔧', '🔨', '⭐'], count: 8, mode: 'pop', size: [22, 32], period: [3, 5] },
    ],
  },
  {
    id: 'orangeshirt',
    name: 'Every Child Matters · Orange Shirt Day',
    icon: '🧡',
    glow: ['#ff7a1a', '#ffb27a'],
    calm: true, // quieter: no bouncing, no sparkle
    ranges: (y) => one(day(y, 9, 30)),
    layers: [
      { glyphs: ['🧡'], count: 12, mode: 'rise', size: [14, 24], speed: [16, 30] }, // quiet and slow
    ],
  },
  {
    id: 'diwali',
    name: 'Happy Diwali',
    icon: '🪔',
    glow: ['#ffb400', '#ff4d6d'],
    lights: ['#ffd23b', '#ff9a3d', '#fff3b0'],
    ranges: (y) => one(diwali(y)),
    diyas: true, // a row of lit clay lamps on the ground
    crackers: true, // rockets that climb and burst, and sparking fountains
    fireworks: ['#ffb400', '#ff6a3d', '#ff4d6d', '#ffe27a', '#9b5cff'],
    layers: [
      { glyphs: ['🧨', '✨', '💥', '⭐'], count: 10, mode: 'pop', size: [20, 32], period: [2, 3.5] }, // crackers going off
    ],
  },
  {
    id: 'hanukkah',
    name: 'Happy Hanukkah',
    icon: '🕎',
    glow: ['#2f7bff', '#9cc8ff'],
    lights: ['#2f7bff', '#9cc8ff', '#ffffff'],
    ranges: (y) => one(hanukkah(y)),
    layers: [
      { glyphs: ['🕎', '💙'], count: 6, mode: 'float', size: [26, 36], period: [8, 12] },
      { glyphs: ['✨', '⭐', '💙'], count: 9, mode: 'pop', size: [14, 26], period: [2.5, 4] },
    ],
  },
];

export const occasionById = (id) => OCCASIONS.find((o) => o.id === id) || null;

/* today's date in Toronto, as a UTC midnight timestamp */
export function torontoToday(now = new Date()) {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Toronto', year: 'numeric', month: 'numeric', day: 'numeric' })
      .formatToParts(now)
      .map((x) => [x.type, x.value]),
  );
  return day(Number(p.year), Number(p.month), Number(p.day));
}

/* Occasions the administrator has switched off. Studio will call setDisabledOccasions(['halloween', …]) once it has
   the on/off buttons; an occasion that is off never shows by date. (A ?occasion=ID preview link still works.) */
let disabled = new Set();
const listeners = new Set();
export const disabledOccasions = () => disabled;
export const onDisabledChange = (f) => { listeners.add(f); return () => listeners.delete(f); };
export function setDisabledOccasions(ids) {
  disabled = new Set(ids);
  listeners.forEach((f) => f());
}

/* the occasion on this date, or null */
export function occasionOn(now = new Date()) {
  const today = torontoToday(now);
  const y = new Date(today).getUTCFullYear();
  return OCCASIONS.find((o) => !disabled.has(o.id) && o.ranges(y).some(([from, to]) => today >= from && today <= to)) || null;
}
