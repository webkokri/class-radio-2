import { STATION } from '../data/station.js';
import { postApi } from './api.js';

/* Sends a form, in this order:
   1. VITE_FORM_URL, if set (Formspree, Netlify, your own API...)
   2. the Studio backend (`api`), where it appears under Enquiries / Subscribers
   3. otherwise the visitor's email app opens, pre-filled for `to`.
   Returns 'sent' or 'mailto'. */
export async function submitForm({ subject, to = STATION.emails.sales, data, api }) {
  const url = import.meta.env.VITE_FORM_URL;
  if (url) {
    const r = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ subject, ...data, sentAt: new Date().toISOString() }),
    });
    if (!r.ok) throw new Error(`Request failed (${r.status})`);
    return 'sent';
  }
  if (api && (await postApi(api.path, api.body))) return 'sent';
  const body = Object.entries(data)
    .map(([k, v]) => `${k}: ${Array.isArray(v) ? v.join(', ') : v}`)
    .join('\n');
  window.location.href = `mailto:${to}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  return 'mailto';
}
