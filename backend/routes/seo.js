// SEO: public tags for the site (live), crawler files, and the Studio settings.
import { logActivity } from '../lib/db.js';
import { ok, send, readJson } from '../lib/http.js';
import { adminGuard } from '../lib/guard.js';
import * as seo from '../lib/seo.js';

export function seoRoutes(r) {
  const { get, put } = adminGuard(r);
  const clients = new Set();
  seo.onSeoChange((v) => { for (const res of clients) res.write(`event: seo\ndata: ${v}\n\n`); });

  // the tags for one page, rendered by the same code the server uses for the first load
  r.get('/api/seo', async (c) => {
    const origin = seo.originOf(c.req, await seo.loadSeo());
    send(c.res, 200, await seo.clientPayload(c.query.get('path') || '/', c.query.get('origin')?.match(/^https?:\/\/[A-Za-z0-9.\-:]+$/) ? c.query.get('origin') : origin), { 'Cache-Control': 'no-cache' });
  });
  // pushes "something changed" to open pages the moment Studio saves
  r.get('/api/seo/live', (c) => {
    if (clients.size > 1000) return send(c.res, 503, { error: 'Busy' });
    c.res.writeHead(200, { 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-cache, no-transform', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' });
    c.res.write(`retry: 3000\nevent: seo\ndata: ${seo.seoVersion()}\n\n`);
    clients.add(c.res);
    const beat = setInterval(() => c.res.write(': ping\n\n'), 25000);
    c.req.on('close', () => { clearInterval(beat); clients.delete(c.res); });
  });

  get('/api/admin/seo', async (c) => ok(c.res, { seo: await seo.loadSeo(), defaults: seo.SEO_DEFAULTS, paths: seo.STATIC_PATHS, aiBots: seo.AI_BOTS }));
  put('/api/admin/seo', async (c) => { const s = await seo.saveSeo(await readJson(c.req)); await logActivity(c.admin.email, 'saved SEO settings', ''); ok(c.res, { seo: s }); }, 'admin');
  get('/api/admin/seo/preview', async (c) => {
    const origin = seo.originOf(c.req, await seo.loadSeo());
    const d = await seo.describe(c.query.get('path') || '/', origin);
    ok(c.res, { title: d.fullTitle, description: d.description, canonical: d.canonical, image: d.image, noindex: d.noindex, status: d.status, schema: d.graph || [] });
  });
}
