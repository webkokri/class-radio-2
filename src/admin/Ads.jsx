// Self-serve advertising: the review queue for paid orders, and pricing / payment / email setup.
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { adminApi, ago } from './adminApi.js';
import { Badge, confirmAction, Empty, Page, Status, useLoad, useToast } from './ui.jsx';

const money = (cents, currency = 'cad') => new Intl.NumberFormat('en-CA', { style: 'currency', currency: currency.toUpperCase() }).format(cents / 100);
const attempt = async (toast, fn, done) => { try { await fn(); if (done) toast(done); return true; } catch (e) { toast(e.message, 'error'); return false; } };
const TABS = [['pending_review', 'To review'], ['approved', 'Approved'], ['awaiting_payment', 'Unpaid'], ['rejected', 'Rejected'], ['all', 'All']];

/* ============================== Orders ============================== */
export function AdOrders({ admin }) {
  const s = useLoad(() => adminApi.get('/adorders'));
  const toast = useToast();
  const [tab, setTab] = useState('pending_review');
  const [rejecting, setRejecting] = useState(null); // { id, note, refund }
  useEffect(() => { const t = setInterval(s.reload, 30000); return () => clearInterval(t); }, [s.reload]);
  const d = s.data;
  const list = (d?.orders || []).filter((o) => tab === 'all' || o.status === tab);
  const count = (k) => (d?.orders || []).filter((o) => k === 'all' || o.status === k).length;

  const approve = async (o) => {
    if (!confirmAction(`Approve ${o.business}? The banner goes live ${o.start_on > d.today ? `on ${o.start_on}` : 'now'} for ${o.days} days.`)) return;
    if (await attempt(toast, () => adminApi.post(`/adorders/${o.id}/approve`), 'Approved and scheduled')) s.reload();
  };
  const reject = async (e) => {
    e.preventDefault();
    if (rejecting.refund && !confirmAction('Refund the payment to the customer’s card? This cannot be undone.')) return;
    if (await attempt(toast, () => adminApi.post(`/adorders/${rejecting.id}/reject`, rejecting), rejecting.refund ? 'Rejected and refunded' : 'Rejected')) { setRejecting(null); s.reload(); }
  };
  const stage = (o) => (o.status !== 'approved' ? null : o.start_on > d.today ? 'scheduled' : o.end_on >= d.today ? 'live' : 'finished');

  return (
    <Page title="Ad orders" sub="Banners customers booked and paid for. Nothing goes live until you approve it."
      actions={<Link className="ad-btn" to="/admin/ad-pricing">Pricing & payments</Link>}>
      <Status state={s} />
      <div className="rd-row order-tabs">{TABS.map(([k, l]) => <button key={k} className={`ad-btn sm ${tab === k ? 'ad-primary' : ''}`} onClick={() => setTab(k)}>{l} ({count(k)})</button>)}</div>
      {d && list.length === 0 && <Empty>No orders here.</Empty>}
      {list.map((o) => (
        <section key={o.id} className="ad-panel order">
          <a className="order__art" href={o.image} target="_blank" rel="noreferrer" title="Open full size"><img src={o.image} alt={o.alt || o.business} /></a>
          <div className="order__body">
            <div className="rd-row">
              <strong>{o.business}</strong>
              <Badge kind={o.status === 'pending_review' ? 'warn' : o.status === 'approved' ? 'ok' : 'muted'}>{stage(o) || o.status.replace('_', ' ')}</Badge>
              {o.refunded_at && <Badge kind="muted">refunded</Badge>}
              <span className="ad-muted">{ago(o.created_at)}</span>
            </div>
            <p>{o.product_name} · {d.placements[o.placement]?.size} · <strong>{money(o.total_cents, o.currency)}</strong>{o.paid_at ? ' paid' : ' not paid'}</p>
            <p className="ad-muted">{o.start_on} → {o.end_on}</p>
            <p className="ad-muted">{o.contact_name} · <a className="ad-link" href={`mailto:${o.email}`}>{o.email}</a>{o.phone ? ` · ${o.phone}` : ''}</p>
            <p className="ad-muted">Links to: <a className="ad-link" href={o.link} target="_blank" rel="noopener noreferrer nofollow">{o.link}</a></p>
            {o.notes && <p className="ad-muted">Note: {o.notes}</p>}
            {o.review_note && <p className="ad-muted">Rejected by {o.reviewed_by}: {o.review_note}</p>}
            <div className="rd-row">
              {o.status === 'pending_review' && <button className="ad-btn ad-primary" onClick={() => approve(o)}>Approve & publish</button>}
              {o.status === 'pending_review' && <button className="ad-btn ghost danger" onClick={() => setRejecting({ id: o.id, note: '', refund: admin.role === 'admin' })}>Reject</button>}
              {o.status === 'rejected' && !o.refunded_at && admin.role === 'admin' && <button className="ad-btn ghost" onClick={() => setRejecting({ id: o.id, note: o.review_note || '', refund: true })}>Refund</button>}
              {o.status === 'awaiting_payment' && <button className="ad-btn sm" onClick={() => attempt(toast, () => adminApi.post(`/adorders/${o.id}/check`), 'Checked with Stripe').then(s.reload)}>Check payment</button>}
              {o.status === 'approved' && <Link className="ad-btn sm ghost" to="/admin/campaigns">Views & clicks</Link>}
            </div>
            {rejecting?.id === o.id && (
              <form className="rd-field" onSubmit={reject}>
                <label className="ad-label">Reason (sent to the customer)</label>
                <textarea className="ad-input" rows={2} required value={rejecting.note} onChange={(e) => setRejecting({ ...rejecting, note: e.target.value })} />
                {admin.role === 'admin' && <label className="ad-check"><input type="checkbox" checked={rejecting.refund} onChange={(e) => setRejecting({ ...rejecting, refund: e.target.checked })} /> Refund {money(o.total_cents, o.currency)} through Stripe</label>}
                <div className="rd-row"><button className="ad-btn ad-primary" type="submit">Confirm</button><button className="ad-btn ghost" type="button" onClick={() => setRejecting(null)}>Cancel</button></div>
              </form>
            )}
          </div>
        </section>
      ))}
    </Page>
  );
}

/* ============================== Pricing, payments, email ============================== */
const Field = ({ label, hint, children }) => <div className="rd-field"><label className="ad-label">{label}</label>{children}{hint && <small className="ad-muted">{hint}</small>}</div>;

export function AdPricing({ admin }) {
  const s = useLoad(() => adminApi.get('/adsales'));
  const toast = useToast();
  const [cfg, setCfg] = useState(null);
  const [row, setRow] = useState(null);
  const [keys, setKeys] = useState({ secret: '', webhookSecret: '' });
  const [mail, setMail] = useState({ key: '', from: '', notify: '' });
  const d = s.data;
  const boss = admin.role === 'admin';
  useEffect(() => { if (d) { setCfg(d.settings); setMail({ key: '', from: d.mail.from, notify: d.mail.notify }); } }, [d]);
  if (!d || !cfg) return <Page title="Ad pricing"><Status state={s} /></Page>;
  const save = (path, body, msg, then) => async (e) => { e?.preventDefault(); if (await attempt(toast, () => adminApi.put(path, body), msg)) { then?.(); s.reload(); } };
  const saveRow = async (e) => {
    e.preventDefault();
    const body = { ...row, price_cents: Math.round(Number(row.price) * 100) };
    if (await attempt(toast, () => (row.id ? adminApi.put(`/adsales/products/${row.id}`, body) : adminApi.post('/adsales/products', body)), 'Saved')) { setRow(null); s.reload(); }
  };
  const webhook = `${cfg.siteUrl || window.location.origin}/api/stripe/webhook`;

  return (
    <Page title="Ad pricing & payments" sub="What customers can buy online, and how they pay." actions={<a className="ad-btn" href="/book-ad" target="_blank" rel="noreferrer">View booking page ↗</a>}>
      <div className={`ad-banner ${d.open ? '' : 'warn'}`}>
        {d.open ? `Online booking is OPEN${d.stripe.live ? '' : ' in TEST mode — no real money is taken'}.` : `Online booking is closed. To open it: ${[!d.stripe.key && 'add a Stripe key', !d.products.some((p) => Number(p.active)) && 'set a price and switch it on', !cfg.enabled && 'switch booking on'].filter(Boolean).join(', ') || 'check the settings'}.`}
      </div>
      {!boss && <p className="ad-muted">Only administrators can change prices and payment settings.</p>}

      <section className="ad-panel">
        <div className="ad-panelhead"><h2>Price list</h2>{boss && <button className="ad-btn sm ad-primary" onClick={() => setRow({ name: '', placement: 'leaderboard', days: 30, price: '', description: '', active: true })}>+ New price</button>}</div>
        {row && (
          <form className="ad-form" onSubmit={saveRow}>
            <Field label="Name shown to customers"><input className="ad-input" required value={row.name} onChange={(e) => setRow({ ...row, name: e.target.value })} /></Field>
            <div className="rd-row">
              <Field label="Slot"><select className="ad-input" value={row.placement} onChange={(e) => setRow({ ...row, placement: e.target.value })}>{Object.entries(d.placements).map(([k, p]) => <option key={k} value={k}>{p.label} {p.size}</option>)}</select></Field>
              <Field label="Days"><input className="ad-input" type="number" min="1" max="366" required value={row.days} onChange={(e) => setRow({ ...row, days: e.target.value })} /></Field>
              <Field label={`Price before tax (${cfg.currency.toUpperCase()})`}><input className="ad-input" type="number" min="0" step="0.01" required value={row.price} onChange={(e) => setRow({ ...row, price: e.target.value })} /></Field>
              <label className="ad-check"><input type="checkbox" checked={!!row.active} onChange={(e) => setRow({ ...row, active: e.target.checked })} /> On sale</label>
            </div>
            <div className="rd-row"><button className="ad-btn ad-primary">Save</button><button type="button" className="ad-btn ghost" onClick={() => setRow(null)}>Cancel</button></div>
          </form>
        )}
        {d.products.map((p) => (
          <div key={p.id} className="ad-row">
            <div><strong>{p.name}</strong><p className="ad-muted">{d.placements[p.placement]?.label} {d.placements[p.placement]?.size} · {p.days} days</p></div>
            <span className="rd-row">
              <strong>{Number(p.price_cents) ? money(p.price_cents, cfg.currency) : 'no price yet'}</strong>
              <Badge kind={Number(p.active) ? 'ok' : 'muted'}>{Number(p.active) ? 'on sale' : 'off'}</Badge>
              {boss && <button className="ad-btn sm" onClick={() => setRow({ ...p, price: Number(p.price_cents) ? (p.price_cents / 100).toFixed(2) : '', active: !!Number(p.active) })}>Edit</button>}
              {boss && <button className="ad-btn sm ghost danger" onClick={() => confirmAction(`Delete “${p.name}”?`) && attempt(toast, () => adminApi.del(`/adsales/products/${p.id}`), 'Deleted').then(s.reload)}>✕</button>}
            </span>
          </div>
        ))}
      </section>

      {boss && (
        <>
          <form className="ad-panel ad-form" onSubmit={save('/adsales/settings', cfg, 'Saved')}>
            <h2>Booking rules</h2>
            <label className="ad-check"><input type="checkbox" checked={cfg.enabled} onChange={(e) => setCfg({ ...cfg, enabled: e.target.checked })} /> Accept online bookings</label>
            <div className="rd-row">
              <Field label="Currency"><select className="ad-input" value={cfg.currency} onChange={(e) => setCfg({ ...cfg, currency: e.target.value })}><option value="cad">CAD</option><option value="usd">USD</option></select></Field>
              <Field label="Tax % (Ontario HST is 13)"><input className="ad-input" type="number" min="0" max="30" step="0.001" value={cfg.taxPercent} onChange={(e) => setCfg({ ...cfg, taxPercent: e.target.value })} /></Field>
              <Field label="Most advertisers sharing one slot"><input className="ad-input" type="number" min="1" max="20" value={cfg.maxPerSlot} onChange={(e) => setCfg({ ...cfg, maxPerSlot: e.target.value })} /></Field>
            </div>
            <Field label="Website address" hint="Where customers return after paying, and the links in emails. e.g. https://www.classic1220.ca"><input className="ad-input" type="url" value={cfg.siteUrl} onChange={(e) => setCfg({ ...cfg, siteUrl: e.target.value })} /></Field>
            <Field label="Terms shown before payment"><textarea className="ad-input" rows={3} value={cfg.terms} onChange={(e) => setCfg({ ...cfg, terms: e.target.value })} /></Field>
            <button className="ad-btn ad-primary">Save rules</button>
          </form>

          <form className="ad-panel ad-form" onSubmit={save('/adsales/stripe', keys, 'Stripe keys saved', () => setKeys({ secret: '', webhookSecret: '' }))}>
            <h2>Stripe payments</h2>
            <p>{d.stripe.key ? <>Key in use: <Badge kind="ok">{d.stripe.key}</Badge> <Badge kind={d.stripe.live ? 'warn' : 'muted'}>{d.stripe.live ? 'live' : 'test'}</Badge> {d.stripe.webhook ? <Badge kind="ok">webhook set</Badge> : <Badge kind="warn">no webhook secret</Badge>}</> : <span className="ad-muted">Create a free account at <a className="ad-link" href="https://dashboard.stripe.com/apikeys" target="_blank" rel="noreferrer">stripe.com</a>. Start with the test key.</span>}</p>
            <Field label="Secret key"><input className="ad-input" type="password" autoComplete="off" placeholder="sk_test_…" value={keys.secret} onChange={(e) => setKeys({ ...keys, secret: e.target.value })} /></Field>
            <Field label="Webhook signing secret" hint="In Stripe → Developers → Webhooks, add the address below for the events checkout.session.completed and checkout.session.async_payment_succeeded."><input className="ad-input" type="password" autoComplete="off" placeholder="whsec_…" value={keys.webhookSecret} onChange={(e) => setKeys({ ...keys, webhookSecret: e.target.value })} /></Field>
            <code className="rd-code">{webhook}</code>
            <div className="rd-row">
              <button className="ad-btn ad-primary" disabled={!keys.secret && !keys.webhookSecret}>Save keys</button>
              {d.stripe.key && !d.stripe.fromServer && <button type="button" className="ad-btn ghost danger" onClick={() => confirmAction('Remove the Stripe keys? Online booking closes.') && save('/adsales/stripe', { remove: true }, 'Removed')()}>Remove</button>}
            </div>
          </form>

          <form className="ad-panel ad-form" onSubmit={save('/adsales/mail', mail, 'Email settings saved')}>
            <h2>Automatic emails (optional)</h2>
            <p className="ad-muted">Sends customers a receipt notice, approval and rejection emails, and tells your team about new paid orders. Uses <a className="ad-link" href="https://resend.com" target="_blank" rel="noreferrer">Resend</a>; verify your domain there first. {d.mail.set ? <Badge kind="ok">on · {d.mail.key}</Badge> : <Badge kind="muted">off</Badge>}</p>
            <Field label="Resend API key"><input className="ad-input" type="password" autoComplete="off" placeholder="re_…" value={mail.key} onChange={(e) => setMail({ ...mail, key: e.target.value })} /></Field>
            <Field label="Send from"><input className="ad-input" placeholder="Classic 1220 <sales@classic1220.ca>" value={mail.from} onChange={(e) => setMail({ ...mail, from: e.target.value })} /></Field>
            <Field label="Tell staff about new orders at"><input className="ad-input" type="email" placeholder="sales@classic1220.ca" value={mail.notify} onChange={(e) => setMail({ ...mail, notify: e.target.value })} /></Field>
            <div className="rd-row">
              <button className="ad-btn ad-primary">Save email settings</button>
              {d.mail.set && <button type="button" className="ad-btn" onClick={() => attempt(toast, async () => { if (!(await adminApi.post('/adsales/mail/test')).sent) throw new Error('The test email was not accepted.'); }, 'Test email sent to you')}>Send me a test</button>}
            </div>
          </form>
        </>
      )}
    </Page>
  );
}
