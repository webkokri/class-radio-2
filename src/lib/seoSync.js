/* Keeps the page's title, meta tags, structured data, custom CSS and custom scripts in step with Studio → SEO.
   The server already wrote them into the HTML; this refreshes them on every page change and the moment Studio saves. */
const BASE = (import.meta.env.VITE_API_URL || '/api').replace(/\/$/, '');
const seen = { head: null, body: null };
let timer = 0;
let current = '';

const parse = (html) => { const t = document.createElement('template'); t.innerHTML = html; return t.content; };

// scripts made with innerHTML never run, so rebuild them
function live(node) {
  if (node.nodeName !== 'SCRIPT') return node;
  const s = document.createElement('script');
  for (const a of node.attributes) s.setAttribute(a.name, a.value);
  s.text = node.textContent;
  return s;
}

function swapBlock(name, parent, html, first) {
  const re = new RegExp(`<!--seo:${name}-->([\\s\\S]*?)<!--/seo:${name}-->`);
  const inner = re.exec(html)?.[1] ?? '';
  const prev = seen[name];
  seen[name] = inner;
  if (prev === null && first) return;            // the server already put the first copy on the page
  if (prev === inner) return;
  const w = document.createTreeWalker(parent, NodeFilter.SHOW_COMMENT);
  let start = null; let end = null;
  for (let n = w.nextNode(); n; n = w.nextNode()) { if (n.data === `seo:${name}`) start = n; else if (n.data === `/seo:${name}`) end = n; }
  if (start && end) { while (start.nextSibling && start.nextSibling !== end) start.nextSibling.remove(); }
  else { start = document.createComment(`seo:${name}`); end = document.createComment(`/seo:${name}`); parent.append(start, end); }
  const frag = parse(inner);
  for (const n of [...frag.childNodes]) frag.replaceChild(live(n), n);
  end.before(frag);
}

export async function syncSeo(pathname = window.location.pathname) {
  current = pathname;
  try {
    const r = await fetch(`${BASE}/seo?path=${encodeURIComponent(pathname)}&origin=${encodeURIComponent(window.location.origin)}`, { cache: 'no-store' });
    if (!r.ok || pathname !== current) return;
    const d = await r.json();
    const first = seen.head === null;
    const tags = d.head.replace(/<!--seo:head-->[\s\S]*?<!--\/seo:head-->/, '');
    const key = tags;
    if (syncSeo.last !== key) {
      syncSeo.last = key;
      const frag = parse(tags);
      const old = [...document.head.querySelectorAll('[data-seo]')].filter((n) => n.tagName !== 'TITLE');
      for (const n of [...frag.childNodes]) frag.replaceChild(live(n), n);
      old.forEach((n) => n.remove());
      document.head.append(frag);
    }
    document.title = d.title;
    swapBlock('head', document.head, d.head, first);
    swapBlock('body', document.body, d.body, first);
  } catch { /* offline or no backend: keep what the page has */ }
}

/** Re-checks the tags soon (several saves in a row become one fetch). */
export const syncSoon = () => { clearTimeout(timer); timer = setTimeout(() => syncSeo(window.location.pathname), 250); };

let es;
export function watchSeo() {
  if (es || typeof EventSource === 'undefined') return;
  let first = true;
  es = new EventSource(`${BASE}/seo/live`);
  es.addEventListener('seo', () => { if (first) { first = false; return; } syncSoon(); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) syncSoon(); });
}
