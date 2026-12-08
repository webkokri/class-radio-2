// Stripe Checkout over its REST API: the customer pays on Stripe's page, so card details never reach this server.
import { createHmac, timingSafeEqual } from 'node:crypto';
import { getSetting } from './db.js';

export async function stripeConfig() {
  const saved = await getSetting('stripe', {});
  const secret = process.env.STRIPE_SECRET_KEY || saved.secret || '';
  return { secret, webhookSecret: process.env.STRIPE_WEBHOOK_SECRET || saved.webhookSecret || '', live: /^(sk|rk)_live_/.test(secret) };
}

// nested objects → Stripe's form encoding: line_items[0][price_data][currency]=cad
const form = (obj, prefix, out = new URLSearchParams()) => {
  for (const [k, v] of Object.entries(obj)) {
    if (v === undefined || v === null || v === '') continue;
    const key = prefix ? `${prefix}[${k}]` : k;
    if (typeof v === 'object') form(v, key, out);
    else out.append(key, String(v));
  }
  return out;
};

export async function stripe(method, path, params, idempotencyKey) {
  const { secret } = await stripeConfig();
  if (!secret) throw Object.assign(new Error('Online payment is not set up.'), { status: 503 });
  const base = (process.env.STRIPE_API_BASE || 'https://api.stripe.com').replace(/\/$/, '');
  const r = await fetch(`${base}/v1/${path}`, {
    method, signal: AbortSignal.timeout(20e3),
    headers: { Authorization: `Bearer ${secret}`, ...(params ? { 'Content-Type': 'application/x-www-form-urlencoded' } : {}), ...(idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : {}) },
    body: params ? form(params) : undefined,
  });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(data.error?.message || `Stripe error ${r.status}`), { status: 502 });
  return data;
}

/** Verifies the Stripe-Signature header against the raw request body (rejects anything older than 5 minutes). */
export function verifySignature(raw, header, secret, nowSeconds = Date.now() / 1000) {
  if (!secret || !header) return false;
  const parts = String(header).split(',').map((p) => p.split('='));
  const t = Number(parts.find((p) => p[0] === 't')?.[1]);
  if (!t || Math.abs(nowSeconds - t) > 300) return false;
  const expected = Buffer.from(createHmac('sha256', secret).update(`${t}.`).update(raw).digest('hex'));
  return parts.some(([k, v]) => k === 'v1' && v && v.length === expected.length && timingSafeEqual(Buffer.from(v), expected));
}
