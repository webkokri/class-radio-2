import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { adminApi, fmtDate } from './adminApi.js';
import { Badge, confirmAction, Empty, Page, Status, useLoad, useToast, useUnsavedWarning } from './ui.jsx';
import MediaPicker from './MediaPicker.jsx';
import Markdown from '../components/Markdown.jsx';

const CATEGORIES = ['Local', 'Music', 'Community', 'Events', 'Entertainment', 'Health'];

/* ============================== Articles ============================== */
export function Articles() {
  const s = useLoad(() => adminApi.get('/articles'));
  const toast = useToast();
  const [q, setQ] = useState('');
  const list = (s.data?.articles || []).filter((a) => `${a.title} ${a.category}`.toLowerCase().includes(q.toLowerCase()));
  const toggle = async (a) => { await adminApi.post(`/articles/${a.id}/status`, { status: a.status === 'published' ? 'draft' : 'published' }); toast(a.status === 'published' ? 'Unpublished' : 'Published'); s.reload(); };
  const remove = async (a) => { if (!confirmAction(`Delete “${a.title}”? This cannot be undone.`)) return; await adminApi.del(`/articles/${a.id}`); toast('Article deleted'); s.reload(); };
  return (
    <Page title="Articles" sub="News and blog stories. Published articles appear on the website under News." actions={<Link className="ad-btn ad-primary" to="/admin/articles/new">+ New</Link>}>
      <input className="ad-input ad-search" placeholder="Search articles…" value={q} onChange={(e) => setQ(e.target.value)} />
      <Status state={s} />
      <section className="ad-panel nopad">
        <table className="ad-tbl">
          <thead><tr><th>Title</th><th>Category</th><th>Status</th><th>Updated</th><th /></tr></thead>
          <tbody>
            {list.map((a) => (
              <tr key={a.id}>
                <td><Link to={`/admin/articles/${a.id}`} className="ad-link"><strong>{a.title}</strong></Link><div className="ad-mono">/news/{a.slug}</div></td>
                <td>{a.category}</td>
                <td><Badge kind={a.status === 'published' ? 'ok' : 'warn'}>{a.status}</Badge></td>
                <td>{fmtDate(a.updatedAt)}</td>
                <td className="ad-right"><button className="ad-btn sm" onClick={() => toggle(a)}>{a.status === 'published' ? 'Unpublish' : 'Publish'}</button> <Link className="ad-btn sm ghost" to={`/admin/articles/${a.id}`}>Edit</Link> <button className="ad-btn sm ghost danger" onClick={() => remove(a)}>Delete</button></td>
              </tr>
            ))}
            {s.data && list.length === 0 && <tr><td colSpan="5"><Empty>No articles found.</Empty></td></tr>}
          </tbody>
        </table>
      </section>
    </Page>
  );
}

const TOOLS = [['B', '**', '**', 'Bold'], ['I', '*', '*', 'Italic'], ['H2', '\n\n## ', '\n\n', 'Heading'], ['❝', '\n\n> ', '\n\n', 'Quote'], ['•', '\n\n- ', '\n', 'List']];

export function ArticleEdit() {
  const { id } = useParams();
  const isNew = id === 'new';
  const nav = useNavigate();
  const toast = useToast();
    const loaded = useLoad(() => (isNew ? Promise.resolve(null) : adminApi.get(`/articles/${id}`)), [id]);
  const [a, setA] = useState(null);
  const [orig, setOrig] = useState('');
  const [preview, setPreview] = useState(false);
  const [pick, setPick] = useState(null); // 'cover' | 'inline'
  const [saving, setSaving] = useState(false);
  const area = useRef();

  useEffect(() => {
    const base = isNew ? { title: '', slug: '', dek: '', category: 'Local', tags: [], content: '', heroImage: '', status: 'draft', author: '' } : loaded.data?.article;
    if (base) { const x = { ...base, tags: (base.tags || []).join(', ') }; setA(x); setOrig(JSON.stringify(x)); }
  }, [isNew, loaded.data]);
  const dirty = a && JSON.stringify(a) !== orig;
  useUnsavedWarning(dirty);

  const categories = CATEGORIES;
  const set = (k) => (e) => setA({ ...a, [k]: e.target.value });

  const wrap = (before, after) => {
    const el = area.current; const { selectionStart: s, selectionEnd: e } = el;
    const sel = a.content.slice(s, e) || 'text';
    const next = a.content.slice(0, s) + before + sel + after + a.content.slice(e);
    setA({ ...a, content: next });
    requestAnimationFrame(() => { el.focus(); el.setSelectionRange(s + before.length, s + before.length + sel.length); });
  };
  const insert = (text) => { const el = area.current; const s = el.selectionStart; setA({ ...a, content: a.content.slice(0, s) + text + a.content.slice(el.selectionEnd) }); };

  const save = async (status) => {
    setSaving(true);
    try {
      const body = { ...a, status: status ?? a.status, heroImage: a.heroImage || null };
      const { article } = isNew ? await adminApi.post('/articles', body) : await adminApi.put(`/articles/${id}`, body);
      toast(status === 'published' ? 'Published' : 'Saved');
      const x = { ...article, tags: article.tags.join(', ') }; setA(x); setOrig(JSON.stringify(x));
      if (isNew) nav(`/admin/articles/${article.id}`, { replace: true });
    } catch (e) { toast(e.message, 'error'); } finally { setSaving(false); }
  };
  const remove = async () => { if (!confirmAction('Delete this article? This cannot be undone.')) return; await adminApi.del(`/articles/${id}`); toast('Article deleted'); nav('/admin/articles'); };

  if (loaded.error) return <Page title="Article"><p className="ad-error">{loaded.error.message}</p></Page>;
  if (!a) return <Page title="Article"><p className="ad-muted">Loading…</p></Page>;
  const live = a.status === 'published';
  return (
    <Page title={isNew ? 'New article' : a.title || 'Untitled'} sub={isNew ? 'Write a story, then save it as a draft or publish it.' : `Public address: /news/${a.slug}`}
      actions={<><Link className="ad-btn ghost" to="/admin/articles">Back</Link>{!isNew && live && <a className="ad-btn" href={`/news/${a.slug}`} target="_blank" rel="noreferrer">View live ↗</a>}</>}>
      <div className="ad-editor">
        <section className="ad-panel">
          <div className="ad-fieldrow"><label>Title</label><input className="ad-input big" value={a.title} onChange={set('title')} placeholder="Headline" /></div>
          <div className="ad-fieldrow"><label>Slug</label><input className="ad-input mono" value={a.slug} onChange={set('slug')} placeholder="auto-generated from the title" /></div>
          <div className="ad-fieldrow"><label>Standfirst (excerpt)</label><textarea className="ad-input" rows={2} value={a.dek} onChange={set('dek')} placeholder="One or two sentences that set up the story." /><small>Shown in listings and as the meta description.</small></div>
          <div className="ad-fieldrow">
            <div className="ad-toolbar">
              <label>Story</label>
              <div>
                {TOOLS.map(([t, b, c, title]) => <button key={t} type="button" title={title} className="ad-tool" onClick={() => wrap(b, c)}>{t}</button>)}
                <button type="button" className="ad-tool" title="Link" onClick={() => { const url = window.prompt('Link address (https://…)'); if (url) wrap('[', `](${url})`); }}>🔗</button>
                <button type="button" className="ad-tool" title="Image" onClick={() => setPick('inline')}>🖼</button>
                <button type="button" className={`ad-tool wide ${preview ? 'on' : ''}`} onClick={() => setPreview(!preview)}>{preview ? 'Edit' : 'Preview'}</button>
              </div>
            </div>
            {preview
              ? <div className="ad-preview"><div className="prose"><Markdown source={a.content} /></div></div>
              : <textarea ref={area} className="ad-input story" rows={18} value={a.content} onChange={set('content')} placeholder="Write the story. Separate paragraphs with a blank line. Use ## for headings and > for pull quotes." />}
          </div>
        </section>
        <aside className="ad-side">
          <section className="ad-panel">
            <div className="ad-statusline"><Badge kind={live ? 'ok' : 'warn'}>{live ? 'Published' : 'Draft'}</Badge>{dirty && <span className="ad-muted">Unsaved changes</span>}</div>
            <div className="ad-btnstack">
              {live ? <button className="ad-btn ad-primary" disabled={saving} onClick={() => save('published')}>Update</button> : <button className="ad-btn ad-primary" disabled={saving} onClick={() => save('published')}>Publish</button>}
              <button className="ad-btn" disabled={saving} onClick={() => save(live ? 'draft' : undefined)}>{live ? 'Unpublish (save as draft)' : 'Save draft'}</button>
            </div>
          </section>
          <section className="ad-panel">
            <label className="ad-label">Cover image</label>
            {a.heroImage ? <img className="ad-cover" src={a.heroImage} alt="" /> : <div className="ad-cover empty">No image</div>}
            <div className="ad-btnrow"><button type="button" className="ad-btn sm" onClick={() => setPick('cover')}>{a.heroImage ? 'Change' : 'Choose / upload'}</button>{a.heroImage && <button type="button" className="ad-btn sm ghost danger" onClick={() => setA({ ...a, heroImage: '' })}>Remove</button>}</div>
            <label className="ad-label">Category</label>
            <select className="ad-input" value={a.category} onChange={set('category')}>{[...new Set([a.category, ...categories])].map((c) => <option key={c}>{c}</option>)}</select>
            <label className="ad-label">Tags</label>
            <input className="ad-input" value={a.tags} onChange={set('tags')} placeholder="oldies, niagara" /><small>Comma-separated.</small>
            <label className="ad-label">Author byline</label>
            <input className="ad-input" value={a.author || ''} onChange={set('author')} placeholder="Your name" />
          </section>
          {!isNew && <button className="ad-btn ghost danger" onClick={remove}>Delete article</button>}
        </aside>
      </div>
      {pick && <MediaPicker onClose={() => setPick(null)} onPick={(m) => { pick === 'cover' ? setA({ ...a, heroImage: m.url }) : insert(`\n\n![${m.alt || ''}](${m.url})\n\n`); setPick(null); }} />}
    </Page>
  );
}

