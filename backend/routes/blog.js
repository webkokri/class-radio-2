// News articles (public + editor) and the AI blog.
import { logActivity, setSetting, delSetting } from '../lib/db.js';
import { ok, fail, send, readJson, str } from '../lib/http.js';
import { adminGuard } from '../lib/guard.js';
import * as articles from '../lib/articles.js';
import * as autoblog from '../lib/autoblog.js';

export function blogRoutes(r) {
  const { get, post, put, del } = adminGuard(r);
  const log = (c, action, target) => logActivity(c.admin.email, action, target);
  const cache = { 'Cache-Control': 'no-cache' };

  r.get('/api/articles', async (c) => {
    const limit = Math.min(Number(c.query.get('limit')) || 60, 200);
    send(c.res, 200, { articles: await articles.listPublished({ category: c.query.get('category'), limit, exclude: c.query.get('exclude') }) }, cache);
  });
  r.get('/api/articles/:slug', async (c) => {
    const article = await articles.getPublished(c.params.slug);
    if (!article) return fail(c.res, 404, 'Article not found');
    send(c.res, 200, { article, related: await articles.listPublished({ category: article.category, limit: 3, exclude: article.slug }) }, cache);
  });
  // a real cron job can call this so posts keep coming when the Node process was asleep
  const cron = async (c) => {
    const k = process.env.CRON_KEY;
    if (!k || c.query.get('key') !== k) return fail(c.res, 404, 'Not found');
    ok(c.res, await autoblog.tick());
  };
  r.get('/api/cron/autoblog', cron);

  get('/api/admin/articles', async (c) => ok(c.res, { articles: await articles.adminList() }));
  get('/api/admin/articles/:id', async (c) => { const a = await articles.adminGet(c.params.id); a ? ok(c.res, { article: a }) : fail(c.res, 404, 'Not found'); });
  post('/api/admin/articles', async (c) => {
    const b = await readJson(c.req); if (!b.author) b.author = c.admin.name;
    const id = await articles.adminSave(b); await log(c, `created article (${b.status === 'published' ? 'published' : 'draft'})`, b.title);
    ok(c.res, { article: await articles.adminGet(id) });
  });
  put('/api/admin/articles/:id', async (c) => {
    const b = await readJson(c.req); await articles.adminSave(b, c.params.id); await log(c, 'updated article', b.title);
    ok(c.res, { article: await articles.adminGet(c.params.id) });
  });
  post('/api/admin/articles/:id/status', async (c) => {
    const s = (await readJson(c.req)).status === 'published' ? 'published' : 'draft';
    await articles.setStatus(c.params.id, s); const a = await articles.adminGet(c.params.id);
    await log(c, s === 'published' ? 'published article' : 'unpublished article', a?.title); ok(c.res, { article: a });
  });
  del('/api/admin/articles/:id', async (c) => { const a = await articles.adminGet(c.params.id); await articles.adminDelete(c.params.id); await log(c, 'deleted article', a?.title); ok(c.res); });

  /* ---------- AI blog (administrators only) ---------- */
  get('/api/admin/autoblog', async (c) => ok(c.res, await autoblog.status()), 'admin');
  put('/api/admin/autoblog', async (c) => {
    const s = await autoblog.saveSettings(await readJson(c.req));
    if (s.enabled && !(await autoblog.getApiKey(s.provider))) { await autoblog.saveSettings({ ...s, enabled: false }); return fail(c.res, 400, `Add your ${s.provider === 'claude' ? 'Anthropic' : 'Gemini'} API key before turning the AI blog on.`); }
    if (s.enabled && !s.topics.some((t) => t.enabled)) { await autoblog.saveSettings({ ...s, enabled: false }); return fail(c.res, 400, 'Add at least one topic before turning the AI blog on.'); }
    await log(c, s.enabled ? 'AI blog settings saved (on)' : 'AI blog settings saved (off)', `${s.postsPerDay}/day`); ok(c.res, await autoblog.status());
  }, 'admin');
  put('/api/admin/autoblog/key', async (c) => {
    const b = await readJson(c.req); const provider = ['claude', 'pexels'].includes(b.provider) ? b.provider : 'gemini'; const k = str(b.apiKey, 300);
    if (provider === 'pexels' && !/^[A-Za-z0-9]{20,}$/.test(k)) return fail(c.res, 400, 'That does not look like a Pexels API key.');
    if (provider === 'claude' && !/^sk-ant-/.test(k)) return fail(c.res, 400, 'That does not look like an Anthropic API key (it starts with sk-ant-).');
    if (provider === 'gemini' && !/^(AIza[\w-]{20,}|AQ\.[\w.-]{20,})$/.test(k)) return fail(c.res, 400, 'That does not look like a Gemini API key (it starts with AIza or AQ.).');
    await setSetting(autoblog.keySettingName(provider), k);
    if (provider === 'gemini') await autoblog.ensureGeminiModel(k);
    await log(c, `saved the ${provider} API key`, ''); ok(c.res, await autoblog.status());
  }, 'admin');
  del('/api/admin/autoblog/key', async (c) => {
    const provider = ['claude', 'pexels'].includes(c.query.get('provider')) ? c.query.get('provider') : 'gemini';
    await delSetting(autoblog.keySettingName(provider));
    const cur = await autoblog.loadSettings();
    if (cur.provider === provider) await autoblog.saveSettings({ ...cur, enabled: false });
    await log(c, `removed the ${provider} API key`, ''); ok(c.res, await autoblog.status());
  }, 'admin');
  get('/api/admin/autoblog/models', async (c) => { try { ok(c.res, { models: await autoblog.listGeminiModels(), imageModels: await autoblog.listGeminiModels(undefined, 'image') }); } catch (e) { send(c.res, 200, { error: e.message, models: [] }); } }, 'admin');
  post('/api/admin/autoblog/test-image', async (c) => ok(c.res, { result: await autoblog.testImage() }), 'admin');
  post('/api/admin/autoblog/run', async (c) => {
    const b = await readJson(c.req);
    try { const result = await autoblog.generateOne({ source: 'manual', topicId: b.topicId }); await log(c, 'AI blog wrote an article', result.title); ok(c.res, { result }); }
    catch (e) { send(c.res, 200, { error: e.message }); }
  }, 'admin');
}
