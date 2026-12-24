// Classic 1220 Studio server: JSON API + admin API + uploads + the built React site, in one Node process.
// Settings come from process.env, filled from CLASSIC1220_ENV / ~/classic1220.env / ./.env (keep these OUTSIDE git).
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
for (const file of [process.env.CLASSIC1220_ENV, path.join(os.homedir(), 'classic1220.env'), path.join(here, '.env')].filter(Boolean)) {
  try {
    for (const line of fs.readFileSync(file, 'utf8').split('\n')) {
      const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
      if (m && !(m[1] in process.env)) process.env[m[1]] = m[2].replace(/^(["'])(.*)\1$/, '$2');
    }
    break;
  } catch { /* try next */ }
}
process.env.UPLOAD_DIR ||= path.join(here, 'uploads');
if ((process.env.APP_SECRET || '').length < 16) { console.error('Set APP_SECRET (16+ characters) in backend/.env'); process.exit(1); }

const { createRouter } = await import('./lib/router.js');
const { ensureSchema } = await import('./lib/db.js');
const { fail } = await import('./lib/http.js');
const { publicRoutes } = await import('./routes/public.js');
const { adminRoutes } = await import('./routes/admin.js');
const { radioRoutes } = await import('./routes/radio.js');
const { seedRadio } = await import('./lib/radio.js');
const { seedLibrary } = await import('./lib/library.js');
const { appRoutes } = await import('./routes/app.js');
const { seoRoutes } = await import('./routes/seo.js');
const seoLib = await import('./lib/seo.js');
const { blogRoutes } = await import('./routes/blog.js');
const { adsalesRoutes } = await import('./routes/adsales.js');
const { startAutoblog } = await import('./lib/autoblog.js');
const { seedProducts, cleanupOrders } = await import('./lib/adsales.js');
const { UPLOAD_DIR } = await import('./lib/media.js');

const router = createRouter();
publicRoutes(router);
adminRoutes(router);
radioRoutes(router);
blogRoutes(router);
adsalesRoutes(router);
appRoutes(router);
seoRoutes(router);
await ensureSchema();
await seedRadio();
await seedProducts();

const WEB = path.resolve(here, process.env.WEB_ROOT || '../dist');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.gif': 'image/gif', '.pdf': 'application/pdf', '.mp3': 'audio/mpeg', '.aac': 'audio/aac', '.m4a': 'audio/mp4', '.ogg': 'audio/ogg', '.wav': 'audio/wav', '.ico': 'image/x-icon', '.txt': 'text/plain' };

function sendFile(root, urlPath, req, res, cache = 300) {
  const file = path.join(root, path.normalize(urlPath));
  if (!file.startsWith(root + path.sep) || path.basename(file).startsWith('.') || !fs.existsSync(file) || !fs.statSync(file).isFile()) return false;
  const { size } = fs.statSync(file);
  const headers = { 'Content-Type': TYPES[path.extname(file).toLowerCase()] || 'application/octet-stream', 'Cache-Control': `public, max-age=${cache}`, 'Accept-Ranges': 'bytes' };
  // byte ranges let listeners seek in podcasts (Safari requires them to play audio at all)
  let status = 200; let range;
  const m = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || '');
  if (m && (m[1] || m[2])) {
    const start = m[1] ? Number(m[1]) : Math.max(0, size - Number(m[2]));
    const end = m[1] && m[2] ? Math.min(Number(m[2]), size - 1) : size - 1;
    if (start > end || start >= size) { res.writeHead(416, { 'Content-Range': `bytes */${size}` }); res.end(); return true; }
    status = 206; range = { start, end };
    headers['Content-Range'] = `bytes ${start}-${end}/${size}`;
  }
  headers['Content-Length'] = range ? range.end - range.start + 1 : size;
  res.writeHead(status, headers);
  if (req.method === 'HEAD') res.end(); else fs.createReadStream(file, range).pipe(res);
  return true;
}

await seedLibrary([WEB, path.resolve(here, '..', 'public')]).catch((e) => console.error('media library:', e.message));

const server = http.createServer(async (req, res) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  let pathname = '';
  try {
    const url = new URL(req.url, 'http://localhost');
    try { pathname = decodeURIComponent(url.pathname); } catch { return fail(res, 400, 'Bad request'); }
    if (pathname.startsWith('/api/')) {
      const m = router.match(req.method, pathname);
      if (!m) return fail(res, 404, 'Not found');
      res.setHeader('Cache-Control', 'no-store');
      res.setHeader('X-Robots-Tag', 'noindex, nofollow');   // keep the API out of search engines
      return await m.handler({ req, res, params: m.params, query: url.searchParams });
    }
    if (pathname.startsWith('/uploads/')) { if (sendFile(UPLOAD_DIR(), pathname.slice(9), req, res, 86400)) return; return fail(res, 404, 'Not found'); }
    const text = (type, body) => { res.writeHead(200, { 'Content-Type': type, 'Cache-Control': 'no-cache' }); res.end(req.method === 'HEAD' ? undefined : body); };
    if (req.method === 'GET' || req.method === 'HEAD') {
      if (pathname === '/robots.txt') return text('text/plain; charset=utf-8', await seoLib.robotsTxt(req));
      if (pathname === '/sitemap.xml') return text('application/xml; charset=utf-8', await seoLib.sitemapXml(req));
      if (pathname === '/feed.xml') return text('application/rss+xml; charset=utf-8', await seoLib.feedXml(req));
      if (pathname === '/llms.txt') return text('text/plain; charset=utf-8', await seoLib.llmsTxt(req));
      if (pathname === '/llms-full.txt') return text('text/plain; charset=utf-8', await seoLib.llmsTxt(req, true));
    }
    if (sendFile(WEB, pathname, req, res)) return;
    // single-page app fallback: the page's own title, tags and content are written into the HTML for every address
    if ((req.method === 'GET' || req.method === 'HEAD') && !path.extname(pathname)) {
      let html; try { html = fs.readFileSync(path.join(WEB, 'index.html'), 'utf8'); } catch { /* not built */ }
      if (html) {
        const page = await seoLib.renderPage(html, pathname, req);
        res.writeHead(page.status, { 'Content-Type': TYPES['.html'], 'Cache-Control': 'no-cache', Vary: 'User-Agent', ...(page.status === 404 ? { 'X-Robots-Tag': 'noindex' } : {}) });
        return res.end(req.method === 'HEAD' ? undefined : page.html);
      }
    }
    res.writeHead(404, { 'Content-Type': 'text/plain' }); res.end('Not found');
  } catch (e) {
    if (e.status) return fail(res, e.status, e.message);
    console.error('[error]', req.method, pathname, e);
    if (!res.headersSent) fail(res, 500, 'Something went wrong.');
  }
});

const port = parseInt(process.env.PORT, 10) || 4322;
server.listen(port, process.env.HOSTNAME || '0.0.0.0', () => {
  console.log(`Classic 1220 Studio listening on ${port}`);
  startAutoblog();
  setInterval(() => cleanupOrders().catch((e) => console.error('[ad cleanup]', e.message)), 60 * 60e3).unref();
});
