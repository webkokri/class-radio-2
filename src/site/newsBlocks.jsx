/* News and blog articles written in Studio (by staff or the AI blog). */
import { Fragment, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { SectionHead } from '../components/ui.jsx';
import { AdSlot } from '../components/Widgets.jsx';

const BASE = (import.meta.env.VITE_API_URL || '/api').replace(/\/$/, '');
const E = ({ k, children, as: Tag = 'span', ...p }) => <Tag data-pb-edit={k} {...p}>{children}</Tag>;
export const articleDate = (iso) => new Date(iso).toLocaleDateString('en-CA', { month: 'short', day: 'numeric', year: 'numeric' });

export function useArticles(query = '') {
  const [list, setList] = useState(null);
  useEffect(() => {
    let live = true;
    fetch(`${BASE}/articles${query}`)
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error('unavailable'))))
      .then((d) => live && setList(d.articles || []))
      .catch(() => live && setList([]));
    return () => { live = false; };
  }, [query]);
  return list;
}

export function ArticleCard({ a }) {
  return (
    <Link to={`/news/${a.slug}`} className="card lift episode newscard">
      {a.heroImage && <img src={a.heroImage} alt="" loading="lazy" />}
      <div className="episode__body">
        <span className="eyebrow">{a.category}</span>
        <h3 className="h3">{a.title}</h3>
        <p className="muted small">{a.dek}</p>
        <span className="muted small">{articleDate(a.publishedAt)} · {a.readMinutes} min read</span>
      </div>
    </Link>
  );
}

export function NewsList({ eyebrow = 'NEWS & STORIES', title = 'From the Classic 1220 newsroom' }) {
  const list = useArticles();
  const [cat, setCat] = useState('All');
  const cats = ['All', ...new Set((list || []).map((a) => a.category))];
  const shown = (list || []).filter((a) => cat === 'All' || a.category === cat);
  return (
    <section className="section section--tight-top">
      <div className="container stack-28">
        <SectionHead eyebrow={<E k="eyebrow">{eyebrow}</E>} title={<E k="title">{title}</E>} />
        {cats.length > 2 && (
          <div className="chips" role="group" aria-label="Category">
            {cats.map((c) => <button key={c} type="button" className={`chip-btn ${c === cat ? 'is-active' : ''}`} aria-pressed={c === cat} onClick={() => setCat(c)}>{c}</button>)}
          </div>
        )}
        {list?.length === 0 && <p className="muted">No stories yet — check back soon.</p>}
        <div className="grid grid--auto">
          {shown.map((a, i) => (
            <Fragment key={a.id}>
              <ArticleCard a={a} />
              {/* a banner across the grid after every sixth story (and after the third on a short list) */}
              {(i + 1) % 6 === 0 || (shown.length < 6 && i === 2) ? <div className="newsgrid__ad"><AdSlot size="leaderboard" /></div> : null}
            </Fragment>
          ))}
        </div>
      </div>
    </section>
  );
}

export function LatestNews({ eyebrow = 'LATEST', title = 'News & stories', linkText = 'All stories →' }) {
  const list = useArticles('?limit=3');
  if (!list?.length) return <section className="container pb-hint-quiet" />;
  return (
    <section className="section section--tight-top">
      <div className="container stack-28">
        <SectionHead eyebrow={<E k="eyebrow">{eyebrow}</E>} title={<E k="title">{title}</E>}>
          {linkText && <Link className="btn btn--ghost" to="/news"><E k="linkText">{linkText}</E></Link>}
        </SectionHead>
        <div className="grid grid--auto">{list.map((a) => <ArticleCard key={a.id} a={a} />)}</div>
      </div>
    </section>
  );
}
