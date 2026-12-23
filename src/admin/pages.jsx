import { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { adminApi, ago, blockInfo, BLOCKS, fmtDate, GROUPS } from './adminApi.js';
import { Badge, confirmAction, Empty, Page, Status, useLoad, useToast, useUnsavedWarning } from './ui.jsx';
import FormEditor from './FormEditor.jsx';

/* ============================== Dashboard ============================== */
export function Dashboard({ admin }) {
  const s = useLoad(() => adminApi.get('/stats'));
  const d = s.data;
  return (
    <Page title={`Welcome back, ${admin.name.split(' ')[0]}`} sub="Everything on the public site is editable here. Publish to push changes live."
      actions={<><Link className="ad-btn" to="/admin/content">Edit site content</Link><Link className="ad-btn ad-primary" to="/admin/pages">Open page editor</Link></>}>
      <Status state={s} />
      {d && <>
        <div className="ad-stats">
          {[['Content blocks', d.blocks, d.drafts ? `${d.drafts} with drafts` : 'all published', '/admin/content'], ['Enquiries', d.leads, d.unread ? `${d.unread} unread` : 'all read', '/admin/leads'], ['Subscribers', d.subscribers, 'newsletter', '/admin/subscribers'], ['Ads to review', d.orders, 'paid orders', '/admin/ad-orders'], ['Media', d.media, 'files', '/admin/media']].map(([l, n, sub, to]) => (
            <Link key={l} to={to} className="ad-stat"><span>{l}</span><strong>{n}</strong><em>{sub}</em></Link>
          ))}
        </div>
        <div className="ad-two">
          <section className="ad-panel">
            <div className="ad-panelhead"><h2>Recent enquiries</h2><Link to="/admin/leads">All enquiries ↗</Link></div>
            {d.recentLeads.length === 0 ? <Empty>No enquiries yet — contact and advertising forms land here.</Empty> : d.recentLeads.map((l) => (
              <div key={l.id} className="ad-row"><div><strong>{l.name}</strong><p className="ad-muted">{l.topic}</p></div><span className="ad-muted">{ago(l.created_at)}</span></div>
            ))}
          </section>
          <section className="ad-panel">
            <div className="ad-panelhead"><h2>Recent activity</h2><Link to="/admin/activity">All activity ↗</Link></div>
            {d.activity.map((a, i) => <div key={i} className="ad-row"><div>{a.action} <strong>{a.target}</strong><p className="ad-muted">{a.admin_email}</p></div><span className="ad-muted">{ago(a.created_at)}</span></div>)}
          </section>
        </div>
      </>}
    </Page>
  );
}

/* ============================== Site content ============================== */
export function ContentList() {
  const s = useLoad(() => adminApi.get('/content'));
  const blocks = s.data?.blocks || {};
  const groups = GROUPS.map((g) => [g, Object.keys(blocks).filter((k) => blockInfo(k).group === g).sort((x, y) => Object.keys(BLOCKS).indexOf(x) - Object.keys(BLOCKS).indexOf(y))]).filter(([, ks]) => ks.length);
  return (
    <Page title="Site content" sub="Everything on the public site. Save a draft while you work, then publish to make it live.">
      <Status state={s} />
      {groups.map(([g, ks]) => (
        <section key={g} className="ad-group"><h2>{g}</h2>
          <div className="ad-cardsgrid">
            {ks.map((k) => (
              <Link key={k} to={`/admin/content/${k}`} className="ad-tile">
                <div><strong>{blockInfo(k).label}</strong>{blocks[k].hasDraft && <Badge kind="warn">draft</Badge>}</div>
                <p>{blockInfo(k).desc}</p>
              </Link>
            ))}
          </div>
        </section>
      ))}
    </Page>
  );
}

export function ContentEdit() {
  const { key } = useParams();
  const s = useLoad(() => adminApi.get('/content'), [key]);
  const toast = useToast();
  const [v, setV] = useState(null);
  const [orig, setOrig] = useState('');
  const [busy, setBusy] = useState(false);
  const b = s.data?.blocks?.[key];
  useEffect(() => { if (b) { const start = b.hasDraft ? b.draft : b.value; setV(start); setOrig(JSON.stringify(start)); } }, [b]);
  const dirty = v !== null && JSON.stringify(v) !== orig;
  useUnsavedWarning(dirty);
  const info = blockInfo(key);
  const run = async (fn, msg) => { setBusy(true); try { await fn(); toast(msg); s.reload(); } catch (e) { toast(e.message, 'error'); } finally { setBusy(false); } };
  if (s.error) return <Page title={info.label}><p className="ad-error">{s.error.message}</p></Page>;
  if (s.data && !b) return <Page title="Not found"><Empty>That content block does not exist. <Link to="/admin/content">Back to Site content</Link></Empty></Page>;
  if (v === null) return <Page title={info.label}><p className="ad-muted">Loading…</p></Page>;
  return (
    <Page title={info.label} sub={info.desc}
      actions={<><Link className="ad-btn ghost" to="/admin/content">Back</Link><a className="ad-btn" href={info.page} target="_blank" rel="noreferrer">View page ↗</a>
        <button className="ad-btn" disabled={busy || !dirty} onClick={() => run(() => adminApi.put(`/content/${key}`, { value: v }), 'Draft saved')}>Save draft</button>
        <button className="ad-btn ad-primary" disabled={busy || (!dirty && !b.hasDraft)} onClick={() => run(() => adminApi.put(`/content/${key}`, { value: v, publish: true }), 'Published — live on the site')}>Publish</button></>}>
      {b.hasDraft && <div className="ad-banner">This block has an unpublished draft. <button className="ad-link" onClick={() => run(() => adminApi.del(`/content/${key}/draft`), 'Draft discarded')}>Discard draft</button></div>}
      <section className="ad-panel"><FormEditor value={v} onChange={setV} k={key} /></section>
    </Page>
  );
}

/* ============================== Media library ============================== */
export function MediaPage() {
  const s = useLoad(() => adminApi.get('/media'));
  const toast = useToast();
  const file = useRef();
  const [busy, setBusy] = useState(false);
  const upload = async (files) => {
    setBusy(true);
    for (const f of files) { try { await adminApi.upload(f); } catch (e) { toast(`${f.name}: ${e.message}`, 'error'); } }
    setBusy(false); toast('Upload complete'); s.reload();
  };
  const remove = async (m) => { if (!confirmAction(`Delete ${m.filename}? Pages using it will show a broken image.`)) return; await adminApi.del(`/media/${m.id}`); s.reload(); };
  const saveAlt = async (m, alt) => { await adminApi.put(`/media/${m.id}`, { alt, filename: m.filename }); };
  return (
    <Page title="Media" sub="Upload images and reuse them in site content."
      actions={<><input ref={file} type="file" multiple accept="image/jpeg,image/png,image/webp,image/gif,application/pdf" hidden onChange={(e) => upload([...e.target.files])} /><button className="ad-btn ad-primary" disabled={busy} onClick={() => file.current.click()}>{busy ? 'Uploading…' : 'Upload'}</button></>}>
      <Status state={s} />
      {s.data && s.data.media.length === 0 && <Empty>No files yet. Upload your first image.</Empty>}
      <div className="ad-mediagrid">
        {(s.data?.media || []).map((m) => (
          <div key={m.id} className="ad-mediacard">
            {m.mime.startsWith('image/') ? <img src={m.url} alt={m.alt || m.filename} loading="lazy" /> : <div className="ad-pdf">PDF</div>}
            <div className="ad-mediameta">
              <span className="ad-clip" title={m.filename}>{m.filename}</span>
              <input className="ad-input sm" defaultValue={m.alt} placeholder="Alt text (describes the image)" onBlur={(e) => e.target.value !== (m.alt || '') && saveAlt(m, e.target.value)} />
              <div className="ad-btnrow"><button className="ad-btn sm" onClick={() => { navigator.clipboard?.writeText(location.origin + m.url); toast('Link copied'); }}>Copy link</button><button className="ad-btn sm ghost danger" onClick={() => remove(m)}>Delete</button></div>
            </div>
          </div>
        ))}
      </div>
    </Page>
  );
}

/* ============================== Inboxes ============================== */
export function Leads() {
  const s = useLoad(() => adminApi.get('/leads'));
  const toast = useToast();
  const [open, setOpen] = useState(null);
  const mark = async (l, status) => { await adminApi.put(`/leads/${l.id}`, { status }); s.reload(); };
  const remove = async (l) => { if (!confirmAction('Delete this enquiry?')) return; await adminApi.del(`/leads/${l.id}`); toast('Deleted'); s.reload(); };
  return (
    <Page title="Enquiries" sub="Contact messages and advertising quote requests.">
      <Status state={s} />
      {s.data?.leads.length === 0 && <Empty>No enquiries yet.</Empty>}
      <section className="ad-panel nopad">
        {(s.data?.leads || []).map((l) => (
          <div key={l.id} className={`ad-lead ${l.status === 'new' ? 'unread' : ''}`}>
            <button className="ad-leadhead" onClick={() => { setOpen(open === l.id ? null : l.id); if (l.status === 'new') mark(l, 'read'); }}>
              <span><strong>{l.name}</strong> <span className="ad-muted">{l.email}</span></span>
              <span><Badge kind="muted">{l.topic}</Badge> <span className="ad-muted">{ago(l.created_at)}</span> {l.status === 'new' && <Badge kind="ok">new</Badge>}</span>
            </button>
            {open === l.id && <div className="ad-leadbody"><p style={{ whiteSpace: 'pre-wrap' }}>{l.message}</p><div className="ad-btnrow"><a className="ad-btn sm ad-primary" href={`mailto:${l.email}?subject=${encodeURIComponent('Re: ' + l.topic)}`}>Reply by email</a><button className="ad-btn sm" onClick={() => mark(l, 'new')}>Mark unread</button><button className="ad-btn sm ghost danger" onClick={() => remove(l)}>Delete</button></div></div>}
          </div>
        ))}
      </section>
    </Page>
  );
}

const csv = (rows, cols) => [cols.join(','), ...rows.map((r) => cols.map((c) => `"${String(r[c] ?? '').replace(/^[=+\-@]/, "'$&").replace(/"/g, '""')}"`).join(','))].join('\n');
const download = (name, text) => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: 'text/csv' })); a.download = name; a.click(); };

function SimpleList({ title, sub, loader, pick, cols, del, exportName, admin }) {
  const s = useLoad(loader);
  const toast = useToast();
  const rows = s.data ? s.data[pick] : [];
  return (
    <Page title={title} sub={sub} actions={exportName && rows.length ? <button className="ad-btn" onClick={() => download(exportName, csv(rows, cols.map((c) => c[0])))}>Export CSV</button> : null}>
      <Status state={s} />
      <section className="ad-panel nopad">
        <table className="ad-tbl">
          <thead><tr>{cols.map(([, h]) => <th key={h}>{h}</th>)}<th /></tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id || r.created_at + r.target}>
                {cols.map(([k, , f]) => <td key={k}>{f ? f(r[k], r) : r[k]}</td>)}
                <td className="ad-right">{del && (!admin || admin.role === 'admin') && <button className="ad-btn sm ghost danger" onClick={async () => { if (!confirmAction('Delete this entry?')) return; await adminApi.del(`${del}/${r.id}`); toast('Deleted'); s.reload(); }}>Delete</button>}</td>
              </tr>
            ))}
            {s.data && rows.length === 0 && <tr><td colSpan={cols.length + 1}><Empty>Nothing here yet.</Empty></td></tr>}
          </tbody>
        </table>
      </section>
    </Page>
  );
}
export const Subscribers = () => <SimpleList title="Subscribers" sub="People who signed up for contests and special offers." loader={() => adminApi.get('/subscribers')} pick="subscribers" del="/subscribers" exportName="subscribers.csv" cols={[['email', 'Email'], ['source', 'Source'], ['created_at', 'Joined', (v) => fmtDate(v)]]} />;
export function Activity() {
  const s = useLoad(() => adminApi.get('/activity'));
  return (
    <Page title="Activity" sub="Who changed what, and when.">
      <Status state={s} />
      <section className="ad-panel">{(s.data?.activity || []).map((a) => <div key={a.id} className="ad-row"><div>{a.action} <strong>{a.target}</strong><p className="ad-muted">{a.admin_email}</p></div><span className="ad-muted">{ago(a.created_at)}</span></div>)}</section>
    </Page>
  );
}

/* ============================== Users & account ============================== */
export function Users({ admin }) {
  const s = useLoad(() => adminApi.get('/users'));
  const toast = useToast();
  const [f, setF] = useState({ name: '', email: '', password: '', role: 'editor' });
  const add = async (e) => { e.preventDefault(); try { await adminApi.post('/users', f); toast('User added'); setF({ name: '', email: '', password: '', role: 'editor' }); s.reload(); } catch (err) { toast(err.message, 'error'); } };
  const act = async (fn, msg) => { try { await fn(); toast(msg); s.reload(); } catch (err) { toast(err.message, 'error'); } };
  return (
    <Page title="Users" sub="Administrators can manage everything. Editors can write and edit content but not manage users.">
      <Status state={s} />
      <section className="ad-panel nopad">
        <table className="ad-tbl"><thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Last sign-in</th><th /></tr></thead>
          <tbody>{(s.data?.users || []).map((u) => (
            <tr key={u.id}><td><strong>{u.name}</strong></td><td>{u.email}</td>
              <td><select className="ad-input sm" value={u.role} disabled={u.id === admin.id} onChange={(e) => act(() => adminApi.put(`/users/${u.id}`, { role: e.target.value }), 'Role updated')}><option value="admin">Administrator</option><option value="editor">Editor</option></select></td>
              <td>{u.last_login ? ago(u.last_login) : 'never'}</td>
              <td className="ad-right"><button className="ad-btn sm" onClick={() => { const p = window.prompt(`New password for ${u.email} (10+ characters)`); if (p) act(() => adminApi.put(`/users/${u.id}`, { password: p }), 'Password reset'); }}>Reset password</button> {u.id !== admin.id && <button className="ad-btn sm ghost danger" onClick={() => confirmAction(`Remove ${u.email}?`) && act(() => adminApi.del(`/users/${u.id}`), 'User removed')}>Remove</button>}</td></tr>
          ))}</tbody></table>
      </section>
      <form className="ad-panel ad-form" onSubmit={add}>
        <h2>Add a user</h2>
        <div className="ad-grid4">
          <input className="ad-input" placeholder="Full name" required value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
          <input className="ad-input" type="email" placeholder="Email" required value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} />
          <input className="ad-input" type="text" placeholder="Temporary password (10+ chars)" minLength={10} required value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} />
          <select className="ad-input" value={f.role} onChange={(e) => setF({ ...f, role: e.target.value })}><option value="editor">Editor</option><option value="admin">Administrator</option></select>
        </div>
        <button className="ad-btn ad-primary" type="submit">Add user</button>
      </form>
    </Page>
  );
}

export function AppKeys() {
  const s = useLoad(() => adminApi.get('/app-keys'));
  const toast = useToast();
  const [f, setF] = useState({ name: '', platform: 'ios' });
  const [fresh, setFresh] = useState(null);
  const act = async (fn, msg) => { try { await fn(); toast(msg); s.reload(); } catch (err) { toast(err.message, 'error'); } };
  const add = async (e) => { e.preventDefault(); try { const r = await adminApi.post('/app-keys', f); setFresh(r); setF({ ...f, name: '' }); s.reload(); } catch (err) { toast(err.message, 'error'); } };
  return (
    <Page title="Mobile app keys" sub="Private keys that let the Classic 1220 phone apps use the API (/api/app/v1). Make one per app so you can switch each off on its own.">
      <Status state={s} />
      {fresh && (
        <section className="ad-panel">
          <h2>Copy this key now — it cannot be shown again</h2>
          <input className="ad-input" readOnly value={fresh.key} onFocus={(e) => e.target.select()} />
          <p className="ad-muted">Send it as <code>Authorization: Bearer …</code>. Keep it out of public code repositories and web pages.</p>
          <button className="ad-btn" onClick={() => { navigator.clipboard?.writeText(fresh.key); toast('Copied'); }}>Copy</button> <button className="ad-btn ghost" onClick={() => setFresh(null)}>I have saved it</button>
        </section>
      )}
      <section className="ad-panel">
        <h2>App API address</h2>
        <p className="ad-muted">Give this base address to the mobile developers. Every call needs an app key.</p>
        <input className="ad-input" readOnly value={`${s.data?.apiUrl || window.location.origin}/api/app/v1`} onFocus={(e) => e.target.select()} />
        <p className="ad-muted">Setup link for the apps: <code>{`${s.data?.apiUrl || window.location.origin}/api/app/v1/manifest`}</code> (send the key as <code>Authorization: Bearer …</code>).</p>
        <button className="ad-btn" onClick={() => { navigator.clipboard?.writeText(`${s.data?.apiUrl || window.location.origin}/api/app/v1`); toast('Address copied'); }}>Copy address</button><button className="ad-btn sm ghost danger" onClick={() => remove(m)}>Delete</button></div>
            </div>
          </div>
        ))}
      </div>
    </Page>
  );
}

/* ============================== Inboxes ============================== */
export function Leads() {
  const s = useLoad(() => adminApi.get('/leads'));
  const toast = useToast();
  const [open, setOpen] = useState(null);
  const mark = async (l, status) => { await adminApi.put(`/leads/${l.id}`, { status }); s.reload(); };
  const remove = async (l) => { if (!confirmAction('Delete this enquiry?')) return; await adminApi.del(`/leads/${l.id}`); toast('Deleted'); s.reload(); };
  return (
    <Page title="Enquiries" sub="Contact messages and advertising quote requests.">
      <Status state={s} />
      {s.data?.leads.length === 0 && <Empty>No enquiries yet.</Empty>}
      <section className="ad-panel nopad">
        {(s.data?.leads || []).map((l) => (
          <div key={l.id} className={`ad-lead ${l.status === 'new' ? 'unread' : ''}`}>
            <button className="ad-leadhead" onClick={() => { setOpen(open === l.id ? null : l.id); if (l.status === 'new') mark(l, 'read'); }}>
              <span><strong>{l.name}</strong> <span className="ad-muted">{l.email}</span></span>
              <span><Badge kind="muted">{l.topic}</Badge> <span className="ad-muted">{ago(l.created_at)}</span> {l.status === 'new' && <Badge kind="ok">new</Badge>}</span>
            </button>
            {open === l.id && <div className="ad-leadbody"><p style={{ whiteSpace: 'pre-wrap' }}>{l.message}</p><div className="ad-btnrow"><a className="ad-btn sm ad-primary" href={`mailto:${l.email}?subject=${encodeURIComponent('Re: ' + l.topic)}`}>Reply by email</a><button className="ad-btn sm" onClick={() => mark(l, 'new')}>Mark unread</button><button className="ad-btn sm ghost danger" onClick={() => remove(l)}>Delete</button></div></div>}
          </div>
        ))}
      </section>
    </Page>
  );
}

const csv = (rows, cols) => [cols.join(','), ...rows.map((r) => cols.map((c) => `"${String(r[c] ?? '').replace(/^[=+\-@]/, "'$&").replace(/"/g, '""')}"`).join(','))].join('\n');
const download = (name, text) => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: 'text/csv' })); a.download = name; a.click(); };

function SimpleList({ title, sub, loader, pick, cols, del, exportName, admin }) {
  const s = useLoad(loader);
  const toast = useToast();
  const rows = s.data ? s.data[pick] : [];
  return (
    <Page title={title} sub={sub} actions={exportName && rows.length ? <button className="ad-btn" onClick={() => download(exportName, csv(rows, cols.map((c) => c[0])))}>Export CSV</button> : null}>
      <Status state={s} />
      <section className="ad-panel nopad">
        <table className="ad-tbl">
          <thead><tr>{cols.map(([, h]) => <th key={h}>{h}</th>)}<th /></tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id || r.created_at + r.target}>
                {cols.map(([k, , f]) => <td key={k}>{f ? f(r[k], r) : r[k]}</td>)}
                <td className="ad-right">{del && (!admin || admin.role === 'admin') && <button className="ad-btn sm ghost danger" onClick={async () => { if (!confirmAction('Delete this entry?')) return; await adminApi.del(`${del}/${r.id}`); toast('Deleted'); s.reload(); }}>Delete</button>}</td>
              </tr>
            ))}
            {s.data && rows.length === 0 && <tr><td colSpan={cols.length + 1}><Empty>Nothing here yet.</Empty></td></tr>}
          </tbody>
        </table>
      </section>
    </Page>
  );
}
export const Subscribers = () => <SimpleList title="Subscribers" sub="People who signed up for contests and special offers." loader={() => adminApi.get('/subscribers')} pick="subscribers" del="/subscribers" exportName="subscribers.csv" cols={[['email', 'Email'], ['source', 'Source'], ['created_at', 'Joined', (v) => fmtDate(v)]]} />;
export function Activity() {
  const s = useLoad(() => adminApi.get('/activity'));
  return (
    <Page title="Activity" sub="Who changed what, and when.">
      <Status state={s} />
      <section className="ad-panel">{(s.data?.activity || []).map((a) => <div key={a.id} className="ad-row"><div>{a.action} <strong>{a.target}</strong><p className="ad-muted">{a.admin_email}</p></div><span className="ad-muted">{ago(a.created_at)}</span></div>)}</section>
    </Page>
  );
}

/* ============================== Users & account ============================== */
export function Users({ admin }) {
  const s = useLoad(() => adminApi.get('/users'));
  const toast = useToast();
  const [f, setF] = useState({ name: '', email: '', password: '', role: 'editor' });
  const add = async (e) => { e.preventDefault(); try { await adminApi.post('/users', f); toast('User added'); setF({ name: '', email: '', password: '', role: 'editor' }); s.reload(); } catch (err) { toast(err.message, 'error'); } };
  const act = async (fn, msg) => { try { await fn(); toast(msg); s.reload(); } catch (err) { toast(err.message, 'error'); } };
  return (
    <Page title="Users" sub="Administrators can manage everything. Editors can write and edit content but not manage users.">
      <Status state={s} />
      <section className="ad-panel nopad">
        <table className="ad-tbl"><thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Last sign-in</th><th /></tr></thead>
          <tbody>{(s.data?.users || []).map((u) => (
            <tr key={u.id}><td><strong>{u.name}</strong></td><td>{u.email}</td>
              <td><select className="ad-input sm" value={u.role} disabled={u.id === admin.id} onChange={(e) => act(() => adminApi.put(`/users/${u.id}`, { role: e.target.value }), 'Role updated')}><option value="admin">Administrator</option><option value="editor">Editor</option></select></td>
              <td>{u.last_login ? ago(u.last_login) : 'never'}</td>
              <td className="ad-right"><button className="ad-btn sm" onClick={() => { const p = window.prompt(`New password for ${u.email} (10+ characters)`); if (p) act(() => adminApi.put(`/users/${u.id}`, { password: p }), 'Password reset'); }}>Reset password</button> {u.id !== admin.id && <button className="ad-btn sm ghost danger" onClick={() => confirmAction(`Remove ${u.email}?`) && act(() => adminApi.del(`/users/${u.id}`), 'User removed')}>Remove</button>}</td></tr>
          ))}</tbody></table>
      </section>
      <form className="ad-panel ad-form" onSubmit={add}>
        <h2>Add a user</h2>
        <div className="ad-grid4">
          <input className="ad-input" placeholder="Full name" required value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
          <input className="ad-input" type="email" placeholder="Email" required value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} />
          <input className="ad-input" type="text" placeholder="Temporary password (10+ chars)" minLength={10} required value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} />
          <select className="ad-input" value={f.role} onChange={(e) => setF({ ...f, role: e.target.value })}><option value="editor">Editor</option><option value="admin">Administrator</option></select>
        </div>
        <button className="ad-btn ad-primary" type="submit">Add user</button>
      </form>
    </Page>
  );
}

export function AppKeys() {
  const s = useLoad(() => adminApi.get('/app-keys'));
  const toast = useToast();
  const [f, setF] = useState({ name: '', platform: 'ios' });
  const [fresh, setFresh] = useState(null);
  const act = async (fn, msg) => { try { await fn(); toast(msg); s.reload(); } catch (err) { toast(err.message, 'error'); } };
  const add = async (e) => { e.preventDefault(); try { const r = await adminApi.post('/app-keys', f); setFresh(r); setF({ ...f, name: '' }); s.reload(); } catch (err) { toast(err.message, 'error'); } };
  return (
    <Page title="Mobile app keys" sub="Private keys that let the Classic 1220 phone apps use the API (/api/app/v1). Make one per app so you can switch each off on its own.">
      <Status state={s} />
      {fresh && (
        <section className="ad-panel">
          <h2>Copy this key now — it cannot be shown again</h2>
          <input className="ad-input" readOnly value={fresh.key} onFocus={(e) => e.target.select()} />
          <p className="ad-muted">Send it as <code>Authorization: Bearer …</code>. Keep it out of public code repositories and web pages.</p>
          <button className="ad-btn" onClick={() => { navigator.clipboard?.writeText(fresh.key); toast('Copied'); }}>Copy</button> <button className="ad-btn ghost" onClick={() => setFresh(null)}>I have saved it</button>
        </section>
      )}
      <section className="ad-panel">
        <h2>Private app link</h2>
        <p className="ad-muted">The apps load their setup from this address. It only answers when a valid app key is sent, and it is not linked anywhere on the public site.</p>
        <input className="ad-input" readOnly value={`${window.location.origin}/api/app/v1/manifest`} onFocus={(e) => e.target.select()} />
        <p className="ad-muted">Header: <code>Authorization: Bearer &lt;app key&gt;</code>. Setup file on the server: <code>backend/app-config.json</code>.</p>
        <button className="ad-btn" onClick={() => { navigator.clipboard?.writeText(`${window.location.origin}/api/app/v1/manifest`); toast('Link copied'); }}>Copy link</button>
      </section>
      <section className="ad-panel nopad">
        <table className="ad-tbl"><thead><tr><th>Name</th><th>Platform</th><th>Key starts with</th><th>Last used</th><th>Requests</th><th /></tr></thead>
          <tbody>{(s.data?.keys || []).map((k) => (
            <tr key={k.id}><td><strong>{k.name}</strong>{!Number(k.active) && <> <span className="ad-muted">(off)</span></>}</td><td>{k.platform}</td><td><code>{k.prefix}…</code></td>
              <td>{k.last_used ? ago(k.last_used) : 'never'}</td><td>{k.requests}</td>
              <td className="ad-right"><button className="ad-btn sm" onClick={() => act(() => adminApi.put(`/app-keys/${k.id}`, { active: !Number(k.active) }), Number(k.active) ? 'Key switched off' : 'Key switched on')}>{Number(k.active) ? 'Switch off' : 'Switch on'}</button> <button className="ad-btn sm ghost danger" onClick={() => confirmAction(`Delete the key “${k.name}”? That app will stop working.`) && act(() => adminApi.del(`/app-keys/${k.id}`), 'Key deleted')}>Delete</button></td></tr>
          ))}</tbody></table>
        {s.data && !s.data.keys.length && <Empty>No keys yet. Add one below.</Empty>}
      </section>
      <form className="ad-panel ad-form" onSubmit={add}>
        <h2>Add a key</h2>
        <div className="ad-grid4">
          <input className="ad-input" placeholder="Name, e.g. iPhone app" required value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
          <select className="ad-input" value={f.platform} onChange={(e) => setF({ ...f, platform: e.target.value })}><option value="ios">iOS</option><option value="android">Android</option><option value="any">Any</option></select>
        </div>
        <button className="ad-btn ad-primary" type="submit">Create key</button>
        <p className="ad-muted">{s.data ? `${s.data.devices} phone(s) registered for notifications. ` : ''}Endpoints are listed in backend/docs/MOBILE_API.md.</p>
      </form>
    </Page>
  );
}

export function Account({ admin }) {
  const toast = useToast();
  const [f, setF] = useState({ current: '', next: '', again: '' });
  const submit = async (e) => {
    e.preventDefault();
    if (f.next !== f.again) return toast('The new passwords do not match.', 'error');
    try { await adminApi.put('/me/password', { current: f.current, next: f.next }); toast('Password changed'); setF({ current: '', next: '', again: '' }); } catch (err) { toast(err.message, 'error'); }
  };
  return (
    <Page title="Account" sub={`${admin.name} · ${admin.email} · ${admin.role === 'admin' ? 'Administrator' : 'Editor'}`}>
      <form className="ad-panel ad-form narrow" onSubmit={submit}>
        <h2>Change password</h2>
        <label className="ad-label">Current password</label><input className="ad-input" type="password" autoComplete="current-password" required value={f.current} onChange={(e) => setF({ ...f, current: e.target.value })} />
        <label className="ad-label">New password (10+ characters)</label><input className="ad-input" type="password" autoComplete="new-password" minLength={10} required value={f.next} onChange={(e) => setF({ ...f, next: e.target.value })} />
        <label className="ad-label">Repeat new password</label><input className="ad-input" type="password" autoComplete="new-password" required value={f.again} onChange={(e) => setF({ ...f, again: e.target.value })} />
        <button className="ad-btn ad-primary" type="submit">Update password</button>
      </form>
    </Page>
  );
}
