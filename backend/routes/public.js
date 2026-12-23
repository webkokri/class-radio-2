import { all, one, run, uuid, now, getContent, getSetting } from '../lib/db.js';
import { ok, fail, send, readJson, str, isEmail, clientIp } from '../lib/http.js';

export function publicRoutes(r) {
  // simple per-IP limit on the public forms
  const hits = new Map();
  const tooMany = (c) => {
    const k = clientIp(c.req); const t = Date.now();
    const h = hits.get(k);
    const next = h && t - h.t < 60e3 ? { n: h.n + 1, t: h.t } : { n: 1, t };
    if (hits.size > 5000) hits.clear();
    hits.set(k, next);
    if (next.n > 10) { fail(c.res, 429, 'Too many requests. Try again in a minute.'); return true; }
    return false;
  };

  r.get('/api/health', (c) => ok(c.res, { ok: true, time: now() }));

  // Published site content (draft versions never leave the admin).
  r.get('/api/content', async (c) => {
    const content = {};
    for (const row of await getContent()) { const v = JSON.parse(row.content_value); if (v !== null) content[row.content_key] = v; }
    const pages = (await all("SELECT slug FROM c1220_pages WHERE status = 'published'")).map((x) => x.slug);
    send(c.res, 200, { content, pages, occasionsOff: await getSetting('occasions_off', []) }, { 'Cache-Control': 'no-cache' });
  });

  // A published page from the page builder (drafts never leave the admin).
  r.get('/api/pages/:slug', async (c) => {
    const p = await one("SELECT slug, title, tree, settings FROM c1220_pages WHERE slug = ? AND status = 'published'", [c.params.slug]);
    if (!p) return fail(c.res, 404, 'Page not found');
    send(c.res, 200, { slug: p.slug, title: p.title, tree: JSON.parse(p.tree || '{"sections":[]}'), settings: JSON.parse(p.settings || '{}') }, { 'Cache-Control': 'no-cache' });
  });

  r.post('/api/newsletter', async (c) => {
    if (tooMany(c)) return;
    const b = await readJson(c.req); const email = str(b.email, 255).toLowerCase();
    if (!isEmail(email)) return fail(c.res, 400, 'Please enter a valid email address.');
    if (!(await one('SELECT id FROM c1220_newsletter WHERE email = ?', [email])))
      await run('INSERT INTO c1220_newsletter (id, email, source, created_at) VALUES (?, ?, ?, ?)', [uuid(), email, str(b.source, 60) || 'site', now()]);
    ok(c.res);
  });

  r.post('/api/contact', async (c) => {
    if (tooMany(c)) return;
    const b = await readJson(c.req);
    const name = str(b.name, 200), email = str(b.email, 255), message = str(b.message, 5000);
    if (!name || !isEmail(email) || !message) return fail(c.res, 400, 'Name, a valid email and a message are required.');
    await run('INSERT INTO c1220_contact_messages (id, name, email, topic, message, created_at) VALUES (?, ?, ?, ?, ?, ?)', [uuid(), name, email, str(b.topic, 100) || 'General', message, now()]);
    ok(c.res);
  });
}
