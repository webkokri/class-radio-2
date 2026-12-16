import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import Markdown from '../components/Markdown.jsx';
import { AdSlot } from '../components/Widgets.jsx';
import { ArticleCard, articleDate } from '../site/newsBlocks.jsx';
import NotFound from './NotFound.jsx';

/* The story text with display ads between the paragraphs: one after the opening, and another further down a long story. */
function BodyWithAds({ source }) {
  const blocks = source.split(/\n{2,}/).filter((b) => b.trim());
  const spots = new Set([Math.min(2, blocks.length - 1)]);
  if (blocks.length > 9) spots.add(Math.floor(blocks.length * 0.65));
  const out = [];
  let from = 0;
  [...spots].sort((x, y) => x - y).forEach((at, k) => {
    out.push(<Markdown key={`t${k}`} source={blocks.slice(from, at + 1).join('\n\n')} />);
    out.push(<div key={`a${k}`} className="article__ad"><AdSlot size="rectangle" pitch="Reach Niagara readers here" /></div>);
    from = at + 1;
  });
  out.push(<Markdown key="end" source={blocks.slice(from).join('\n\n')} />);
  return out;
}

export default function Article() {
  const { slug } = useParams();
  const [state, setState] = useState({ data: null, missing: false });
  useEffect(() => {
    const base = (import.meta.env.VITE_API_URL || '/api').replace(/\/$/, '');
    setState({ data: null, missing: false });
    fetch(`${base}/articles/${encodeURIComponent(slug)}`)
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error('missing'))))
      .then((data) => {
        setState({ data, missing: false });
        document.title = `${data.article.title} — Classic 1220 AM CFAJ`;
      })
      .catch(() => setState({ data: null, missing: true }));
  }, [slug]);

  if (state.missing) return <NotFound />;
  if (!state.data) return <div className="container" style={{ minHeight: '60vh' }} aria-busy="true" />;
  const { article: a, related } = state.data;
  return (
    <>
      <article className="container article">
        <nav aria-label="Breadcrumb" className="crumbs"><Link to="/">Home</Link><span aria-hidden="true">/</span><Link to="/news">News</Link></nav>
        <span className="eyebrow">{a.category}</span>
        <h1 className="page-header__title">{a.title}</h1>
        {a.dek && <p className="article__dek">{a.dek}</p>}
        <p className="muted small">{[a.author, articleDate(a.publishedAt), `${a.readMinutes} min read`].filter(Boolean).join(' · ')}</p>
        {a.heroImage && <img className="article__hero" src={a.heroImage} alt="" />}
        <div className="article__body"><BodyWithAds source={a.content} /></div>
        {a.tags.includes('ai-generated') && <p className="muted small">This article was written with the help of AI.</p>}
      </article>
      {related.length > 0 && (
        <section className="section section--tight-top">
          <div className="container stack-18">
            <h2 className="h3">More stories</h2>
            <div className="grid grid--auto">{related.map((r) => <ArticleCard key={r.id} a={r} />)}</div>
          </div>
        </section>
      )}
    </>
  );
}
