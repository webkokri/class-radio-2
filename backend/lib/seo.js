// SEO / GEO / AIO / AEO engine.
// Every page of the site is described here from live data (Studio settings, site content, articles, custom pages),
// so the title, description, social cards, structured data, custom CSS and custom scripts are always current:
//   - the server writes them into the HTML it sends (search engines, AI crawlers and link previews see them),
//   - the browser asks /api/seo for the same tags on every page change and whenever Studio saves (live, no reload).
import { all, getContent, getSetting, setSetting, writeHooks } from './db.js';
import { listPublished, getPublished } from './articles.js';

/* ------------------------------------------------------------------ settings */
const S = (v, n = 300) => (typeof v === 'string' ? v.trim().slice(0, n) : '');
const list = (v, n, f) => (Array.isArray(v) ? v.slice(0, n).map(f).filter(Boolean) : []);
const num = (v) => { const x = Number(v); return Number.isFinite(x) && v !== '' && v !== null ? x : null; };

export const SEO_DEFAULTS = {
  siteUrl: '',                       // e.g. https://classic1220.ca (blank = the address the visitor used)
  titleSuffix: ' — Classic 1220 AM CFAJ',
  homeTitle: '',
  description: '',
  keywords: '',
  image: '',                         // default social-share picture
  locale: 'en_CA',
  themeColor: '#0b0b10',
  twitter: '',                       // @handle
  indexing: true,                    // false = tell every search engine to stay away
  aiCrawlers: true,                  // false = block GPTBot, ClaudeBot, PerplexityBot …
  robotsExtra: '',
  verification: { google: '', bing: '', yandex: '', facebook: '', pinterest: '' },
  org: { legalName: '', phone: '', email: '', street: '', city: '', region: '', postal: '', country: 'CA', lat: '', lng: '', areaServed: '', foundingDate: '', sameAs: [] },
  faqs: [],                          // [{q, a}] — answered questions for Google, voice assistants and AI answers
  aiSummary: '',                     // plain-language fact sheet for AI assistants (/llms.txt)
  headScripts: '',                   // raw HTML put in <head> (analytics, pixels, verification tags)
  bodyScripts: '',                   // raw HTML put before </body>
  customCss: '',
  pages: {},                         // { '/path': { title, description, image, noindex, canonical } }
};

export function cleanSeo(b = {}) {
  const d = SEO_DEFAULTS, o = b.org || {}, v = b.verification || {};
  const pages = {};
  for (const [k, p] of Object.entries(b.pages && typeof b.pages === 'object' ? b.pages : {}).slice(0, 300)) {
    const key = '/' + String(k).replace(/^\/+|\/+$/g, '');
    if (!/^\/[A-Za-z0-9\-_./]*$/.test(key)) continue;
    const row = { title: S(p?.title, 200), description: S(p?.description, 400), image: S(p?.image, 500), canonical: S(p?.canonical, 500), noindex: !!p?.noindex };
    if (row.title || row.description || row.image || row.canonical || row.noindex) pages[key] = row;
  }
  return {
    siteUrl: S(b.siteUrl, 200).replace(/\/+$/, ''),
    titleSuffix: typeof b.titleSuffix === 'string' ? b.titleSuffix.slice(0, 80) : d.titleSuffix,
    homeTitle: S(b.homeTitle, 200), description: S(b.description, 400), keywords: S(b.keywords, 400), image: S(b.image, 500),
    locale: S(b.locale, 10) || d.locale, themeColor: /^#[0-9a-f]{3,8}$/i.test(S(b.themeColor, 9)) ? S(b.themeColor, 9) : d.themeColor,
    twitter: S(b.twitter, 60).replace(/^@?/, '@').replace(/^@$/, ''),
    indexing: b.indexing !== false, aiCrawlers: b.aiCrawlers !== false, robotsExtra: String(b.robotsExtra || '').slice(0, 3000),
    verification: Object.fromEntries(Object.keys(d.verification).map((k) => [k, S(v[k], 200).replace(/["<>]/g, '')])),
    org: {
      legalName: S(o.legalName, 200), phone: S(o.phone, 40), email: S(o.email, 200), street: S(o.street, 200), city: S(o.city, 100), region: S(o.region, 60),
      postal: S(o.postal, 20), country: S(o.country, 2).toUpperCase() || 'CA', lat: num(o.lat) ?? '', lng: num(o.lng) ?? '', areaServed: S(o.areaServed, 300),
      foundingDate: S(o.foundingDate, 20), sameAs: list(o.sameAs, 20, (x) => (/^https?:\/\//i.test(S(x, 300)) ? S(x, 300) : '')),
    },
    faqs: list(b.faqs, 40, (f) => (S(f?.q, 300) && S(f?.a, 2000) ? { q: S(f.q, 300), a: S(f.a, 2000) } : null)),
    aiSummary: String(b.aiSummary || '').slice(0, 6000),
    headScripts: String(b.headScripts || '').slice(0, 30000), bodyScripts: String(b.bodyScripts || '').slice(0, 30000),
    customCss: String(b.customCss || '').slice(0, 60000).replace(/<\/style/gi, '<\\/style'),
    pages,
  };
}
export const loadSeo = async () => cleanSeo(await getSetting('seo', {}));
export async function saveSeo(b) { const s = cleanSeo(b); await setSetting('seo', s); return s; }

/* ------------------------------------------------------------------ data model (cached until something is saved) */
let version = 1;
let cache = null;
const listeners = new Set();
let bumpTimer = null;
writeHooks.add((table) => {
  if (!/^c1220_(settings|content|articles|pages|schedule|episodes)$/.test(table)) return;
  cache = null;
  clearTimeout(bumpTimer);
  bumpTimer = setTimeout(() => { version++; for (const fn of listeners) fn(version); }, 400);   // one push per burst of saves
});
export const seoVersion = () => version;
export const onSeoChange = (fn) => { listeners.add(fn); return () => listeners.delete(fn); };

async function model() {
  if (cache) return cache;
  const content = {};
  for (const row of await getContent()) { try { const v = JSON.parse(row.content_value); if (v !== null) content[row.content_key] = v; } catch { /* skip */ } }
  const pages = (await all("SELECT slug, title, settings, updated_at FROM c1220_pages WHERE status = 'published'")).map((p) => { let s = {}; try { s = JSON.parse(p.settings || '{}'); } catch { /* */ } return { slug: p.slug, title: p.title, description: s.description || '', updatedAt: p.updated_at }; });
  const arts = await listPublished({ limit: 200 });
  const seo = await loadSeo();
  cache = { content, pages, arts, seo };
  return cache;
}

/* ------------------------------------------------------------------ small helpers */
const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const jsonLd = (o) => `<script type="application/ld+json" data-seo>${JSON.stringify(o).replace(/</g, '\\u003c').replace(/\u2028|\u2029/g, '')}</script>`;
const plain = (s) => String(s || '').replace(/!\[[^\]]*\]\([^)]*\)/g, '').replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').replace(/<[^>]+>/g, ' ').replace(/[*_`>#]+/g, '').replace(/\s+/g, ' ').trim();
const clip = (s, n) => { s = plain(s); return s.length <= n ? s : s.slice(0, n - 1).replace(/\s+\S*$/, '') + '…'; };
const iso = (s) => { const t = new Date(s); return Number.isNaN(+t) ? undefined : t.toISOString(); };
const slugOf = (s) => String(s || 'show').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
const rows = (v) => (Array.isArray(v) ? v.filter((x) => x && typeof x === 'object') : []);

export const STATIC_PATHS = ['/', '/on-air', '/hosts', '/news', '/schedule', '/podcasts', '/requests', '/about-us', '/advertise', '/book-ad', '/careers', '/contact', '/traffic', '/privacy-policy'];
const FALLBACK = {
  '/': ['Hometown Radio · St. Catharines / Niagara', 'Classic 1220 AM CFAJ is hometown radio for St. Catharines, Thorold and the Niagara Region — the best of the 60s, 70s and 80s, local news, traffic and community voices. Listen live.'],
  '/on-air': ['On Air', 'Every show on Classic 1220 AM CFAJ, with hosts and times. Weekday mornings, afternoons and weekend programs from St. Catharines, Ontario.'],
  '/hosts': ['Hosts', 'Meet the voices of Classic 1220 AM CFAJ — the hosts who bring classic hits and Niagara community news to your day.'],
  '/news': ['News', 'Local news, community stories and what is happening in St. Catharines, Thorold and the Niagara Region, from Classic 1220 AM CFAJ.'],
  '/schedule': ['Schedule', 'The weekly programme schedule of Classic 1220 AM CFAJ — what is on air, and when.'],
  '/podcasts': ['Podcasts', 'Listen again: podcasts and show episodes from Classic 1220 AM CFAJ, the hometown radio station of Niagara.'],
  '/requests': ['Song Requests', 'Request a song or send a dedication to Classic 1220 AM CFAJ and hear it on air.'],
  '/about-us': ['About Us', 'The story of Classic 1220 AM CFAJ — the successor to 1220 CHSC, serving St. Catharines and the Niagara Region since 1967.'],
  '/advertise': ['Advertise', 'Reach Niagara listeners with radio advertising on Classic 1220 AM CFAJ. Packages, audience and how to get started.'],
  '/book-ad': ['Book an Ad', 'Book radio advertising with Classic 1220 AM CFAJ online — choose a package, upload your spot and pay securely.'],
  '/careers': ['Careers', 'Work in radio: current openings at Classic 1220 AM CFAJ in St. Catharines, Ontario.'],
  '/contact': ['Contact', 'Contact Classic 1220 AM CFAJ — studio address, phone number, email addresses and a message form.'],
  '/traffic': ['Local Traffic', 'Local traffic and bridge status for Niagara — Niagara Falls bridges and the St. Lawrence Seaway — from Classic 1220 AM CFAJ.'],
  '/privacy-policy': ['Privacy Policy', 'How Classic 1220 AM CFAJ collects, uses and protects your information on this website and in our mobile apps.'],
};
const SECTION = { '/on-air': 'On Air', '/hosts': 'Hosts', '/news': 'News', '/schedule': 'Schedule', '/podcasts': 'Podcasts', '/requests': 'Song Requests', '/about-us': 'About Us', '/advertise': 'Advertise', '/book-ad': 'Book an Ad', '/careers': 'Careers', '/contact': 'Contact', '/traffic': 'Local Traffic', '/privacy-policy': 'Privacy Policy' };
const ADMINISH = /^\/(admin|__pb)(\/|$)/;

export function originOf(req, seo) {
  if (seo?.siteUrl) return seo.siteUrl;
  const proto = String(req?.headers?.['x-forwarded-proto'] || (req?.socket?.encrypted ? 'https' : 'http')).split(',')[0].trim();
  const host = String(req?.headers?.['x-forwarded-host'] || req?.headers?.host || 'localhost').split(',')[0].trim();
  return /^[A-Za-z0-9.\-:\[\]]+$/.test(host) ? `${proto === 'https' ? 'https' : 'http'}://${host}` : 'http://localhost';
}
const abs = (origin, u) => (!u ? '' : /^https?:\/\//i.test(u) ? u : origin + (u.startsWith('/') ? u : '/' + u));

/* ------------------------------------------------------------------ describe a page */
export async function describe(pathname, origin) {
  const m = await model();
  const { content, seo } = m;
  const site = content.SITE || {};
  const name = site.name || 'Classic 1220 AM', call = site.callSign || 'CFAJ';
  const station = `${name} ${call}`.trim();
  const path = (pathname.replace(/\/+$/, '') || '/');
  const img = abs(origin, seo.image || site.logo || '/images/classic-new-logo.png');
  const out = { status: 200, path, type: 'website', title: '', description: '', image: img, noindex: false, canonical: origin + (path === '/' ? '/' : path), crumbs: [], schema: [], body: '', article: null };

  const shows = [...rows(content.SHOWS?.weekdays), ...rows(content.SHOWS?.weekends)].map((s) => ({ ...s, slug: slugOf(s.slug || s.name) }));
  const hosts = rows(content.HOSTS);
  let defTitle, defDesc, kind = 'WebPage';

  if (ADMINISH.test(path)) { out.noindex = true; out.title = 'Studio'; out.fullTitle = `Studio — ${station}`; out.description = ''; out.graph = []; out.station = station; out.seo = seo; out.site = site; return out; }

  if (path.startsWith('/on-air/')) {
    const s = shows.find((x) => x.slug === decodeURIComponent(path.split('/')[2] || ''));
    if (!s) return notFound(out, station);
    defTitle = s.name; defDesc = clip(`${s.name}${s.host ? ` with ${s.host}` : ''}${s.time ? ` — ${s.time}` : ''}. ${s.blurb || s.bio || ''} On ${station}.`, 200);
    out.image = abs(origin, s.image) || img; kind = 'WebPage';
    out.crumbs = [['On Air', '/on-air'], [s.name, path]];
    out.schema.push({ '@type': 'RadioSeries', '@id': out.canonical + '#show', name: s.name, description: plain(s.bio || s.blurb), url: out.canonical, image: out.image, inLanguage: 'en-CA', webFeed: origin + '/feed.xml',
      ...(s.host ? { actor: { '@type': 'Person', name: s.host } } : {}), provider: { '@id': origin + '/#station' }, ...(s.time ? { broadcastTimeLabel: s.time } : {}) });
    out.body = `<h1>${esc(s.name)}</h1>${s.host ? `<p>Host: ${esc(s.host)}</p>` : ''}${s.time ? `<p>${esc(s.time)}</p>` : ''}<p>${esc(plain(s.bio || s.blurb))}</p>`;
  } else if (path.startsWith('/news/')) {
    const a = await getPublished(decodeURIComponent(path.split('/')[2] || ''));
    if (!a) return notFound(out, station);
    out.type = 'article'; defTitle = a.title; defDesc = clip(a.dek || a.content, 200); out.image = abs(origin, a.heroImage) || img;
    out.crumbs = [['News', '/news'], [a.title, path]]; kind = 'WebPage';
    out.article = { published: iso(a.publishedAt), modified: iso(a.updatedAt), section: a.category, tags: a.tags, author: a.author };
    const words = plain(a.content).split(' ').filter(Boolean).length;
    out.schema.push({ '@type': 'NewsArticle', '@id': out.canonical + '#article', mainEntityOfPage: out.canonical, headline: clip(a.title, 110), description: defDesc, image: [out.image], datePublished: iso(a.publishedAt), dateModified: iso(a.updatedAt || a.publishedAt),
      author: a.author ? { '@type': 'Person', name: a.author } : { '@id': origin + '/#station' }, publisher: { '@id': origin + '/#station' }, articleSection: a.category, keywords: (a.tags || []).join(', ') || undefined, wordCount: words, inLanguage: 'en-CA', isAccessibleForFree: true,
      speakable: { '@type': 'SpeakableSpecification', cssSelector: ['h1', '.article__dek'] } });
    out.body = `<article><h1>${esc(a.title)}</h1>${a.dek ? `<p>${esc(a.dek)}</p>` : ''}<p>${esc([a.category, a.author, a.publishedAt && new Date(a.publishedAt).toDateString()].filter(Boolean).join(' · '))}</p>${String(a.content || '').split(/\n{2,}/).map((p) => plain(p)).filter(Boolean).map((p) => `<p>${esc(p)}</p>`).join('')}</article>`;
  } else if (m.pages.find((p) => p.slug === path.slice(1)) && path !== '/') {
    const p = m.pages.find((x) => x.slug === path.slice(1));
    defTitle = p.title; defDesc = clip(p.description || p.title, 200); out.crumbs = [[p.title, path]];
    out.body = `<h1>${esc(p.title)}</h1><p>${esc(defDesc)}</p>`;
  } else if (path === '/' && m.pages.find((p) => p.slug === 'home')) {
    const p = m.pages.find((x) => x.slug === 'home');
    defTitle = seo.homeTitle || FALLBACK['/'][0]; defDesc = seo.description || p.description || FALLBACK['/'][1];
  } else if (FALLBACK[path]) {
    [defTitle, defDesc] = FALLBACK[path];
    if (path === '/') { defTitle = seo.homeTitle || `${site.tagline || 'Hometown Radio'} · St. Catharines / Niagara`; defDesc = seo.description || defDesc; }
    if (path === '/about-us') kind = 'AboutPage'; if (path === '/contact') kind = 'ContactPage';
    if (SECTION[path]) out.crumbs = [[SECTION[path], path]];
    if (path === '/contact') defDesc = `Contact ${station}: ${[site.address, site.phone].filter(Boolean).join(' · ')}. Email and message form.`;
    out.body = pageBody(path, { content, site, shows, hosts, arts: m.arts, station });
  } else {
    return notFound(out, station);
  }

  // overrides from Studio → SEO (by page), then defaults
  const o = seo.pages[path] || {};
  out.title = o.title || (path === '/' && seo.homeTitle ? seo.homeTitle : defTitle);
  out.fullTitle = path === '/' && !o.title ? `${station} — ${out.title}` : `${out.title}${seo.titleSuffix}`;
  out.description = clip(o.description || defDesc || seo.description || FALLBACK['/'][1], 300);
  if (o.image) out.image = abs(origin, o.image);
  if (o.canonical) out.canonical = abs(origin, o.canonical);
  out.noindex = !!o.noindex || !seo.indexing;

  // JSON-LD graph: station (entity) + website + this page + breadcrumbs (+ FAQ, lists)
  const org = seo.org;
  const addrStr = site.address || '';
  const m1 = /^(.*?),\s*([^,]+),\s*([A-Z]{2})\s+([A-Z]\d[A-Z]\s?\d[A-Z]\d)\s*$/i.exec(addrStr);
  const address = { '@type': 'PostalAddress', streetAddress: org.street || m1?.[1] || addrStr, addressLocality: org.city || m1?.[2] || 'St. Catharines', addressRegion: org.region || m1?.[3] || 'ON', postalCode: org.postal || m1?.[4] || '', addressCountry: org.country || 'CA' };
  const areas = (org.areaServed || 'St. Catharines, Thorold, Niagara Region').split(',').map((x) => x.trim()).filter(Boolean).map((n) => ({ '@type': 'AdministrativeArea', name: n }));
  const sameAs = [...new Set([...(org.sameAs || []), site.tuneInUrl].filter(Boolean))];
  const lat = org.lat !== '' ? org.lat : 43.1594, lng = org.lng !== '' ? org.lng : -79.2469;
  const stationNode = {
    '@type': ['RadioStation', 'LocalBusiness'], '@id': origin + '/#station', name: station, legalName: org.legalName || undefined, alternateName: [call, `${name}`, '1220 AM', 'Classic 1220'],
    slogan: site.tagline ? `${site.tagline}` : undefined, description: seo.description || FALLBACK['/'][1], url: origin + '/', logo: { '@type': 'ImageObject', url: abs(origin, site.logo || '/images/classic-new-logo.png') }, image: img,
    telephone: org.phone || site.phone || undefined, email: org.email || site.emails?.general || undefined, address,
    geo: { '@type': 'GeoCoordinates', latitude: lat, longitude: lng }, areaServed: areas, sameAs: sameAs.length ? sameAs : undefined, foundingDate: org.foundingDate || undefined, knowsLanguage: 'en-CA',
    broadcastFrequency: { '@type': 'BroadcastFrequencySpecification', broadcastFrequencyValue: '1220', broadcastSignalModulation: 'AM', broadcastFrequencyUnit: 'kHz' },
    parentOrganization: site.owner ? { '@type': 'Organization', name: String(site.owner).replace(/^A\s+/i, '').replace(/\s+radio station$/i, '') } : undefined,
    priceRange: 'Free', openingHoursSpecification: [{ '@type': 'OpeningHoursSpecification', dayOfWeek: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'], opens: '00:00', closes: '23:59' }],
    potentialAction: site.streamUrl ? { '@type': 'ListenAction', target: [{ '@type': 'EntryPoint', urlTemplate: origin + '/', actionPlatform: ['http://schema.org/DesktopWebPlatform', 'http://schema.org/MobileWebPlatform'] }], name: `Listen to ${station} live` } : undefined,
    contactPoint: [{ '@type': 'ContactPoint', contactType: 'customer service', telephone: org.phone || site.phone || undefined, email: org.email || site.emails?.general || undefined, areaServed: 'CA', availableLanguage: 'English' },
      ...(site.emails?.sales ? [{ '@type': 'ContactPoint', contactType: 'sales', email: site.emails.sales, availableLanguage: 'English' }] : []), ...(site.emails?.news ? [{ '@type': 'ContactPoint', contactType: 'news tips', email: site.emails.news, availableLanguage: 'English' }] : [])],
  };
  const graph = [stationNode,
    { '@type': 'WebSite', '@id': origin + '/#website', url: origin + '/', name: station, inLanguage: 'en-CA', publisher: { '@id': origin + '/#station' } },
    { '@type': kind, '@id': out.canonical + '#page', url: out.canonical, name: out.fullTitle, description: out.description, isPartOf: { '@id': origin + '/#website' }, about: { '@id': origin + '/#station' }, primaryImageOfPage: { '@type': 'ImageObject', url: out.image }, inLanguage: 'en-CA', ...(path === '/' || path.startsWith('/news/') || path.startsWith('/on-air/') ? { speakable: { '@type': 'SpeakableSpecification', cssSelector: ['h1', '.hero__lead', '.article__dek'] } } : {}) },
    ...out.schema];
  if (out.crumbs.length) graph.push({ '@type': 'BreadcrumbList', '@id': out.canonical + '#crumbs', itemListElement: [['Home', '/'], ...out.crumbs].map(([n, p], i) => ({ '@type': 'ListItem', position: i + 1, name: n, item: origin + (p === '/' ? '/' : p) })) });
  if (path === '/on-air') graph.push({ '@type': 'ItemList', name: 'Shows on ' + station, itemListElement: shows.map((s, i) => ({ '@type': 'ListItem', position: i + 1, url: `${origin}/on-air/${s.slug}`, name: s.name })) });
  if (path === '/hosts') graph.push({ '@type': 'ItemList', name: 'Hosts of ' + station, itemListElement: hosts.map((h, i) => ({ '@type': 'ListItem', position: i + 1, item: { '@type': 'Person', name: h.name, image: abs(origin, h.image), jobTitle: 'Radio host', worksFor: { '@id': origin + '/#station' }, ...(h.showSlug ? { url: `${origin}/on-air/${h.showSlug}` } : {}) } })) });
  if (path === '/news') graph.push({ '@type': 'ItemList', name: 'Latest news', itemListElement: m.arts.slice(0, 30).map((a, i) => ({ '@type': 'ListItem', position: i + 1, url: `${origin}/news/${a.slug}`, name: a.title })) });
  if (seo.faqs.length && (path === '/' || path === '/contact' || path === '/about-us' || path === '/advertise')) graph.push({ '@type': 'FAQPage', '@id': out.canonical + '#faq', mainEntity: seo.faqs.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })) });
  out.graph = graph;
  if (seo.faqs.length && ['/', '/about-us', '/contact', '/advertise'].includes(path)) out.body += `<section><h2>Frequently asked questions</h2>${seo.faqs.map((f) => `<h3>${esc(f.q)}</h3><p>${esc(f.a)}</p>`).join('')}</section>`;
  out.station = station;
  out.seo = seo;
  out.site = site;
  out.geo = { lat, lng, city: address.addressLocality, region: address.addressRegion };
  return out;
}

function notFound(out, station) {
  out.status = 404; out.noindex = true; out.title = 'Page not found'; out.fullTitle = `Page not found — ${station}`; out.description = 'This page does not exist.'; out.graph = []; out.body = '<h1>Page not found</h1><p><a href="/">Go to the home page</a></p>';
  return out;
}

function pageBody(path, { content, site, shows, hosts, arts, station }) {
  const li = (a) => `<ul>${a.join('')}</ul>`;
  const sh = (s) => `<li><a href="/on-air/${esc(s.slug)}">${esc(s.name)}</a>${s.host ? ` — ${esc(s.host)}` : ''}${s.time ? ` (${esc(s.time)})` : ''}${s.blurb ? `. ${esc(plain(s.blurb))}` : ''}</li>`;
  const nav = `<nav><a href="/">Home</a> · ${['/on-air', '/hosts', '/news', '/about-us', '/advertise', '/careers', '/contact'].map((p) => `<a href="${p}">${esc(SECTION[p])}</a>`).join(' · ')}</nav>`;
  const head = `<h1>${esc(FALLBACK[path]?.[0] === FALLBACK['/'][0] ? `${station} — ${site.tagline || 'Hometown Radio'}` : `${FALLBACK[path]?.[0]} — ${station}`)}</h1>`;
  const info = `<address>${esc(site.address || '')}${site.phone ? ` · ${esc(site.phone)}` : ''}</address>`;
  switch (path) {
    case '/': return `${head}<p>${esc(FALLBACK['/'][1])}</p>${nav}<h2>Shows</h2>${li(shows.map(sh))}<h2>Latest news</h2>${li(arts.slice(0, 10).map((a) => `<li><a href="/news/${esc(a.slug)}">${esc(a.title)}</a> — ${esc(plain(a.dek))}</li>`))}${info}`;
    case '/on-air': case '/schedule': return `${head}${li(shows.map(sh))}`;
    case '/hosts': return `${head}${li(hosts.map((h) => `<li>${esc(h.name)}${h.show ? ` — ${esc(h.show)}` : ''}</li>`))}`;
    case '/news': return `${head}${li(arts.map((a) => `<li><a href="/news/${esc(a.slug)}">${esc(a.title)}</a> — ${esc(plain(a.dek))}</li>`))}`;
    case '/about-us': return `${head}${(content.ABOUT_HISTORY || []).map((p) => `<p>${esc(plain(p))}</p>`).join('')}${li(rows(content.STORY).map((s) => `<li><strong>${esc(s.year)}</strong> ${esc(s.title)}. ${esc(plain(s.text))}</li>`))}${content.TRIBUTE?.name ? `<p>${esc(plain(content.TRIBUTE.name + ': ' + content.TRIBUTE.text))}</p>` : ''}`;
    case '/advertise': return `${head}${li(rows(content.AD_POINTS).map((p) => `<li><strong>${esc(p.title)}</strong> ${esc(plain(p.text))}</li>`))}<p><a href="/book-ad">Book an ad</a> · ${esc(site.emails?.sales || '')}</p>`;
    case '/careers': return `${head}${li(rows(content.CAREERS).map((p) => `<li><strong>${esc(p.title)}</strong> ${esc(plain(p.text))}</li>`))}`;
    case '/contact': return `${head}${info}<ul>${Object.entries(site.emails || {}).map(([k, v]) => `<li>${esc(k)}: ${esc(v)}</li>`).join('')}</ul>`;
    case '/privacy-policy': return `${head}${(Array.isArray(content.PRIVACY) ? content.PRIVACY : []).filter(Array.isArray).map(([t, x]) => `<h2>${esc(t)}</h2><p>${esc(plain(x))}</p>`).join('')}`;
    case '/traffic': return `${head}${li(rows(content.TRAFFIC).map((t) => `<li><a href="${esc(t.href)}" rel="noopener">${esc(t.title)}</a></li>`))}`;
    default: return head;
  }
}

/* ------------------------------------------------------------------ HTML tags for <head> and the page body */
export function headTags(d, origin) {
  const seo = d.seo || SEO_DEFAULTS, t = [];
  const meta = (n, c) => c && t.push(`<meta name="${n}" content="${esc(c)}" data-seo>`);
  const prop = (n, c) => c && t.push(`<meta property="${n}" content="${esc(c)}" data-seo>`);
  const robots = d.noindex ? 'noindex, nofollow' : 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1';
  meta('description', d.description);
  meta('keywords', seo.keywords);
  meta('robots', robots); meta('googlebot', robots);
  meta('theme-color', seo.themeColor);
  meta('application-name', d.station); meta('apple-mobile-web-app-title', d.station);
  meta('author', d.station);
  meta('format-detection', 'telephone=yes');
  t.push(`<link rel="canonical" href="${esc(d.canonical)}" data-seo>`);
  if (!d.noindex) t.push(`<link rel="alternate" hreflang="en-CA" href="${esc(d.canonical)}" data-seo>`, `<link rel="alternate" hreflang="x-default" href="${esc(d.canonical)}" data-seo>`);
  t.push(`<link rel="alternate" type="application/rss+xml" title="${esc((d.station || '') + ' news')}" href="${esc(origin + '/feed.xml')}" data-seo>`);
  t.push(`<link rel="alternate" type="text/plain" title="LLM guide" href="${esc(origin + '/llms.txt')}" data-seo>`);
  t.push(`<link rel="icon" href="${esc(abs(origin, d.site?.logo || '/images/classic-new-logo.png'))}" data-seo>`, `<link rel="apple-touch-icon" href="${esc(abs(origin, d.site?.logo || '/images/classic-new-logo.png'))}" data-seo>`);
  // social cards
  prop('og:type', d.type); prop('og:site_name', d.station); prop('og:locale', seo.locale); prop('og:url', d.canonical);
  prop('og:title', d.fullTitle); prop('og:description', d.description); prop('og:image', d.image); prop('og:image:alt', d.station);
  if (d.article) { prop('article:published_time', d.article.published); prop('article:modified_time', d.article.modified); prop('article:section', d.article.section); prop('article:author', d.article.author); for (const x of d.article.tags || []) prop('article:tag', x); }
  meta('twitter:card', 'summary_large_image'); meta('twitter:title', d.fullTitle); meta('twitter:description', d.description); meta('twitter:image', d.image);
  if (seo.twitter) { meta('twitter:site', seo.twitter); meta('twitter:creator', seo.twitter); }
  // local / geo
  if (d.geo) { meta('geo.region', `CA-${d.geo.region}`); meta('geo.placename', d.geo.city); meta('geo.position', `${d.geo.lat};${d.geo.lng}`); meta('ICBM', `${d.geo.lat}, ${d.geo.lng}`); }
  const v = seo.verification || {};
  meta('google-site-verification', v.google); meta('msvalidate.01', v.bing); meta('yandex-verification', v.yandex); meta('facebook-domain-verification', v.facebook); meta('p:domain_verify', v.pinterest);
  if (d.graph?.length) t.push(jsonLd({ '@context': 'https://schema.org', '@graph': d.graph }));
  if (seo.customCss.trim()) t.push(`<style id="c1220-custom-css" data-seo>${seo.customCss}</style>`);
  if (seo.headScripts.trim()) t.push(`<!--seo:head-->${seo.headScripts}<!--/seo:head-->`);
  return t.join('\n    ');
}
export const bodyScriptsHtml = (d) => (d.seo?.bodyScripts?.trim() ? `<!--seo:body-->${d.seo.bodyScripts}<!--/seo:body-->` : '');

const BOT = /bot|crawl|spider|slurp|facebookexternalhit|embedly|preview|whatsapp|telegram|discord|slack|linkedin|pinterest|twitter|skype|vkshare|bing|yahoo|duckduck|baidu|yandex|apple|gpt|claude|anthropic|perplexity|cohere|ccbot|bytespider|amazonbot|meta-external|lighthouse|headless/i;
export const isBot = (ua) => BOT.test(ua || '');

/** Turns the built index.html into the page for this address. */
export async function renderPage(html, pathname, req) {
  const seo = await loadSeo();
  const origin = originOf(req, seo);
  const d = await describe(pathname, origin);
  const bot = isBot(req.headers['user-agent']);
  let out = html
    .replace(/<title>[\s\S]*?<\/title>/i, '')
    .replace(/<meta\s+name=["']description["'][^>]*>/i, '')
    .replace(/<html([^>]*)>/i, (all, a) => (/lang=/.test(a) ? all : `<html lang="en-CA"${a}>`).replace(/lang="en"/, 'lang="en-CA"'));
  const head = `<title data-seo>${esc(d.fullTitle)}</title>\n    ${headTags(d, origin)}`;
  out = out.replace('</head>', `    ${head}\n  </head>`);
  const fallback = d.body ? `<div class="seo-fallback" data-seo-static>${d.body}</div>` : '';
  out = out.replace(/<div id="root">\s*<\/div>/, `<div id="root">${bot ? fallback : ''}</div>${!bot && fallback ? `<noscript>${fallback}</noscript>` : ''}`);
  out = out.replace('</body>', `${bodyScriptsHtml(d)}\n  </body>`);
  return { html: out, status: d.status, bot };
}

/** What the browser needs to refresh the tags without reloading: the same <head> tags, rendered by the same code. */
export async function clientPayload(pathname, origin) {
  const d = await describe(pathname, origin);
  return { version, status: d.status, title: d.fullTitle, head: headTags(d, origin), body: bodyScriptsHtml(d) };
}

/* ------------------------------------------------------------------ robots.txt, sitemap.xml, feed.xml, llms.txt */
export const AI_BOTS = ['GPTBot', 'ChatGPT-User', 'OAI-SearchBot', 'ClaudeBot', 'Claude-User', 'Claude-SearchBot', 'anthropic-ai', 'PerplexityBot', 'Perplexity-User', 'Google-Extended', 'Applebot-Extended', 'Amazonbot', 'CCBot', 'cohere-ai', 'Meta-ExternalAgent', 'Bytespider', 'DuckAssistBot', 'MistralAI-User'];

export async function robotsTxt(req) {
  const seo = await loadSeo(); const origin = originOf(req, seo);
  if (!seo.indexing) return 'User-agent: *\nDisallow: /\n';
  const hide = ['/admin', '/api/', '/__pb'].map((p) => `Disallow: ${p}`).join('\n');
  const ai = AI_BOTS.map((b) => `User-agent: ${b}\n${seo.aiCrawlers ? `Allow: /\n${hide}` : 'Disallow: /'}\n`).join('\n');
  return `# ${origin}\nUser-agent: *\nAllow: /\n${hide}\n\n${ai}\n${seo.robotsExtra ? seo.robotsExtra.trim() + '\n\n' : ''}Sitemap: ${origin}/sitemap.xml\n`;
}

export async function sitemapXml(req) {
  const m = await model(); const origin = originOf(req, m.seo);
  const shows = [...rows(m.content.SHOWS?.weekdays), ...rows(m.content.SHOWS?.weekends)].map((s) => ({ ...s, slug: slugOf(s.slug || s.name) }));
  const latest = m.arts[0]?.updatedAt || m.arts[0]?.publishedAt;
  const urls = [];
  const add = (p, mod, img, prio) => { if (m.seo.pages[p]?.noindex) return; urls.push({ loc: origin + (p === '/' ? '/' : p), mod: iso(mod), img: img ? abs(origin, img) : '', prio }); };
  for (const p of STATIC_PATHS) if (!(p === '/' && false)) add(p, p === '/news' ? latest : undefined, p === '/' ? m.seo.image || m.content.SITE?.logo : '', p === '/' ? '1.0' : '0.7');
  for (const s of shows) add('/on-air/' + s.slug, undefined, s.image, '0.6');
  for (const a of m.arts) add('/news/' + a.slug, a.updatedAt || a.publishedAt, a.heroImage, '0.8');
  for (const p of m.pages) if (p.slug !== 'home' && !STATIC_PATHS.includes('/' + p.slug)) add('/' + p.slug, p.updatedAt, '', '0.6');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n${urls.map((u) => `<url><loc>${esc(u.loc)}</loc>${u.mod ? `<lastmod>${u.mod}</lastmod>` : ''}<priority>${u.prio}</priority>${u.img ? `<image:image><image:loc>${esc(u.img)}</image:loc></image:image>` : ''}</url>`).join('\n')}\n</urlset>\n`;
}

export async function feedXml(req) {
  const m = await model(); const origin = originOf(req, m.seo); const site = m.content.SITE || {}; const station = `${site.name || 'Classic 1220 AM'} ${site.callSign || 'CFAJ'}`.trim();
  const items = m.arts.slice(0, 30).map((a) => `<item><title>${esc(a.title)}</title><link>${esc(origin + '/news/' + a.slug)}</link><guid isPermaLink="true">${esc(origin + '/news/' + a.slug)}</guid><pubDate>${new Date(a.publishedAt).toUTCString()}</pubDate><category>${esc(a.category)}</category><description>${esc(clip(a.dek, 400))}</description>${a.heroImage ? `<enclosure url="${esc(abs(origin, a.heroImage))}" type="image/jpeg" length="0"/>` : ''}</item>`).join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom"><channel><title>${esc(station)} — News</title><link>${esc(origin)}/news</link><description>${esc(FALLBACK['/news'][1])}</description><language>en-ca</language><atom:link href="${esc(origin)}/feed.xml" rel="self" type="application/rss+xml"/>\n${items}\n</channel></rss>\n`;
}

/** /llms.txt — a short, honest fact sheet and map of the site for AI assistants (Markdown, per llmstxt.org). */
export async function llmsTxt(req, full = false) {
  const m = await model(); const { seo, content } = m; const origin = originOf(req, seo); const site = content.SITE || {};
  const station = `${site.name || 'Classic 1220 AM'} ${site.callSign || 'CFAJ'}`.trim();
  const shows = [...rows(content.SHOWS?.weekdays), ...rows(content.SHOWS?.weekends)].map((s) => ({ ...s, slug: slugOf(s.slug || s.name) }));
  const L = [`# ${station}`, '', `> ${seo.description || FALLBACK['/'][1]}`, ''];
  if (seo.aiSummary.trim()) L.push(seo.aiSummary.trim(), '');
  L.push('## Facts', '', `- Station: ${station}, 1220 kHz AM, ${site.tagline || 'Hometown Radio'}`, `- Location: ${site.address || 'St. Catharines, Ontario, Canada'}`, `- Coverage: ${seo.org.areaServed || 'St. Catharines, Thorold and the Niagara Region'}`, ...(site.phone ? [`- Phone: ${site.phone}`] : []), ...(site.emails?.general ? [`- Email: ${site.emails.general}`] : []), ...(site.owner ? [`- Owner: ${site.owner}`] : []), `- Format: classic hits of the 60s, 70s and 80s, local news, traffic and community programming`, `- Listen live: ${origin}/ (web player) · ${site.tuneInUrl || ''}`.trim(), '');
  L.push('## Pages', '', ...STATIC_PATHS.filter((p) => p !== '/').map((p) => `- [${SECTION[p]}](${origin}${p}): ${FALLBACK[p][1]}`), '');
  if (shows.length) L.push('## Shows', '', ...shows.map((s) => `- [${s.name}](${origin}/on-air/${s.slug}): ${[s.host && `hosted by ${s.host}`, s.time].filter(Boolean).join(', ')}. ${clip(s.blurb || s.bio, 200)}`), '');
  if (m.arts.length) L.push('## Latest news', '', ...m.arts.slice(0, full ? 100 : 15).map((a) => `- [${a.title}](${origin}/news/${a.slug}): ${clip(a.dek, 200)}`), '');
  if (seo.faqs.length) L.push('## Frequently asked questions', '', ...seo.faqs.flatMap((f) => [`**${f.q}**`, f.a, '']));
  L.push('## Machine-readable', '', `- Sitemap: ${origin}/sitemap.xml`, `- News feed (RSS): ${origin}/feed.xml`, '');
  return L.join('\n');
}
