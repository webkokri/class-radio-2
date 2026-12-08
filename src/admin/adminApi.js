// Client for /api/admin/* (cookie session + CSRF header).
const BASE = (import.meta.env.VITE_API_URL || '/api').replace(/\/$/, '') + '/admin';

async function call(path, { method = 'GET', body, raw, headers = {} } = {}) {
  const h = { 'X-Requested-With': 'c1220', ...headers };
  let payload;
  if (raw !== undefined) payload = raw;
  else if (body !== undefined) { h['Content-Type'] = 'application/json'; payload = JSON.stringify(body); }
  let res;
  try { res = await fetch(BASE + path, { method, headers: h, body: payload, credentials: 'same-origin' }); }
  catch { throw new Error('Cannot reach the server. Check your connection and try again.'); }
  const data = await res.json().catch(() => ({}));
  if (res.status === 401 && !path.startsWith('/login')) window.dispatchEvent(new Event('c1220:signed-out'));
  if (!res.ok) throw Object.assign(new Error(data.error || `Request failed (${res.status})`), { status: res.status });
  return data;
}

export const adminApi = {
  get: (p) => call(p),
  post: (p, body) => call(p, { method: 'POST', body: body ?? {} }),
  put: (p, body) => call(p, { method: 'PUT', body: body ?? {} }),
  del: (p) => call(p, { method: 'DELETE' }),
  uploadAudio: (file) => call(`/radio/audio?filename=${encodeURIComponent(file.name)}`, { method: 'POST', raw: file, headers: { 'Content-Type': 'application/octet-stream' } }),
  upload: (file) => call(`/media?filename=${encodeURIComponent(file.name)}`, { method: 'POST', raw: file, headers: { 'Content-Type': 'application/octet-stream' } }),
};

// Friendly names for the site's content blocks (anything not listed appears under "Other").
const B = (label, group, page, desc) => ({ label, group, page, desc });
export const BLOCKS = {
  SITE: B('Station details & live stream', 'Station', '/', 'Name, logo, address, phone, emails, stream link, TuneIn link and the “on air now” card.'),
  NAV: B('Header menu', 'Station', '/', 'Links in the main navigation.'),
  HERO_SLIDES: B('Home headline slider', 'Station', '/', 'The rotating headlines at the top of the home page.'),
  SHOWS: B('Shows & schedule', 'Programming', '/on-air', 'Weekday and weekend shows. Each one gets its own page at /on-air/<slug>.'),
  HOSTS: B('Hosts', 'Programming', '/hosts', 'Host cards. “Show slug” is the show page a card opens.'),
  STORY: B('Station timeline', 'About', '/about-us', 'The “Our story” cards.'),
  TRIBUTE: B('In memory', 'About', '/about-us', 'The tribute box.'),
  ABOUT_HISTORY: B('About Us text', 'About', '/about-us', 'Paragraphs on the About page.'),
  BUMPERS: B('About Us images', 'About', '/about-us', 'Station graphics beside the About text.'),
  CAREERS: B('Open positions', 'About', '/careers', 'Jobs listed on the Careers page.'),
  PRIVACY: B('Privacy policy', 'About', '/privacy-policy', 'Heading and text for each section.'),
  AD_OPTIONS: B('Advertising options', 'Advertising', '/advertise', 'Option cards and the form chips. Keep each “id” unique.'),
  AD_PACKAGES: B('Packages', 'Advertising', '/advertise', 'The bundles. Leave price empty to show “Custom quote”.'),
  AD_WHY: B('Why advertise', 'Advertising', '/advertise', 'The three reasons.'),
  AD_STEPS: B('Three steps', 'Advertising', '/advertise', 'How booking works.'),
  AD_BUDGETS: B('Budget choices', 'Advertising', '/advertise', 'Options in the form’s budget menu.'),
  AD_POINTS: B('Home page ad points', 'Advertising', '/', 'The numbered cards in the home advertise section.'),
  AD_PLACEMENTS: B('Banner ad slots', 'Advertising', '/', 'Fill in image, link and alt text to run a paid banner. Leave empty to show “Book this spot”.'),
  SPONSORS: B('Sponsor logos', 'Advertising', '/', 'Banners shown in the footer on every page.'),
  TRAFFIC: B('Bridge images', 'Niagara Today', '/traffic', 'Bridge status images and links.'),
  LIVE_VALUES: B('Border, markets, traffic & scores', 'Niagara Today', '/traffic', 'Values shown in the widgets when no live data feed is connected.'),
};
export const GROUPS = ['Station', 'Programming', 'About', 'Advertising', 'Niagara Today', 'Other'];
export const blockInfo = (k) => BLOCKS[k] || { label: k.replace(/_/g, ' ').toLowerCase().replace(/^./, (c) => c.toUpperCase()), group: 'Other', page: '/', desc: '' };

export const fmtDate = (iso) => (iso ? new Date(iso).toLocaleDateString('en-CA', { day: 'numeric', month: 'short', year: 'numeric' }) : '—');
export const ago = (iso) => {
  const m = Math.max(0, Math.round((Date.now() - new Date(iso)) / 60000));
  if (m < 1) return 'just now'; if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60); if (h < 24) return `${h} hr ago`;
  const d = Math.round(h / 24); return d < 30 ? `${d} day${d > 1 ? 's' : ''} ago` : fmtDate(iso);
};
