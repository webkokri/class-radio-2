// Ad booking: public checkout, the Stripe webhook, and the review tools in Studio.
import { all, one, run, uuid, now, logActivity, getSetting, setSetting } from '../lib/db.js';
import { ok, fail, send, readJson, readBuffer, str, isEmail } from '../lib/http.js';
import { adminGuard } from '../lib/guard.js';
import { rateLimit } from '../lib/limit.js';
import * as sales from '../lib/adsales.js';
import { stripe, stripeConfig, verifySignature } from '../lib/stripe.js';
import { mailConfig, sendMail } from '../lib/mail.js';

const day = (v) => (/^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v)) ? v : '');
const webLink = (v) => { try { const u = new URL(str(v, 500)); return u.protocol === 'https:' || u.protocol === 'http:' ? u.href : ''; } catch { return ''; } };
const mask = (k) => (k ? `${k.slice(0, 7)}…${k.slice(-4)}` : '');

export function adsalesRoutes(r) {
  const uploads = rateLimit(8);
  const orders = rateLimit(8);
  const checks = rateLimit(60);
  const { get, post, put, del } = adminGuard(r);
  const log = (c, action, target) => logActivity(c.admin.email, action, target);

  /* ================= public ================= */
  r.get('/api/adsales', async (c) => {
    const s = await sales.getSales();
    const list = (await sales.products({ activeOnly: true })).map((p) => ({ id: p.id, name: p.name, placement: p.placement, days: Number(p.days), price: Number(p.price_cents), description: p.description }));
    send(c.res, 200, { open: await sales.bookingOpen(), currency: s.currency, taxPercent: s.taxPercent, terms: s.terms, today: await sales.today(), placements: sales.PLACEMENTS, products: list }, { 'Cache-Control': 'no-store' });
  });

  r.post('/api/adsales/upload', async (c) => {
    if (uploads(c)) return;
    if (!(await sales.bookingOpen())) return fail(c.res, 403, 'Online booking is not available.');
    const f = sales.saveBanner(await readBuffer(c.req, sales.MAX_BANNER));
    ok(c.res, { url: f.url });
  });

  r.post('/api/adsales/orders', async (c) => {
    if (orders(c)) return;
    if (!(await sales.bookingOpen())) return fail(c.res, 403, 'Online booking is not available.');
    const b = await readJson(c.req);
    const s = await sales.getSales();
    const product = (await sales.products({ activeOnly: true })).find((p) => p.id === b.productId);
    if (!product) return fail(c.res, 400, 'Choose where and how long to advertise.');
    const o = { business: str(b.business, 200), contact: str(b.name, 200), email: str(b.email, 255).toLowerCase(), phone: str(b.phone, 60), link: webLink(b.link), image: str(b.image, 500), alt: str(b.alt, 200), start: day(b.startOn), notes: str(b.notes, 1000) };
    if (!o.business || !o.contact || !isEmail(o.email)) return fail(c.res, 400, 'Business name, your name and a valid email are required.');
    if (!o.link) return fail(c.res, 400, 'Enter the web address your banner should open (starting with https://).');
    if (!sales.bannerExists(o.image)) return fail(c.res, 400, 'Upload your banner image first.');
    const today = await sales.today();
    if (!o.start || o.start < today || o.start > sales.addDays(today, 180)) return fail(c.res, 400, 'Choose a start date within the next six months.');
    if ((await sales.booked(product.placement, o.start, Number(product.days))) >= s.maxPerSlot) return fail(c.res, 409, 'That slot is fully booked for those dates. Try a later start date or another slot.');
    if (!b.acceptTerms) return fail(c.res, 400, 'Please accept the advertising terms.');

    // the price always comes from the server's price list
    const price = Number(product.price_cents);
    const tax = Math.round((price * s.taxPercent) / 100);
    const id = uuid(); const token = sales.newToken();
    await run(`INSERT INTO c1220_ad_orders (id, token, status, product_name, placement, days, price_cents, tax_cents, total_cents, currency, business, contact_name, email, phone, link, image, alt, start_on, notes, created_at)
      VALUES (?,?,'awaiting_payment',?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      [id, token, product.name, product.placement, product.days, price, tax, price + tax, s.currency, o.business, o.contact, o.email, o.phone, o.link, o.image, o.alt, o.start, o.notes, now()]);

    const site = s.siteUrl || String(c.req.headers.origin || '').replace(/\/+$/, '');
    if (!/^https?:\/\//.test(site)) return fail(c.res, 500, 'The website address is not configured.');
    const line = (name, amount) => ({ quantity: 1, price_data: { currency: s.currency, unit_amount: amount, product_data: { name } } });
    try {
      const session = await stripe('POST', 'checkout/sessions', {
        mode: 'payment', customer_email: o.email, client_reference_id: id, metadata: { order_id: id },
        line_items: tax ? [line(`${product.name} — ${o.business}`, price), line(`Tax (${s.taxPercent}%)`, tax)] : [line(`${product.name} — ${o.business}`, price)],
        success_url: `${site}/book-ad?order=${token}`, cancel_url: `${site}/book-ad?cancelled=1`,
      }, `order-${id}`);
      await run('UPDATE c1220_ad_orders SET stripe_session = ? WHERE id = ?', [session.id, id]);
      ok(c.res, { url: session.url, token });
    } catch (e) {
      console.error('[adsales] checkout failed:', e.message);
      await run('DELETE FROM c1220_ad_orders WHERE id = ?', [id]);
      fail(c.res, 502, 'We could not open the payment page. Please try again, or contact our sales team.');
    }
  });

  // the customer's own order, by its private link
  r.get('/api/adsales/orders/:token', async (c) => {
    if (checks(c)) return;
    let o = await sales.orderByToken(c.params.token);
    if (!o) return fail(c.res, 404, 'Order not found.');
    o = await sales.refreshPayment(o);
    send(c.res, 200, { order: { status: o.status, product: o.product_name, business: o.business, total: Number(o.total_cents), currency: o.currency, startOn: o.start_on, endOn: sales.addDays(o.start_on, Number(o.days) - 1), note: o.status === 'rejected' ? o.review_note : '', refunded: !!o.refunded_at, image: o.image } }, { 'Cache-Control': 'no-store' });
  });

  r.post('/api/stripe/webhook', async (c) => {
    const raw = await readBuffer(c.req, 512 * 1024);
    if (!verifySignature(raw, c.req.headers['stripe-signature'], (await stripeConfig()).webhookSecret)) return fail(c.res, 400, 'Bad signature.');
    const event = JSON.parse(raw.toString('utf8'));
    const session = event.data?.object;
    if (['checkout.session.completed', 'checkout.session.async_payment_succeeded'].includes(event.type) && session?.metadata?.order_id) {
      const o = await sales.orderById(session.metadata.order_id);
      if (o && o.stripe_session === session.id) await sales.markPaid(o, session);
    }
    ok(c.res, { received: true });
  });

  /* ================= admin ================= */
  get('/api/admin/adorders', async (c) => {
    const rows = await all("SELECT * FROM c1220_ad_orders WHERE status <> 'expired' ORDER BY created_at DESC LIMIT 500");
    const t = await sales.today();
    ok(c.res, { today: t, placements: sales.PLACEMENTS, orders: rows.map(({ token, ...o }) => ({ ...o, end_on: sales.addDays(o.start_on, Number(o.days) - 1) })) });
  });
  post('/api/admin/adorders/:id/approve', async (c) => {
    const o = await sales.orderById(c.params.id); if (!o) return fail(c.res, 404, 'Not found');
    const run_ = await sales.approve(o, c.admin.email); await log(c, 'approved ad order', o.business); ok(c.res, run_);
  });
  post('/api/admin/adorders/:id/reject', async (c) => {
    const o = await sales.orderById(c.params.id); if (!o) return fail(c.res, 404, 'Not found');
    const b = await readJson(c.req); const note = str(b.note, 600);
    if (!note) return fail(c.res, 400, 'Give a reason — it is sent to the customer.');
    if (b.refund && c.admin.role !== 'admin') return fail(c.res, 403, 'Only administrators can issue refunds.');
    await sales.reject(o, c.admin.email, note, !!b.refund);
    await log(c, b.refund ? 'rejected and refunded ad order' : 'rejected ad order', o.business); ok(c.res);
  });
  post('/api/admin/adorders/:id/check', async (c) => { const o = await sales.orderById(c.params.id); if (!o) return fail(c.res, 404, 'Not found'); ok(c.res, { status: (await sales.refreshPayment(o)).status }); });

  get('/api/admin/adsales', async (c) => {
    const st = await stripeConfig(); const m = await mailConfig();
    ok(c.res, {
      settings: await sales.getSales(), products: await sales.products(), placements: sales.PLACEMENTS, open: await sales.bookingOpen(),
      stripe: { key: mask(st.secret), live: st.live, webhook: !!st.webhookSecret, fromServer: !!process.env.STRIPE_SECRET_KEY },
      mail: { set: !!(m.key && m.from), key: mask(m.key), from: m.from, notify: m.notify },
    });
  });
  put('/api/admin/adsales/settings', async (c) => { await sales.saveSales(await readJson(c.req)); await log(c, 'updated ad sales settings', ''); ok(c.res); }, 'admin');
  put('/api/admin/adsales/stripe', async (c) => {
    const b = await readJson(c.req); const cur = await getSetting('stripe', {});
    const secret = str(b.secret, 300); const webhookSecret = str(b.webhookSecret, 300);
    if (secret && !/^(sk|rk)_(test|live)_\w{10,}$/.test(secret)) return fail(c.res, 400, 'The secret key starts with sk_test_ or sk_live_.');
    if (webhookSecret && !/^whsec_\w{10,}$/.test(webhookSecret)) return fail(c.res, 400, 'The webhook signing secret starts with whsec_.');
    await setSetting('stripe', b.remove ? {} : { secret: secret || cur.secret || '', webhookSecret: webhookSecret || cur.webhookSecret || '' });
    await log(c, b.remove ? 'removed the Stripe keys' : 'saved Stripe keys', ''); ok(c.res);
  }, 'admin');
  put('/api/admin/adsales/mail', async (c) => {
    const b = await readJson(c.req); const cur = await getSetting('mail', {});
    const key = str(b.key, 300); const from = str(b.from, 200); const notify = str(b.notify, 255);
    if (key && !/^re_\w{8,}/.test(key)) return fail(c.res, 400, 'A Resend API key starts with re_.');
    if (notify && !isEmail(notify)) return fail(c.res, 400, 'Enter a valid email for staff notices.');
    await setSetting('mail', b.remove ? {} : { key: key || cur.key || '', from, notify });
    await log(c, 'updated email settings', ''); ok(c.res);
  }, 'admin');
  post('/api/admin/adsales/mail/test', async (c) => ok(c.res, await sendMail(c.admin.email, 'Classic 1220 test email', 'Automatic email is working.')), 'admin');

  const product = (b) => ({ name: str(b.name, 160), placement: sales.PLACEMENTS[b.placement] ? b.placement : '', days: Math.min(366, Math.max(1, Math.round(Number(b.days) || 0))), price_cents: Math.min(10_000_000, Math.max(0, Math.round(Number(b.price_cents) || 0))), description: str(b.description, 400), active: b.active ? 1 : 0 });
  const bad = (p) => (!p.name || !p.placement ? 'Name and slot are required.' : p.active && p.price_cents < 50 ? 'Set a price of at least $0.50 before switching it on.' : '');
  post('/api/admin/adsales/products', async (c) => {
    const p = product(await readJson(c.req)); if (bad(p)) return fail(c.res, 400, bad(p));
    await run('INSERT INTO c1220_ad_products (id, name, placement, days, price_cents, description, active, created_at) VALUES (?,?,?,?,?,?,?,?)', [uuid(), ...Object.values(p), now()]);
    await log(c, 'added ad price', p.name); ok(c.res);
  }, 'admin');
  put('/api/admin/adsales/products/:id', async (c) => {
    const p = product(await readJson(c.req)); if (bad(p)) return fail(c.res, 400, bad(p));
    await run('UPDATE c1220_ad_products SET name=?, placement=?, days=?, price_cents=?, description=?, active=? WHERE id=?', [...Object.values(p), c.params.id]);
    await log(c, 'updated ad price', p.name); ok(c.res);
  }, 'admin');
  del('/api/admin/adsales/products/:id', async (c) => { await run('DELETE FROM c1220_ad_products WHERE id = ?', [c.params.id]); await log(c, 'deleted ad price', c.params.id); ok(c.res); }, 'admin');
}
