import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import Hero from '../components/Hero.jsx';
import { Subscribe } from '../components/Sections.jsx';
import { PlayIcon } from '../components/ui.jsx';
import * as B from '../site/blocks.jsx';
import * as R from '../site/radioBlocks.jsx';
import { LatestNews, NewsList } from '../site/newsBlocks.jsx';
import { AdBooking } from '../site/booking.jsx';
import { cleanCustomHtml, cleanHtml } from './sanitize.js';

const A = ({ href, children, ...p }) => (/^(https?:|mailto:|tel:|#)/.test(href || '') ? <a href={href} {...p}>{children}</a> : <Link to={href || '/'} {...p}>{children}</Link>);
const Hint = ({ children }) => <div className="pb-hint">{children}</div>;
const BTN = { red: 'btn btn--gradient', ink: 'btn btn--dark', amber: 'btn btn--amber', white: 'btn btn--white', outline: 'btn btn--outline' };
const { ContactForm } = B;

/* widget type → the site's own block */
const SITE_BLOCKS = {
  heroBanner: Hero, pageHead: B.PageHead, shows: B.ShowsSchedule, listen: B.ListenBanner, hosts: B.HostsGrid, welcome: B.WelcomeStory,
  aboutText: B.AboutText, careersListen: B.CareersListen, jobs: B.JobList, departments: B.DepartmentsSection, contactArea: B.ContactArea,
  privacy: B.PrivacyText, today: B.TodaySection, traffic: B.TrafficImages, adPoints: B.AdPoints, adHero: B.AdHero, adMap: B.AdMapSection,
  adWhy: B.AdWhy, adOptions: B.AdOptions, adPackages: B.AdPackages, adSteps: B.AdSteps, adQuote: B.AdQuote, cta: B.CtaBand,
  sponsors: B.SponsorStrip, adBanner: B.AdBanner,
  newsList: NewsList, latestNews: LatestNews, adBooking: AdBooking, scheduleGrid: R.ScheduleGrid, recentTracks: R.RecentTracks, songRequest: R.SongRequest, episodes: R.Episodes,
};

function Video({ s, editor }) {
  const url = String(s.url || '').trim();
  const yt = url.match(/(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([\w-]{11})/);
  const vimeo = url.match(/vimeo\.com\/(\d+)/);
  const frame = yt ? `https://www.youtube-nocookie.com/embed/${yt[1]}` : vimeo ? `https://player.vimeo.com/video/${vimeo[1]}` : null;
  if (!url) return <div className="pb-in">{editor && <Hint>Add a video link in the settings panel.</Hint>}</div>;
  return (
    <div className="pb-in">
      {frame ? <iframe src={frame} title="Video" allow="encrypted-media; picture-in-picture; fullscreen" allowFullScreen />
        : <video src={url} poster={s.poster || undefined} controls playsInline autoPlay={!!s.autoplay && !editor} muted={!!s.autoplay} />}
    </div>
  );
}

function Counter({ s, editor }) {
  const [n, setN] = useState(editor ? +s.number : 0);
  const ref = useRef();
  useEffect(() => {
    if (editor || !ref.current) { setN(+s.number); return undefined; }
    const target = +s.number || 0;
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return; io.disconnect();
      const t0 = performance.now();
      const step = (t) => { const k = Math.min(1, (t - t0) / 1400); setN(Math.round(target * (1 - (1 - k) ** 3))); if (k < 1) requestAnimationFrame(step); };
      requestAnimationFrame(step);
    }, { threshold: 0.4 });
    io.observe(ref.current); return () => io.disconnect();
  }, [s.number, editor]);
  return (
    <div className="pb-in" ref={ref}>
      <div className="pb-ct-num">{s.prefix}{n.toLocaleString()}{s.suffix}</div>
      <div className="pb-ct-label" data-pb-edit="label">{s.label}</div>
    </div>
  );
}

function Accordion({ s, editor }) {
  const [open, setOpen] = useState(s.openFirst ? 0 : -1);
  return (
    <div className="pb-in pb-acc">
      {(s.items || []).map((it, i) => (
        <div key={i} className={`pb-acc-item ${open === i || editor ? 'open' : ''}`}>
          <button type="button" className="pb-acc-head" aria-expanded={open === i} onClick={() => setOpen(open === i ? -1 : i)}>{it.title}<span aria-hidden="true">{open === i ? '−' : '+'}</span></button>
          {(open === i || editor) && <div className="pb-acc-body">{it.body}</div>}
        </div>
      ))}
    </div>
  );
}

/** The inner content of one widget. The wrapper (class, data attributes) is added by Render.jsx. */
export function WidgetBody({ node, editor }) {
  const s = node.s;
  switch (node.type) {
    case 'heading': { const Tag = ['h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'div'].includes(s.tag) ? s.tag : 'h2'; const el = <Tag className="pb-in" data-pb-edit="text">{s.text}</Tag>; return s.link && !editor ? <A href={s.link} className="pb-linkwrap">{el}</A> : el; }
    case 'text': return <div className="pb-in pb-text" data-pb-edit="html" data-pb-rich="1" dangerouslySetInnerHTML={{ __html: cleanHtml(s.html) }} />;
    case 'image': {
      if (!s.src) return editor ? <div className="pb-in"><Hint>🖼 Choose an image in the settings panel</Hint></div> : null;
      const img = <img src={s.src} alt={s.alt || ''} loading="lazy" />;
      return <figure className="pb-in" style={{ margin: 0 }}>{s.link && !editor ? <A href={s.link}>{img}</A> : img}{s.caption && <figcaption className="muted small" data-pb-edit="caption">{s.caption}</figcaption>}</figure>;
    }
    case 'button': { const ic = s.icon === 'play' ? <PlayIcon size={14} /> : s.icon === 'arrow' ? <span aria-hidden="true">→</span> : null; const cls = `pb-in ${BTN[s.variant] || BTN.red} ${s.size === 'lg' ? 'btn--lg' : s.size === 'sm' ? 'pb-btn-sm' : ''}`; const body = <>{ic}<span data-pb-edit="text">{s.text}</span></>;
      return editor ? <span className={cls} role="button">{body}</span> : <A href={s.link || '#'} className={cls} {...(s.newTab ? { target: '_blank', rel: 'noopener noreferrer' } : {})}>{body}</A>; }
    case 'spacer': return <div className="pb-in" aria-hidden="true" />;
    case 'divider': return <hr className="pb-in" />;
    case 'video': return <Video s={s} editor={editor} />;
    case 'gallery': return <div className="pb-in">{(s.images || []).filter((i) => i.src).map((i, n) => <img key={n} src={i.src} alt={i.alt || ''} loading="lazy" />)}{!(s.images || []).some((i) => i.src) && editor && <Hint>Add images in the settings panel</Hint>}</div>;
    case 'hero': {
      const bg = s.bgImage ? `linear-gradient(rgba(26,12,52,${(+s.overlay || 0) / 100}), rgba(26,12,52,${(+s.overlay || 0) / 100})), url("${s.bgImage}") center/cover` : `linear-gradient(rgba(26,12,52,${Math.max(0.2, (+s.overlay || 0) / 100)}), rgba(26,12,52,.95)), #3e1c78`;
      return (
        <div className="pb-in pb-hero" style={{ background: bg }}>
          <div className="pb-hero-inner">
            {s.eyebrow && <span className="eyebrow eyebrow--gold" data-pb-edit="eyebrow">{s.eyebrow}</span>}
            <h1 className="pb-hero-title" data-pb-edit="title">{s.title}</h1>
            {s.subtitle && <p className="pb-hero-sub" data-pb-edit="subtitle">{s.subtitle}</p>}
            <div className="pb-hero-btns">
              {s.btn1Text && (editor ? <span className="btn btn--gradient btn--lg">{s.btn1Text}</span> : <A href={s.btn1Link} className="btn btn--gradient btn--lg">{s.btn1Text}</A>)}
              {s.btn2Text && (editor ? <span className="btn btn--outline btn--lg" style={{ color: '#fff' }}>{s.btn2Text}</span> : <A href={s.btn2Link} className="btn btn--outline btn--lg" style={{ color: '#fff' }}>{s.btn2Text}</A>)}
            </div>
          </div>
        </div>
      );
    }
    case 'iconbox': { const inner = <><div className="pb-ib-icon">{s.icon}</div><h3 className="pb-ib-title" data-pb-edit="title">{s.title}</h3><p data-pb-edit="text">{s.text}</p></>; return <div className="pb-in pb-ib">{s.link && !editor ? <A href={s.link}>{inner}</A> : inner}</div>; }
    case 'iconlist': return <ul className="pb-in pb-il">{(s.items || []).map((it, i) => <li key={i}><span className="pb-il-icon">{it.icon}</span><span>{it.text}</span></li>)}</ul>;
    case 'counter': return <Counter s={s} editor={editor} />;
    case 'accordion': return <Accordion s={s} editor={editor} />;
    case 'testimonial': return <figure className="pb-in pb-tm">{s.image && <img className="pb-tm-img" src={s.image} alt="" />}<blockquote className="pb-tm-quote" data-pb-edit="quote">{s.quote}</blockquote><figcaption><strong data-pb-edit="name">{s.name}</strong><span> {s.role}</span></figcaption></figure>;
    case 'html': return <div className="pb-in" dangerouslySetInnerHTML={{ __html: cleanCustomHtml(s.code) }} />;
    case 'newsletter': return <div className="pb-in panel panel--gradient stack-14"><Subscribe /></div>;
    case 'contact': return <ContactForm eyebrow={s.eyebrow} buttonText={s.buttonText} className="pb-in" />;
    default: {
      const Block = SITE_BLOCKS[node.type];
      return Block ? <Block {...s} /> : <Hint>Unknown widget “{node.type}”</Hint>;
    }
  }
}
