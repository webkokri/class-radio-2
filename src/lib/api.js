const BASE = (import.meta.env.VITE_API_URL || '/api').replace(/\/$/, '');

const isJson = (r) => (r.headers.get('content-type') || '').includes('application/json');

/* Posts to the Studio backend. Returns false when there is no backend (static hosting),
   true on success, and throws the server's message for validation or rate-limit errors. */
export async function postApi(path, body) {
  let r;
  try {
    r = await fetch(BASE + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  } catch {
    return false;
  }
  if (!isJson(r)) return false;
  const data = await r.json().catch(() => null);
  if (r.ok) return data?.ok === true;
  if (data?.error && typeof data.error === 'string') throw new Error(data.error);
  return false;
}

/* Published content and page-builder addresses, or null if the backend is not available. */
export async function fetchContent(timeoutMs = 2500) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const r = await fetch(`${BASE}/content`, { signal: ctrl.signal });
    if (!r.ok || !isJson(r)) return null;
    const data = await r.json();
    return data.content ? data : null;
  } catch {
    return null;
  } finally {
    clearTimeout(t);
  }
}
