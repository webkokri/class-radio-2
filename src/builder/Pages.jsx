import { useEffect, useMemo, useState } from 'react';
import NotFound from '../pages/NotFound.jsx';
import { PageRender } from './Render.jsx';
import { BUILTIN_PAGES } from './schema.js';

/* A page that ships with the site, drawn from its builder layout. */
export function BuiltinPage({ slug }) {
  const tree = useMemo(() => BUILTIN_PAGES[slug].build(), [slug]);
  return <PageRender tree={tree} />;
}

/* A page published from the page builder. It replaces the built-in page at the same address. */
export function CustomPage({ slug, onBare }) {
  const [state, setState] = useState({ page: null, failed: false });

  useEffect(() => {
    const ctrl = new AbortController();
    const base = (import.meta.env.VITE_API_URL || '/api').replace(/\/$/, '');
    setState({ page: null, failed: false });
    fetch(`${base}/pages/${encodeURIComponent(slug)}`, { signal: ctrl.signal })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((page) => {
        setState({ page, failed: false });
        onBare(page.settings?.layout === 'canvas');
        document.title = `${page.title} — Classic 1220 AM CFAJ`;
      })
      .catch((e) => e.name !== 'AbortError' && setState({ page: null, failed: true }));
    return () => {
      ctrl.abort();
      onBare(false);
    };
  }, [slug, onBare]);

  if (state.failed) return BUILTIN_PAGES[slug] ? <BuiltinPage slug={slug} /> : <NotFound />;
  if (!state.page) return <div className="container" style={{ minHeight: '60vh' }} aria-busy="true" />;
  return <PageRender tree={state.page.tree} />;
}
