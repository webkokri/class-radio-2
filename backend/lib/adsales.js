// Self-serve advertising: price list, orders, payment confirmation, review and going live.
import fs from 'node:fs';
import path from 'node:path';
import { randomBytes } from 'node:crypto';
import { all, one, run, uuid, now, getSetting, setSetting } from './db.js';
import { UPLOAD_DIR, saveUpload, removeUpload } from './media.js';
import { stripe, stripeConfig } from './stripe.js';
import { mailConfig, sendMail } from './mail.js';
import { getRadio, localClock } from './radio.js';

export const PLACEMENTS = {
  leaderboard: { label: 'Leaderboard', size: '728 × 90', where: 'Top of every page' },
  rectangle: { label: 'Rectangle', size: '300 × 250', where: 'Niagara Today widgets (home and traffic pages)' },
  footer: { label: 'Footer banner', size: '1000 × 200', where: 'Bottom of every page' },
};
export const MAX_BANNER = 2 * 1024 * 1024;
const DEFAULTS = { enabled: true, currency: 'cad', taxPercent: 13, maxPerSlot: 4, siteUrl: '', terms: 'Banners are reviewed before they go live. If we cannot run your advertisement, your payment is refunded in full.' };

export const getSales = async () => ({ ...DEFAULTS, ...(await getSetting('adsales', {})) });
export async function saveSales(b) {
  const cur = await getSales();
  const site = /^https?:\/\/[^\s/]+/.test(b.siteUrl || '') ? String(b.siteUrl).replace(/\/+$/, '').slice(0, 200) : '';
  const next = {
    enabled: b.enabled !== false,
    currency: ['cad', 'usd'].includes(b.currency) ? b.currency : cur.currency,
    taxPercent: Math.min(30, Math.max(0, Number(b.taxPercent) || 0)),
    maxPerSlot: Math.min(20, Math.max(1, Math.round(Number(b.maxPerSlot) || cur.maxPerSlot))),
    siteUrl: site,
    terms: String(b.terms ?? cur.terms).slice(0, 1000),
  };
  await setSetting('adsales', next);
  return next;
}

export const products = async ({ activeOnly = false } = {}) =>
  (await all('SELECT * FROM c1220_ad_products ORDER BY placement, days, price_cents')).filter((p) => !activeOnly || (Number(p.active) && Number(p.price_cents) >= 50));

export async function bookingOpen() {
  return (await getSales()).enabled && !!(await stripeConfig()).secret && (await products({ activeOnly: true })).length > 0;
}

/* Three starter rows with no price: the admin team sets prices and switches them on. */
export async function seedProducts() {
  if (await getSetting('adsales_seeded')) return;
  for (const [key, p] of Object.entries(PLACEMENTS)) {
    await run('INSERT INTO c1220_ad_products (id, name, placement, days, price_cents, description, active, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)', [uuid(), `${p.label} · 30 days`, key, 30, 0, p.where, 0, now()]);
  }
  await setSetting('adsales_seeded', true);
}

export const today = async () => localClock((await getRadio()).timezone).date;
export const addDays = (day, n) => new Date(Date.parse(`${day}T12:00:00Z`) + n * 864e5).toISOString().slice(0, 10);

/** How many advertisers already hold this slot during the period (running campaigns + paid orders awaiting review). */
export async function booked(placement, from, days, exceptOrder) {
  const to = addDays(from, days - 1);
  const overlaps = (a, b) => (!a || a <= to) && (!b || b >= from);
  const campaigns = (await all('SELECT starts_on, ends_on FROM c1220_campaigns WHERE placement = ? AND active = 1', [placement])).filter((c) => overlaps(c.starts_on, c.ends_on));
  const waiting = (await all("SELECT id, start_on, days FROM c1220_ad_orders WHERE placement = ? AND status = 'pending_review'", [placement]))
    .filter((o) => o.id !== exceptOrder && overlaps(o.start_on, addDays(o.start_on, Number(o.days) - 1)));
  return campaigns.length + waiting.length;
}

export const money = (cents, currency) => new Intl.NumberFormat('en-CA', { style: 'currency', currency: currency.toUpperCase() }).format(cents / 100);

export function saveBanner(buf) {
  if (!buf.length) throw Object.assign(new Error('No file received.'), { status: 400 });
  const png = buf[0] === 0x89 && buf[1] === 0x50; const jpg = buf[0] === 0xff && buf[1] === 0xd8;
  const gif = buf.toString('ascii', 0, 3) === 'GIF'; const webp = buf.toString('ascii', 8, 12) === 'WEBP';
  if (!(png || jpg || gif || webp)) throw Object.assign(new Error('Upload your banner as a JPG, PNG, GIF or WebP image.'), { status: 415 });
  return saveUpload(buf, 'adbanner');
}
const isBannerUrl = (u) => /^\/uploads\/[a-z0-9]+-[a-f0-9]+-adbanner\.(jpg|png|gif|webp)$/.test(u);
export const bannerExists = (u) => isBannerUrl(u) && fs.existsSync(path.join(UPLOAD_DIR(), path.basename(u)));

export const orderByToken = (token) => one('SELECT * FROM c1220_ad_orders WHERE token = ?', [token]);
export const orderById = (id) => one('SELECT * FROM c1220_ad_orders WHERE id = ?', [id]);
export const newToken = () => randomBytes(24).toString('base64url');

const statusLink = async (order) => {
  const { siteUrl } = await getSales();
  return siteUrl ? `\n\nCheck your order any time: ${siteUrl}/book-ad?order=${order.token}` : '';
};

/** Marks an order paid exactly once, after checking the amount Stripe collected. */
export async function markPaid(order, session) {
  if (order.status !== 'awaiting_payment') return false;
  if (session.payment_status !== 'paid') return false; // not paid yet
  if (Number(session.amount_total) !== Number(order.total_cents) || String(session.currency).toLowerCase() !== order.currency) {
    console.error('[adsales] payment did not match order', order.id, session.payment_status, session.amount_total, session.currency);
    return false;
  }
  await run("UPDATE c1220_ad_orders SET status = 'pending_review', paid_at = ?, stripe_payment = ? WHERE id = ? AND status = 'awaiting_payment'",
    [now(), String(session.payment_intent || ''), order.id]);
  const total = money(order.total_cents, order.currency);
  await sendMail(order.email, 'We received your advertising order',
    `Hi ${order.contact_name},\n\nThank you. We received your payment of ${total} for "${order.product_name}". Our team will review your banner and email you when it is approved.${await statusLink(order)}\n\nClassic 1220 AM`);
  const { notify } = await mailConfig();
  if (notify) await sendMail(notify, `New paid ad order: ${order.business}`, `${order.business} paid ${total} for "${order.product_name}". Review it in Studio under Ad orders.`);
  return true;
}

/** Ask Stripe directly (covers a delayed or missing webhook). */
export async function refreshPayment(order) {
  if (order.status !== 'awaiting_payment' || !order.stripe_session) return order;
  try {
    const session = await stripe('GET', `checkout/sessions/${encodeURIComponent(order.stripe_session)}`);
    if (await markPaid(order, session)) return orderById(order.id);
  } catch (e) { console.error('[adsales] could not check payment:', e.message); }
  return order;
}

export async function approve(order, adminEmail) {
  if (order.status !== 'pending_review') throw Object.assign(new Error('Only paid orders waiting for review can be approved.'), { status: 409 });
  const t = await today();
  const start = order.start_on > t ? order.start_on : t;   // approved late → the full run still starts now
  const end = addDays(start, Number(order.days) - 1);
  const campaignId = uuid();
  await run('INSERT INTO c1220_campaigns (id, advertiser, placement, image, link, alt, starts_on, ends_on, active, impressions, clicks, created_at) VALUES (?,?,?,?,?,?,?,?,1,0,0,?)',
    [campaignId, order.business, order.placement, order.image, order.link, order.alt || order.business, start, end, now()]);
  await run("UPDATE c1220_ad_orders SET status = 'approved', start_on = ?, campaign_id = ?, reviewed_by = ?, reviewed_at = ? WHERE id = ?", [start, campaignId, adminEmail, now(), order.id]);
  await sendMail(order.email, 'Your advertisement is approved',
    `Hi ${order.contact_name},\n\nGood news: your banner for ${order.business} is approved. It runs from ${start} to ${end}.${await statusLink(order)}\n\nClassic 1220 AM`);
  return { start, end };
}

export async function reject(order, adminEmail, note, refund) {
  if (!['pending_review', 'rejected'].includes(order.status)) throw Object.assign(new Error('This order cannot be rejected.'), { status: 409 });
  if (refund) {
    if (order.refunded_at) throw Object.assign(new Error('This order was already refunded.'), { status: 409 });
    await stripe('POST', 'refunds', { payment_intent: order.stripe_payment }, `refund-${order.id}`);   // throws → order stays unchanged
  }
  await run("UPDATE c1220_ad_orders SET status = 'rejected', reviewed_by = ?, reviewed_at = ?, review_note = ?, refunded_at = ? WHERE id = ?",
    [adminEmail, now(), note, refund ? now() : order.refunded_at || null, order.id]);
  await sendMail(order.email, 'About your advertising order',
    `Hi ${order.contact_name},\n\nWe are not able to run the banner for ${order.business}.\n\nReason: ${note}\n\n${refund ? `We refunded ${money(order.total_cents, order.currency)} to your card; it can take several business days to appear.` : 'Our sales team will contact you about your payment.'}\n\nClassic 1220 AM`);
}

/** Drop unpaid orders after two days, and banner uploads nobody ordered. */
export async function cleanupOrders() {
  const cutoff = new Date(Date.now() - 48 * 3600e3).toISOString();
  for (const o of await all("SELECT * FROM c1220_ad_orders WHERE status = 'awaiting_payment' AND created_at < ?", [cutoff])) {
    const fresh = await refreshPayment(o);
    if (fresh.status === 'awaiting_payment') await run("UPDATE c1220_ad_orders SET status = 'expired' WHERE id = ?", [o.id]);
  }
  if (!fs.existsSync(UPLOAD_DIR())) return;
  for (const file of fs.readdirSync(UPLOAD_DIR()).filter((f) => isBannerUrl(`/uploads/${f}`))) {
    if (Date.now() - fs.statSync(path.join(UPLOAD_DIR(), file)).mtimeMs < 48 * 3600e3) continue;
    const used = await one("SELECT id FROM c1220_ad_orders WHERE image = ? AND status <> 'expired'", [`/uploads/${file}`]);
    if (!used && !(await one('SELECT id FROM c1220_campaigns WHERE image = ?', [`/uploads/${file}`]))) removeUpload(file);
  }
}
