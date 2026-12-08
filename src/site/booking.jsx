/* Self-serve banner booking: choose a slot → upload and fill in → pay on Stripe → staff review → live. */
import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { STATION } from '../data/station.js';
import { SectionHead } from '../components/ui.jsx';

const BASE = (import.meta.env.VITE_API_URL || '/api').replace(/\/$/, '');
const E = ({ k, children, as: Tag = 'span', ...p }) => <Tag data-pb-edit={k} {...p}>{children}</Tag>;
const money = (cents, currency = 'cad') => new Intl.NumberFormat('en-CA', { style: 'currency', currency: currency.toUpperCase() }).format(cents / 100);
const addDays = (day, n) => new Date(Date.parse(`${day}T12:00:00Z`) + n * 864e5).toISOString().slice(0, 10);
const call = async (path, options) => {
  const r = await fetch(`${BASE}${path}`, options);
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(data.error || 'Something went wrong. Please try again.');
  return data;
};

/* where the banner sits on the page */
function Mini({ placement }) {
  return (
    <div className={`mini mini--${placement}`} aria-hidden="true">
      <i className="mini__top" /><i className="mini__lead" /><i className="mini__body" /><i className="mini__rect" /><i className="mini__foot" />
    </div>
  );
}

const STEPS = ['Paid', 'In review', 'Approved', 'Live'];
function OrderStatus({ token }) {
  const [order, setOrder] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => {
    let tries = 0; let timer;
    const load = () => call(`/adsales/orders/${encodeURIComponent(token)}`)
      .then((d) => {
        setOrder(d.order);
        if (d.order.status === 'awaiting_payment' && (tries += 1) < 8) timer = setTimeout(load, 4000);
      })
      .catch((e) => setError(e.message));
    load();
    return () => clearTimeout(timer);
  }, [token]);

  if (error) return <p className="subscribe__done" role="alert">{error}</p>;
  if (!order) return <p className="muted">Loading your order…</p>;
  const today = new Date().toLocaleDateString('en-CA');
  const stage = { pending_review: 1, approved: order.startOn <= today ? 3 : 2 }[order.status] ?? -1;
  const heading = {
    awaiting_payment: 'Waiting for your payment to be confirmed…',
    pending_review: 'Payment received — your banner is being reviewed.',
    approved: order.endOn < today ? 'Your campaign has finished.' : order.startOn <= today ? 'Your banner is live!' : `Approved — your banner goes live on ${order.startOn}.`,
    rejected: 'We could not run this banner.',
    expired: 'This order expired without payment.',
  }[order.status];
  return (
    <div className="card panel stack-18 request" role="status">
      <span className="eyebrow">YOUR ORDER</span>
      <h2 className="h3">{heading}</h2>
      {stage >= 0 && <ol className="steps-line">{STEPS.map((s, i) => <li key={s} className={i <= stage ? 'done' : ''}>{s}</li>)}</ol>}
      <img className="detail__extra" src={order.image} alt="Your banner" />
      <p className="muted">{order.business} · {order.product} · {money(order.total, order.currency)}<br />{order.startOn} to {order.endOn}</p>
      {order.note && <p className="subscribe__done">Reason: {order.note}{order.refunded ? ' Your payment has been refunded.' : ''}</p>}
      <p className="muted small">Bookmark this page to check on your order. Questions? <a href={`mailto:${STATION.emails.sales}`}>{STATION.emails.sales}</a></p>
    </div>
  );
}

function BookingForm({ offer, initialSlot, cancelled }) {
  const slots = Object.keys(offer.placements).filter((k) => offer.products.some((p) => p.placement === k));
  const [slot, setSlot] = useState(slots.includes(initialSlot) ? initialSlot : slots[0]);
  const choices = offer.products.filter((p) => p.placement === slot);
  const [productId, setProductId] = useState('');
  const product = choices.find((p) => p.id === productId) || choices[0];
  const [banner, setBanner] = useState(null); // { url, preview, width, height }
  const [startOn, setStartOn] = useState(offer.today);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState(cancelled ? 'Payment was cancelled — nothing was charged.' : '');
  const spec = offer.placements[slot];
  const [w, h] = spec.size.split('×').map((x) => Number(x.trim()));
  const tax = Math.round((product.price * offer.taxPercent) / 100);
  const offShape = banner && Math.abs(banner.width / banner.height - w / h) / (w / h) > 0.15;

  const upload = async (file) => {
    if (!file) return;
    setError('');
    if (file.size > 2 * 1024 * 1024) return setError('The banner must be 2 MB or smaller.');
    setBusy('upload');
    try {
      const preview = URL.createObjectURL(file);
      const size = await new Promise((resolve, reject) => {
        const img = new Image();
        img.onload = () => resolve({ width: img.naturalWidth, height: img.naturalHeight });
        img.onerror = () => reject(new Error('That file is not an image.'));
        img.src = preview;
      });
      const { url } = await call('/adsales/upload', { method: 'POST', headers: { 'Content-Type': 'application/octet-stream' }, body: file });
      setBanner({ url, preview, ...size });
    } catch (e) {
      setError(e.message);
    }
    setBusy('');
  };

  const pay = async (e) => {
    e.preventDefault();
    setError('');
    if (!banner) return setError('Upload your banner image first.');
    const data = Object.fromEntries(new FormData(e.currentTarget));
    setBusy('pay');
    try {
      const { url } = await call('/adsales/orders', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...data, productId: product.id, image: banner.url, startOn, acceptTerms: !!data.acceptTerms }) });
      window.location.assign(url);
    } catch (err) {
      setError(err.message);
      setBusy('');
    }
  };

  return (
    <form className="stack-28" onSubmit={pay}>
      <fieldset className="fieldset stack-14">
        <legend className="eyebrow">1 · WHERE SHOULD YOUR BANNER APPEAR?</legend>
        <div className="grid grid--auto">
          {slots.map((k) => (
            <button type="button" key={k} className={`card option slotpick ${k === slot ? 'is-on' : ''}`} aria-pressed={k === slot} onClick={() => { setSlot(k); setProductId(''); }}>
              <Mini placement={k} />
              <strong>{offer.placements[k].label}</strong>
              <span className="muted small">{offer.placements[k].size} · {offer.placements[k].where}</span>
              <span>from <b>{money(Math.min(...offer.products.filter((p) => p.placement === k).map((p) => p.price)), offer.currency)}</b></span>
            </button>
          ))}
        </div>
        <div className="chips" role="group" aria-label="Duration">
          {choices.map((p) => (
            <button type="button" key={p.id} className={`chip-btn ${p.id === product.id ? 'is-active' : ''}`} aria-pressed={p.id === product.id} onClick={() => setProductId(p.id)}>
              {p.name} — {money(p.price, offer.currency)}
            </button>
          ))}
        </div>
      </fieldset>

      <div className="split split--top">
        <div className="split__main card panel stack-14">
          <span className="eyebrow">2 · YOUR BANNER AND DETAILS</span>
          <label className="field">Banner image — {spec.size} pixels, JPG, PNG, GIF or WebP, up to 2 MB
            <input type="file" accept="image/jpeg,image/png,image/gif,image/webp" onChange={(ev) => upload(ev.target.files[0])} />
          </label>
          {busy === 'upload' && <p className="muted small">Uploading…</p>}
          {banner && <img className="detail__extra" src={banner.preview} alt="Your banner preview" />}
          {offShape && <p className="subscribe__done">Your image is {banner.width}×{banner.height}. It will be cropped to fit {spec.size}.</p>}
          <label className="field">Where should it link? <input name="link" type="url" required placeholder="https://yourbusiness.ca" /></label>
          <label className="field">Short description of the banner <input name="alt" maxLength={200} placeholder="e.g. Winter tire sale at Joe’s Garage" /></label>
          <label className="field">Start date <input type="date" required min={offer.today} max={addDays(offer.today, 180)} value={startOn} onChange={(ev) => setStartOn(ev.target.value)} /></label>
          <div className="field-row">
            <label className="field">Business name<input name="business" required autoComplete="organization" /></label>
            <label className="field">Your name<input name="name" required autoComplete="name" /></label>
          </div>
          <div className="field-row">
            <label className="field">Email<input name="email" type="email" required autoComplete="email" /></label>
            <label className="field">Phone<input name="phone" type="tel" autoComplete="tel" /></label>
          </div>
          <label className="field">Notes for our team (optional)<textarea name="notes" rows="2" maxLength={1000} /></label>
        </div>
        <div className="split__side card panel stack-14 checkout">
          <span className="eyebrow">3 · PAY</span>
          <div className="checkout__row"><span>{product.name}</span><b>{money(product.price, offer.currency)}</b></div>
          {tax > 0 && <div className="checkout__row"><span>Tax ({offer.taxPercent}%)</span><b>{money(tax, offer.currency)}</b></div>}
          <div className="checkout__row checkout__total"><span>Total</span><b>{money(product.price + tax, offer.currency)}</b></div>
          <p className="muted small">Runs {product.days} days, {startOn} to {addDays(startOn, product.days - 1)}.</p>
          <p className="muted small">{offer.terms}</p>
          <label className="check"><input type="checkbox" name="acceptTerms" required /> I accept these terms</label>
          {error && <p className="delta-bad" role="alert">{error}</p>}
          <button className="btn btn--gradient btn--lg" disabled={!!busy}>{busy === 'pay' ? 'Opening payment…' : 'Continue to secure payment'}</button>
          <p className="muted small">You pay on Stripe’s secure page. We never see your card number.</p>
        </div>
      </div>
    </form>
  );
}

export function AdBooking({ eyebrow = 'BOOK ONLINE', title = 'Put your business on Classic 1220', text = 'Pick a spot, upload your banner and pay online. Our team reviews it and puts it live.' }) {
  const [params] = useSearchParams();
  const token = params.get('order');
  const [offer, setOffer] = useState(null);
  useEffect(() => {
    if (!token) call('/adsales').then(setOffer).catch(() => setOffer({ open: false }));
  }, [token]);

  return (
    <section id="book" className="section section--tight-top">
      <div className="container stack-28">
        {title && <SectionHead eyebrow={<E k="eyebrow">{eyebrow}</E>} title={<E k="title">{title}</E>} />}
        {text && <E k="text" as="p" className="muted">{text}</E>}
        {token && <OrderStatus token={token} />}
        {!token && offer && !offer.open && (
          <div className="card panel stack-14">
            <h2 className="h3">Online booking is not open yet.</h2>
            <p className="muted">Our sales team can set up your banner today.</p>
            <div className="row-wrap">
              <Link className="btn btn--gradient btn--lg" to="/advertise#start">Request a quote</Link>
              <a className="btn btn--ghost btn--lg" href={`mailto:${STATION.emails.sales}`}>{STATION.emails.sales}</a>
            </div>
          </div>
        )}
        {!token && offer?.open && <BookingForm offer={offer} initialSlot={params.get('slot')} cancelled={params.has('cancelled')} />}
      </div>
    </section>
  );
}
