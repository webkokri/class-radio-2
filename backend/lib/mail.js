// Optional automatic email through Resend (https://resend.com). Without a key nothing is sent.
import { getSetting } from './db.js';

export async function mailConfig() {
  const saved = await getSetting('mail', {});
  return { key: process.env.RESEND_API_KEY || saved.key || '', from: process.env.MAIL_FROM || saved.from || '', notify: saved.notify || '' };
}

export async function sendMail(to, subject, text) {
  const { key, from } = await mailConfig();
  if (!key || !from || !to) return { sent: false };
  try {
    const base = (process.env.RESEND_BASE_URL || 'https://api.resend.com').replace(/\/$/, '');
    const r = await fetch(`${base}/emails`, {
      method: 'POST', signal: AbortSignal.timeout(10e3),
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from, to: [to], subject, text }),
    });
    if (!r.ok) console.error('[mail]', r.status, (await r.text()).slice(0, 200));
    return { sent: r.ok };
  } catch (e) {
    console.error('[mail]', e.message);
    return { sent: false };
  }
}
