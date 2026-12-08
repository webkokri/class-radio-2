// Per-IP request limit, per minute. Returns true (and answers 429) when the caller is over it.
import { fail, clientIp } from './http.js';

export function rateLimit(max) {
  const hits = new Map();
  return (c) => {
    const k = clientIp(c.req); const t = Date.now(); const h = hits.get(k);
    const next = h && t - h.t < 60e3 ? { n: h.n + 1, t: h.t } : { n: 1, t };
    if (hits.size > 5000) hits.clear();
    hits.set(k, next);
    if (next.n > max) { fail(c.res, 429, 'Too many requests. Try again in a minute.'); return true; }
    return false;
  };
}
