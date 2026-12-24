import { useEffect, useState } from 'react';
import { adminApi } from './adminApi.js';
import { Badge, Page, Status, useLoad, useToast } from './ui.jsx';

const Field = ({ label, hint, children }) => (
  <div className="ad-fieldrow"><label>{label}</label>{children}{hint && <small className="ad-muted" style={{ display: 'block', marginTop: 4 }}>{hint}</small>}</div>
);
const TABS = [['basics', 'Basics'], ['pages', 'Page by page'], ['local', 'Local & social'], ['answers', 'Answers & AI'], ['code', 'Scripts & CSS'], ['robots', 'Search engines']];

function Preview({ path }) {
  const p = useLoad(() => adminApi.get(`/seo/preview?path=${encodeURIComponent(path)}`), [path]);
  const d = p.data;
  return (
    <section className="ad-panel">
      <div className="ad-panelhead"><h2>How {path} looks in search</h2>{d && <Badge kind={d.noindex ? 'warn' : 'ok'}>{d.noindex ? 'hidden from search' : 'indexable'}</Badge>}</div>
      <Status state={p} />
      {d && <div style={{ background: '#fff', color: '#202124', padding: 16, borderRadius: 8, maxWidth: 640 }}>
        <div style={{ fontSize: 12, color: '#4d5156' }}>{d.canonical}</div>
        <div style={{ fontSize: 20, color: '#1a0dab', margin: '2px 0' }}>{d.title}</div>
        <div style={{ fontSize: 14, color: '#4d5156' }}>{d.description}</div>
      </div>}
      {d && <details style={{ marginTop: 12 }}><summary className="ad-muted">Structured data (JSON-LD) sent to Google and AI</summary><pre className="ad-muted" style={{ whiteSpace: 'pre-wrap', maxHeight: 280, overflow: 'auto', fontSize: 11 }}>{JSON.stringify(d.schema, null, 1)}</pre></details>}
    </section>
  );
}

export default function Seo({ admin }) {
  const s = useLoad(() => adminApi.get('/seo'));
  const toast = useToast();
  const [f, setF] = useState(null);
  const [tab, setTab] = useState('basics');
  const [busy, setBusy] = useState(false);
  const [pv, setPv] = useState('/');
  const [version, setVersion] = useState(0);
  const can = admin.role === 'admin';
  useEffect(() => { if (s.data) setF(s.data.seo); }, [s.data]);
  if (!f) return <Page title="SEO & discovery"><Status state={s} /></Page>;
  const set = (k, v) => setF((x) => ({ ...x, [k]: v }));
  const sub = (g, k, v) => setF((x) => ({ ...x, [g]: { ...x[g], [k]: v } }));
  const page = (p) => f.pages[p] || {};
  const setPage = (p, k, v) => setF((x) => ({ ...x, pages: { ...x.pages, [p]: { ...x.pages[p], [k]: v } } }));
  const save = async () => {
    setBusy(true);
    try { const r = await adminApi.put('/seo', f); setF(r.seo); setVersion((n) => n + 1); toast('Saved — the website is updated now'); } catch (e) { toast(e.message, 'error'); }
    setBusy(false);
  };
  const paths = [...new Set([...s.data.paths, ...Object.keys(f.pages)])];
  const inp = (v, on, ph, props = {}) => <input className="ad-input" value={v ?? ''} onChange={(e) => on(e.target.value)} placeholder={ph} disabled={!can} {...props} />;
  const area = (v, on, rows = 4, ph, mono) => <textarea className="ad-input" rows={rows} value={v ?? ''} onChange={(e) => on(e.target.value)} placeholder={ph} disabled={!can} spellCheck={!mono} style={mono ? { fontFamily: 'ui-monospace,monospace', fontSize: 12 } : undefined} />;
  const yes = (k, label) => <label className="ad-check"><input type="checkbox" checked={!!f[k]} onChange={(e) => set(k, e.target.checked)} disabled={!can} /> {label}</label>;
  return (
    <Page title="SEO & discovery" sub="Titles, descriptions, social cards, structured data, answers for AI, custom scripts and CSS. Saving updates the live website instantly, including pages people already have open."
      actions={can ? <button className="ad-btn" disabled={busy} onClick={save}>{busy ? 'Saving…' : 'Save changes'}</button> : <Badge kind="muted">view only — administrators can edit</Badge>}>
      <div className="ad-rowbtns" style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 16 }}>
        {TABS.map(([k, l]) => <button key={k} className={`ad-btn sm ${tab === k ? '' : 'ghost'}`} style={{ width: 'auto', padding: '0 12px' }} onClick={() => setTab(k)}>{l}</button>)}
      </div>

      {tab === 'basics' && <section className="ad-panel">
        <Field label="Website address" hint="The main address people use, e.g. https://classic1220.ca. Used for canonical links, the sitemap and social cards. Leave empty to use whatever address the visitor is on.">{inp(f.siteUrl, (v) => set('siteUrl', v), 'https://classic1220.ca')}</Field>
        <Field label="Home page title" hint="Shown in Google and the browser tab. Aim for under 60 characters.">{inp(f.homeTitle, (v) => set('homeTitle', v), 'Hometown Radio · St. Catharines / Niagara')}</Field>
        <Field label="Added after every other page's title" hint="Example result: “News — Classic 1220 AM CFAJ”">{inp(f.titleSuffix, (v) => set('titleSuffix', v))}</Field>
        <Field label="Site description" hint="1–2 sentences (120–160 characters) shown under the title in search results.">{area(f.description, (v) => set('description', v), 3)}</Field>
        <Field label="Keywords (optional)" hint="Comma separated. Search engines mostly ignore these.">{inp(f.keywords, (v) => set('keywords', v), 'classic hits, Niagara radio, St. Catharines')}</Field>
        <Field label="Default share picture" hint="Shown when the site is shared on Facebook, X, WhatsApp, LinkedIn … Use a 1200×630 image, e.g. /uploads/share.jpg">{inp(f.image, (v) => set('image', v), '/images/classic-new-logo.png')}</Field>
        <Field label="Search verification">
          <div className="ad-grid4">{['google', 'bing', 'yandex', 'facebook'].map((k) => <div key={k}>{inp(f.verification[k], (v) => sub('verification', k, v), k[0].toUpperCase() + k.slice(1) + ' code')}</div>)}</div>
        </Field>
      </section>}

      {tab === 'pages' && <>
        <section className="ad-panel">
          <p className="ad-muted">Leave a box empty to use the automatic text. News articles and shows take their title, summary and picture from the article or show itself; write a page address here (for example <code>/news/my-story</code>) to override one.</p>
          {can && <p><button className="ad-btn sm ghost" onClick={() => { const p = window.prompt('Page address, e.g. /news/my-story'); if (p) setPage('/' + p.replace(/^\/+/, ''), 'title', ' '); }}>Add another page address</button></p>}
          {paths.map((p) => (
            <details key={p} className="ad-card" style={{ marginBottom: 8 }} open={!!f.pages[p] && p !== '/' ? true : undefined}>
              <summary style={{ cursor: 'pointer', padding: '8px 4px' }}><strong>{p}</strong> {page(p).noindex && <Badge kind="warn">hidden</Badge>} {(page(p).title || page(p).description) && <Badge kind="ok">custom</Badge>} <button className="ad-btn sm ghost" style={{ float: 'right' }} onClick={(e) => { e.preventDefault(); setPv(p); }}>Preview</button></summary>
              <Field label="Title">{inp(page(p).title?.trim() ? page(p).title : '', (v) => setPage(p, 'title', v), 'Automatic')}</Field>
              <Field label="Description">{area(page(p).description, (v) => setPage(p, 'description', v), 2, 'Automatic')}</Field>
              <div className="ad-grid4" style={{ gridTemplateColumns: '1fr 1fr' }}>
                <Field label="Share picture">{inp(page(p).image, (v) => setPage(p, 'image', v), 'Automatic')}</Field>
                <Field label="Canonical address">{inp(page(p).canonical, (v) => setPage(p, 'canonical', v), 'Automatic')}</Field>
              </div>
              <label className="ad-check"><input type="checkbox" checked={!!page(p).noindex} onChange={(e) => setPage(p, 'noindex', e.target.checked)} disabled={!can} /> Hide this page from search engines</label>
            </details>
          ))}
        </section>
        <Preview path={pv} key={`${pv}-${version}`} />
      </>}

      {tab === 'local' && <section className="ad-panel">
        <h2>Business details (for Google Maps, local search and AI answers)</h2>
        <p className="ad-muted">Name, phone, address and emails come from Site content → Station details. Anything you fill in here overrides them for search engines only.</p>
        <div className="ad-grid4" style={{ gridTemplateColumns: '1fr 1fr' }}>
          <Field label="Legal name">{inp(f.org.legalName, (v) => sub('org', 'legalName', v))}</Field>
          <Field label="Phone">{inp(f.org.phone, (v) => sub('org', 'phone', v), '905-684-6765')}</Field>
          <Field label="Public email">{inp(f.org.email, (v) => sub('org', 'email', v))}</Field>
          <Field label="Founded">{inp(f.org.foundingDate, (v) => sub('org', 'foundingDate', v), '1967')}</Field>
          <Field label="Street">{inp(f.org.street, (v) => sub('org', 'street', v), '20 Lake St.')}</Field>
          <Field label="City">{inp(f.org.city, (v) => sub('org', 'city', v), 'St. Catharines')}</Field>
          <Field label="Province">{inp(f.org.region, (v) => sub('org', 'region', v), 'ON')}</Field>
          <Field label="Postal code">{inp(f.org.postal, (v) => sub('org', 'postal', v), 'L2R 5W8')}</Field>
          <Field label="Latitude">{inp(f.org.lat, (v) => sub('org', 'lat', v), '43.1594')}</Field>
          <Field label="Longitude">{inp(f.org.lng, (v) => sub('org', 'lng', v), '-79.2469')}</Field>
        </div>
        <Field label="Areas you serve" hint="Comma separated.">{inp(f.org.areaServed, (v) => sub('org', 'areaServed', v), 'St. Catharines, Thorold, Niagara Region')}</Field>
        <Field label="Your pages elsewhere (one per line)" hint="Facebook, X, Instagram, YouTube, TuneIn, Wikipedia … helps Google and AI connect them to the station.">{area((f.org.sameAs || []).join('\n'), (v) => sub('org', 'sameAs', v.split('\n')), 4, 'https://www.facebook.com/…')}</Field>
        <Field label="X (Twitter) handle">{inp(f.twitter, (v) => set('twitter', v), '@classic1220')}</Field>
      </section>}

      {tab === 'answers' && <>
        <section className="ad-panel">
          <div className="ad-panelhead"><h2>Questions &amp; answers</h2>{can && <button className="ad-btn sm" onClick={() => set('faqs', [...f.faqs, { q: '', a: '' }])}>Add question</button>}</div>
          <p className="ad-muted">Short, factual answers to what listeners really ask (“What frequency is Classic 1220?”, “How do I advertise?”). They appear on the home, About, Contact and Advertise pages as structured data, so Google, voice assistants and AI tools can quote them.</p>
          {f.faqs.map((q, i) => (
            <div key={i} className="ad-card" style={{ padding: 12, marginBottom: 8 }}>
              {inp(q.q, (v) => set('faqs', f.faqs.map((x, j) => (j === i ? { ...x, q: v } : x))), 'Question')}
              <div style={{ height: 6 }} />
              {area(q.a, (v) => set('faqs', f.faqs.map((x, j) => (j === i ? { ...x, a: v } : x))), 3, 'Answer (1–3 sentences)')}
              {can && <button className="ad-btn sm ghost danger" style={{ marginTop: 6 }} onClick={() => set('faqs', f.faqs.filter((_, j) => j !== i))}>Remove</button>}
            </div>
          ))}
          {!f.faqs.length && <p className="ad-muted">No questions yet.</p>}
        </section>
        <section className="ad-panel">
          <h2>Fact sheet for AI assistants</h2>
          <p className="ad-muted">Published at <code>/llms.txt</code> together with your pages, shows and latest news, so ChatGPT, Claude, Perplexity and Google AI describe the station correctly. Write it plainly: who you are, who you serve, what you play, how to listen and contact you.</p>
          {area(f.aiSummary, (v) => set('aiSummary', v), 8, 'Classic 1220 AM CFAJ is a community radio station in St. Catharines, Ontario …')}
        </section>
      </>}

      {tab === 'code' && <>
        {!can && <p className="ad-error">Only administrators can change scripts and CSS.</p>}
        <section className="ad-panel">
          <h2>Custom CSS</h2><p className="ad-muted">Applied to the whole website the moment you save.</p>
          {area(f.customCss, (v) => set('customCss', v), 10, '.hero__title { letter-spacing: .02em; }', true)}
        </section>
        <section className="ad-panel">
          <h2>Scripts in the &lt;head&gt;</h2><p className="ad-muted">Google Analytics, Tag Manager, Meta Pixel, verification tags … paste the full snippet including the &lt;script&gt; tags. Changes run on pages already open, without a reload.</p>
          {area(f.headScripts, (v) => set('headScripts', v), 8, '<script async src="https://www.googletagmanager.com/gtag/js?id=G-XXXX"></script>', true)}
        </section>
        <section className="ad-panel">
          <h2>Scripts at the end of the page</h2><p className="ad-muted">For chat widgets and other tools that should load last.</p>
          {area(f.bodyScripts, (v) => set('bodyScripts', v), 6, '', true)}
          <p className="ad-muted">Only add code you trust: it runs for every visitor.</p>
        </section>
      </>}

      {tab === 'robots' && <section className="ad-panel">
        <div className="ad-row"><div>{yes('indexing', 'Let search engines list this website')}<div className="ad-muted">Turn this off only while the site is being built — it hides every page from Google and Bing.</div></div></div>
        <div className="ad-row"><div>{yes('aiCrawlers', 'Let AI assistants read the site')}<div className="ad-muted">Allows {s.data.aiBots.slice(0, 6).join(', ')} and others, so answers about the station can come from you. Turn off to block them.</div></div></div>
        <Field label="Extra robots.txt lines (advanced)">{area(f.robotsExtra, (v) => set('robotsExtra', v), 4, 'User-agent: SomeBot\nDisallow: /', true)}</Field>
        <p className="ad-muted">Generated automatically: <a href="/robots.txt" target="_blank" rel="noreferrer">robots.txt</a> · <a href="/sitemap.xml" target="_blank" rel="noreferrer">sitemap.xml</a> · <a href="/llms.txt" target="_blank" rel="noreferrer">llms.txt</a> · <a href="/feed.xml" target="_blank" rel="noreferrer">news feed</a>. The sitemap lists every page, show and published article by itself.</p>
      </section>}
    </Page>
  );
}
