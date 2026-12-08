/* Every part of the built-in pages, as blocks the page builder can place, move and edit.
   `data-pb-edit="name"` marks text that can be typed on directly in the editor; list content and images come from the CMS. */
import { useState } from 'react';
import { Link } from 'react-router-dom';
import AdMap from '../components/AdMap.jsx';
import { ShowCard, Subscribe } from '../components/Sections.jsx';
import { AdSlot, NiagaraToday } from '../components/Widgets.jsx';
import { SectionHead, SmartImage, Sponsors } from '../components/ui.jsx';
import { usePlayer } from '../context/PlayerContext.jsx';
import { AD_BUDGETS, AD_OPTIONS, AD_PACKAGES, AD_STEPS, AD_WHY } from '../data/advertise.js';
import {
  ABOUT_HISTORY, AD_POINTS, BUMPERS, CAREERS, GRADIENTS, HOSTS, HOST_SHOW_SLUG, PRIVACY, SHOWS, SPONSORS, STATION, STORY, TRAFFIC, TRIBUTE,
} from '../data/station.js';
import { submitForm } from '../lib/submitForm.js';
import { setPkg, toggle, useAdSelection } from './adStore.js';

const tel = () => `tel:${STATION.phone.replace(/\D/g, '')}`;
const E = ({ k, children, as: Tag = 'span', ...p }) => <Tag data-pb-edit={k} {...p}>{children}</Tag>;
const toneClass = { none: '', solid: 'section--solid', soft: 'band-soft' };

/* A button or link whose label is editable and whose target is a page, anchor or web address. */
const Btn = ({ k, text, href, className }) => {
  if (!text) return null;
  const body = <E k={k}>{text}</E>;
  if (/^(https?:|mailto:|tel:|sms:|#)/.test(href || '')) return <a className={className} href={href}>{body}</a>;
  return <Link className={className} to={href || '/'}>{body}</Link>;
};

export function PageHead({ eyebrow = 'Page', title = 'Page title', text = '' }) {
  return (
    <section className="page-header">
      <div className="container stack-14">
        <nav aria-label="Breadcrumb" className="crumbs">
          <Link to="/">Home</Link>
          <span aria-hidden="true">/</span>
          <E k="eyebrow">{eyebrow}</E>
        </nav>
        <E k="title" as="h1" className="page-header__title">{title}</E>
        {text && <E k="text" as="p" className="muted">{text}</E>}
      </div>
    </section>
  );
}

export function ShowsSchedule({ eyebrow = 'ON AIR @ CLASSIC 1220', title = 'Our shows', noticeTag = 'RETURNS SOON', noticeText = 'is coming back to the Classic 1220 line-up.', noticeLink = '/on-air/ella-mack' }) {
  const [tab, setTab] = useState('weekdays');
  const list = SHOWS[tab] || [];
  const offset = tab === 'weekends' ? 3 : 0;
  return (
    <section id="onair" className="section section--tight-top section--solid">
      <div className="container stack-28">
        <SectionHead eyebrow={<E k="eyebrow">{eyebrow}</E>} title={<E k="title">{title}</E>}>
          <div role="tablist" aria-label="Schedule" className="segmented card">
            {[['weekdays', 'Weekdays'], ['weekends', 'Weekends']].map(([key, label]) => (
              <button key={key} type="button" role="tab" aria-selected={tab === key} className={`segmented__btn ${tab === key ? 'is-active' : ''}`} onClick={() => setTab(key)}>
                {label}
              </button>
            ))}
          </div>
        </SectionHead>
        <div className="grid grid--shows">
          {list.map((s, i) => <ShowCard key={s.slug} show={s} index={i + offset} />)}
        </div>
        {SHOWS.comingSoon && (
          <div className="notice">
            <E k="noticeTag" className="tag tag--yellow">{noticeTag}</E>
            <Link to={noticeLink || '/on-air'}><strong>{SHOWS.comingSoon}</strong></Link>
            <E k="noticeText" className="muted">{noticeText}</E>
          </div>
        )}
      </div>
    </section>
  );
}

export function ListenBanner({ eyebrow = 'LISTEN LIVE', title = 'Tune in to 1220 AM, or stream it anywhere.', tuneInText = 'Listen on TuneIn ↗' }) {
  const { playing, toggle: play } = usePlayer();
  return (
    <section id="listen" className="section section--tight-top">
      <div className="container">
        <div className="card panel row-wrap listen">
          <div className="stack-10">
            <E k="eyebrow" className="eyebrow">{eyebrow}</E>
            <E k="title" as="h2" className="h3">{title}</E>
            <div className="row-wrap">
              <button type="button" className="btn btn--gradient btn--lg" onClick={play}>{playing ? '❚❚ Pause' : '▶ Listen Live'}</button>
              <a className="btn btn--ghost btn--lg" href={STATION.tuneInUrl} target="_blank" rel="noopener noreferrer"><E k="tuneInText">{tuneInText}</E></a>
            </div>
          </div>
          <a href={STATION.tuneInUrl} target="_blank" rel="noopener noreferrer" aria-label="Listen on TuneIn">
            <img className="listen__badge" src={STATION.tuneInImage} alt="TuneIn" />
          </a>
        </div>
      </div>
    </section>
  );
}

export function WelcomeStory({
  eyebrow = 'WELCOME TO CLASSIC 1220', titleTop = 'Your', titleAccent = 'hometown radio.',
  text1 = 'Serving St. Catharines, Thorold and the surrounding area in the beautiful Niagara Region — capturing the news, sports and events that affect your daily life here and around the Golden Horseshoe.',
  text2 = 'Thank you for making Classic 1220 your hometown station. After all, we’re All About This Town.',
  buttonText = 'Read our full story →', buttonLink = '/about-us', storyEyebrow = 'OUR STORY', tributeEyebrow = 'IN MEMORY',
}) {
  return (
    <section id="about" className="band-dark">
      <div className="band-dark__glow" aria-hidden="true" />
      <div className="container split">
        <div className="split__side stack-20">
          <E k="eyebrow" className="eyebrow eyebrow--gold">{eyebrow}</E>
          <h2 className="h2 h2--xl">
            <E k="titleTop">{titleTop}</E>
            <br />
            <E k="titleAccent" className="gradient-text gradient-text--soft">{titleAccent}</E>
          </h2>
          <E k="text1" as="p" className="on-dark">{text1}</E>
          <E k="text2" as="p" className="on-dark">{text2}</E>
          <span className="on-dark--dim small">{STATION.owner}</span>
          <Btn k="buttonText" text={buttonText} href={buttonLink} className="btn btn--gradient btn--lg align-start" />
        </div>
        <div className="split__main stack-14">
          <E k="storyEyebrow" className="eyebrow eyebrow--gold">{storyEyebrow}</E>
          {STORY.map((s) => (
            <div key={s.year} className="timeline-item">
              <span className="timeline-item__year">{s.year}</span>
              <div className="stack-6">
                <span className="timeline-item__title">{s.title}</span>
                <span className="on-dark small">{s.text}</span>
              </div>
            </div>
          ))}
          <div className="tribute">
            <E k="tributeEyebrow" className="eyebrow eyebrow--gold">{tributeEyebrow}</E>
            <span className="tribute__name">{TRIBUTE.name}</span>
            <span className="small">{TRIBUTE.text}</span>
          </div>
        </div>
      </div>
    </section>
  );
}

export function HostsGrid({ eyebrow = 'THE VOICES OF CLASSIC 1220', title = 'Meet the hosts' }) {
  return (
    <section id="hosts" className="section band-soft">
      <div className="container stack-40">
        {title && <SectionHead eyebrow={<E k="eyebrow">{eyebrow}</E>} title={<E k="title">{title}</E>} center />}
        <div className="grid grid--hosts">
          {HOSTS.map((h, i) => (
            <Link key={h.name} to={HOST_SHOW_SLUG[h.name] ? `/on-air/${HOST_SHOW_SLUG[h.name]}` : '/on-air'} className="host card lift">
              <div className="host__ring" style={{ background: GRADIENTS[i % GRADIENTS.length] }}>
                <div className="host__photo">
                  <SmartImage src={h.image} alt={h.name} className="cover" />
                  <span className="host__initials" aria-hidden="true">{h.name.split(' ').map((w) => w[0]).slice(0, 2).join('')}</span>
                </div>
              </div>
              <h3 className="host__name">{h.name}</h3>
              <span className="muted small">{h.show}</span>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}

export function TodaySection({ eyebrow = 'NIAGARA TODAY', title = 'Weather, border waits & markets', linkText = 'See everything →', compact = true, tone = 'solid' }) {
  return (
    <section className={`section section--tight-top ${toneClass[tone] ?? ''}`}>
      <div className="container stack-28">
        {title && (
          <SectionHead eyebrow={<E k="eyebrow">{eyebrow}</E>} title={<E k="title">{title}</E>}>
            <Btn k="linkText" text={linkText} href="/traffic" className="btn btn--ghost" />
          </SectionHead>
        )}
        <NiagaraToday compact={compact} />
      </div>
    </section>
  );
}

export function AdPoints({
  eyebrow = 'ADVERTISE WITH US', title = 'Grow your business on Classic 1220.',
  text = 'Our sales team builds a customized advertising strategy around your business, your budget and your core audience in Niagara.',
  buttonText = 'Request a media kit', buttonLink = '/advertise#start', moreText = 'Learn more',
}) {
  return (
    <section id="advertise" className="section band-soft">
      <div className="container split split--top">
        <div className="split__side stack-18">
          <E k="eyebrow" className="eyebrow">{eyebrow}</E>
          <E k="title" as="h2" className="h2">{title}</E>
          <E k="text" as="p" className="muted">{text}</E>
          <div className="row-wrap">
            <Btn k="buttonText" text={buttonText} href={buttonLink} className="btn btn--gradient btn--lg" />
            <a className="btn btn--ghost btn--lg" href={tel()}>{STATION.phone}</a>
            <Btn k="moreText" text={moreText} href="/advertise" className="btn btn--ghost btn--lg" />
          </div>
        </div>
        <div className="split__main grid grid--ads">
          {AD_POINTS.map((p, i) => (
            <div key={p.title} className="card ad-point">
              <span className="ad-point__num" style={{ background: GRADIENTS[i % GRADIENTS.length] }}>{String(i + 1).padStart(2, '0')}</span>
              <h3 className="ad-point__title">{p.title}</h3>
              <p className="muted small">{p.text}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

export function CareersListen({ eyebrow = 'CAREERS', title = 'Your future in radio starts here.', buttonText = 'View careers →', listenEyebrow = 'LISTEN ANYWHERE', listenTitle = 'On the dial, online and on TuneIn.' }) {
  return (
    <section id="careers" className="section section--tight-bottom section--solid">
      <div className="container row-wrap row-wrap--cards">
        <div className="card panel stack-14">
          <E k="eyebrow" className="eyebrow">{eyebrow}</E>
          <E k="title" as="h2" className="h3">{title}</E>
          {CAREERS.map((job) => (
            <div key={job.title} className="job">
              <span className="job__title">{job.title}</span>
              <span className="muted small">{job.text}</span>
            </div>
          ))}
          <Btn k="buttonText" text={buttonText} href="/careers" className="btn btn--ghost btn--lg align-start" />
        </div>
        <div id="listen" className="panel panel--gradient stack-14">
          <div className="panel__ring" aria-hidden="true" />
          <E k="listenEyebrow" className="eyebrow eyebrow--cream">{listenEyebrow}</E>
          <E k="listenTitle" as="h2" className="h3">{listenTitle}</E>
          <Subscribe />
        </div>
      </div>
    </section>
  );
}

export function Departments() {
  const { emails } = STATION;
  return (
    <div className="grid grid--depts">
      {[['GENERAL INQUIRIES', emails.general], ['SALES', emails.sales], ['NEWS · SPORTS · EVENTS', emails.news]].map(([label, mail]) => (
        <div key={label} className="card ad-point stack-8">
          <span className="eyebrow">{label}</span>
          <a href={`mailto:${mail}`}>{mail}</a>
        </div>
      ))}
    </div>
  );
}

export function DepartmentsSection({ eyebrow = 'CONTACT US', title = 'Get in touch', tone = 'soft' }) {
  return (
    <section className={`section section--tight-top ${toneClass[tone] ?? ''}`}>
      <div className="container stack-28">
        {title ? <SectionHead eyebrow={<E k="eyebrow">{eyebrow}</E>} title={<E k="title">{title}</E>} /> : <E k="eyebrow" className="eyebrow">{eyebrow}</E>}
        <Departments />
      </div>
    </section>
  );
}

export function AboutText({ button1 = 'Hear our shows', button2 = 'Contact us' }) {
  return (
    <section className="section section--tight-top">
      <div className="container split split--top">
        <div className="split__main stack-18 prose">
          {ABOUT_HISTORY.map((p) => <p key={p}>{p}</p>)}
          <div className="row-wrap">
            <Btn k="button1" text={button1} href="/on-air" className="btn btn--gradient btn--lg" />
            <Btn k="button2" text={button2} href="/contact" className="btn btn--ghost btn--lg" />
          </div>
        </div>
        <div className="split__side bumpers">
          {BUMPERS.map((b) => <img key={b} src={b} alt="Classic 1220 AM CFAJ Radio" loading="lazy" />)}
        </div>
      </div>
    </section>
  );
}

export function JobList({ label = 'OPEN POSITION', applyText = 'Apply by email' }) {
  return (
    <section className="section section--tight-top">
      <div className="container stack-18">
        {CAREERS.map((job) => (
          <div key={job.title} className="card panel stack-14">
            <E k="label" className="eyebrow">{label}</E>
            <h2 className="h3">{job.title}</h2>
            <p className="muted">{job.text}</p>
            <div className="row-wrap">
              <a className="btn btn--gradient btn--lg" href={`mailto:${STATION.emails.general}?subject=${encodeURIComponent(`Application: ${job.title}`)}`}><E k="applyText">{applyText}</E></a>
              <a className="btn btn--ghost btn--lg" href={tel()}>Studio {STATION.phone}</a>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

export function ContactForm({ eyebrow = 'EMAIL US', buttonText = 'Send message', className = '' }) {
  const [form, setForm] = useState({ name: '', email: '', to: STATION.emails.general, message: '' });
  const [sent, setSent] = useState(''); // '', 'sending', 'sent', 'mailto' or an error message
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const submit = async (e) => {
    e.preventDefault();
    setSent('sending');
    const topic = form.to === STATION.emails.sales ? 'Sales' : form.to === STATION.emails.news ? 'News / Sports / Events' : 'General inquiries';
    try {
      const how = await submitForm({
        subject: `Website message from ${form.name}`,
        to: form.to,
        data: { name: form.name, email: form.email, message: form.message },
        api: { path: '/contact', body: { name: form.name, email: form.email, topic, message: form.message } },
      });
      setSent(how);
      if (how === 'sent') setForm((f) => ({ ...f, message: '' }));
    } catch (err) {
      setSent(err.message);
    }
  };
  return (
    <form className={`card panel stack-14 ${className}`} onSubmit={submit}>
      <E k="eyebrow" className="eyebrow">{eyebrow}</E>
      <label className="field">Name<input required value={form.name} onChange={set('name')} /></label>
      <label className="field">Email<input type="email" required value={form.email} onChange={set('email')} /></label>
      <label className="field">Department
        <select value={form.to} onChange={set('to')}>
          <option value={STATION.emails.general}>General inquiries</option>
          <option value={STATION.emails.sales}>Sales</option>
          <option value={STATION.emails.news}>News / Sports / Events</option>
        </select>
      </label>
      <label className="field">Message<textarea required rows="5" value={form.message} onChange={set('message')} /></label>
      <button type="submit" className="btn btn--gradient btn--lg align-start" disabled={sent === 'sending'}>
        {sent === 'sending' ? 'Sending…' : <E k="buttonText">{buttonText}</E>}
      </button>
      {sent && sent !== 'sending' && (
        <p className="subscribe__done" role="status">
          {sent === 'sent' ? 'Thanks — your message has been sent.' : sent === 'mailto' ? 'Your email app should have opened — send the message there to finish.' : sent}
        </p>
      )}
    </form>
  );
}

export function ContactArea({ formEyebrow = 'EMAIL US', deptEyebrow = 'CONTACT A DEPARTMENT', subEyebrow = 'SUBSCRIBE', privacyText = 'Read our privacy policy' }) {
  return (
    <section className="section section--tight-top">
      <div className="container split split--top">
        <ContactForm eyebrow={formEyebrow} className="split__main" />
        <div className="split__side stack-28">
          <div className="stack-14">
            <E k="deptEyebrow" className="eyebrow">{deptEyebrow}</E>
            <Departments />
          </div>
          <div className="panel panel--gradient stack-14">
            <E k="subEyebrow" className="eyebrow eyebrow--cream">{subEyebrow}</E>
            <Subscribe />
          </div>
          <Link to="/privacy-policy" className="small muted"><E k="privacyText">{privacyText}</E></Link>
        </div>
      </div>
    </section>
  );
}

export function TrafficImages({ eyebrow = 'LOCAL TRAFFIC', title = 'Bridge status & traffic' }) {
  return (
    <section className="section section--tight-top">
      <div className="container stack-28">
        <SectionHead eyebrow={<E k="eyebrow">{eyebrow}</E>} title={<E k="title">{title}</E>} />
        <div className="grid grid--traffic">
          {TRAFFIC.map((t) => (
            <a key={t.title} href={t.href} target="_blank" rel="noopener noreferrer" className="card lift traffic">
              <img src={t.image} alt={t.title} loading="lazy" />
              <span className="traffic__title">{t.title} ↗</span>
            </a>
          ))}
        </div>
      </div>
    </section>
  );
}

export function PrivacyText() {
  return (
    <section className="section section--tight-top">
      <div className="container prose stack-18">
        {PRIVACY.map(([h, t]) => (
          <div key={h} className="stack-8">
            <h2 className="h3">{h}</h2>
            <p className="muted">{t}</p>
          </div>
        ))}
      </div>
    </section>
  );
}

/* Small browser + phone mock-up marking the A / B / C banner spots */
function Diagram() {
  return (
    <figure className="adv-diagram" role="img" aria-label="Where website ads appear: leaderboard at the top (A), sidebar beside the news (B), banner on mobile (C)">
      <div className="mock-browser">
        <div className="mock-bar"><i /><i /><i /></div>
        <div className="mock-body">
          <div className="mock-line" style={{ width: '40%' }} />
          <div className="mock-slot mock-a"><b>A</b>Leaderboard</div>
          <div className="mock-hero" />
          <div className="mock-cols">
            <div className="mock-text">{[100, 85, 70, 80].map((w, i) => <div key={i} className="mock-line" style={{ width: `${w}%` }} />)}</div>
            <div className="mock-slot mock-b"><b>B</b>Sidebar</div>
          </div>
        </div>
      </div>
      <div className="mock-phone">
        <div className="mock-dark" style={{ height: 40 }} />
        <div className="mock-dark-line" />
        <div className="mock-slot mock-c"><b>C</b>Mobile</div>
        <div className="mock-dark-line" />
        <div className="mock-dark" style={{ height: 28 }} />
      </div>
    </figure>
  );
}

export function AdHero({
  eyebrow = 'ADVERTISE WITH CLASSIC 1220 AM', title1 = 'Get your business', accent = 'heard', title2 = '— and seen — across Niagara.',
  text = 'Radio spots, website banners and sponsorships on the station that’s all about this town. Reach St. Catharines, Thorold and the Niagara Region with a campaign built around your budget and your customers.',
  button1 = 'Get a free quote →', button2 = '⬇ Request the media kit',
}) {
  return (
    <section className="container adv-hero">
      <div className="stack-20 adv-hero__copy">
        <E k="eyebrow" className="eyebrow">{eyebrow}</E>
        <h1 className="page-header__title">
          <E k="title1">{title1}</E> <E k="accent" className="gradient-text">{accent}</E> <E k="title2">{title2}</E>
        </h1>
        <E k="text" as="p" className="muted">{text}</E>
        <div className="row-wrap">
          <Btn k="button1" text={button1} href="#start" className="btn btn--gradient btn--lg" />
          <Btn k="button2" text={button2} href="#start" className="btn btn--ghost btn--lg" />
        </div>
      </div>
      <Diagram />
    </section>
  );
}

export function AdMapSection({ title = 'See exactly where your banner appears' }) {
  return (
    <section className="section section--tight-top">
      <div className="container"><AdMap title={<E k="title">{title}</E>} /></div>
    </section>
  );
}

export function AdWhy({ title = 'Why local businesses choose Classic 1220' }) {
  return (
    <section className="band-dark">
      <div className="band-dark__glow" aria-hidden="true" />
      <div className="container stack-28 why">
        <E k="title" as="h2" className="h2 h2--xl">{title}</E>
        <div className="grid grid--auto">
          {AD_WHY.map((w) => (
            <div key={w.title} className="why__item stack-10">
              <div className="why__stat">{w.stat || w.icon}</div>
              <strong>{w.title}</strong>
              <p className="on-dark small">{w.text}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

export function AdOptions({ eyebrow = 'ADVERTISING OPTIONS', title = 'Mix and match what works for you' }) {
  const { picked } = useAdSelection();
  return (
    <section id="options" className="section">
      <div className="container stack-28">
        <div className="stack-8">
          <E k="eyebrow" className="eyebrow">{eyebrow}</E>
          <E k="title" as="h2" className="h2">{title}</E>
        </div>
        <div className="grid grid--auto">
          {AD_OPTIONS.map((o) => {
            const on = picked.has(o.id);
            return (
              <article key={o.id} className={`card lift option ${on ? 'is-on' : ''}`}>
                <div className="option__top">
                  <span className={`tag ${o.onAir ? 'tag--ink' : 'tag--yellow'}`}>{o.tag}</span>
                  <span className="muted small">{o.spec}</span>
                </div>
                <h3 className="h3">{o.title}</h3>
                <p className="muted small">{o.blurb}</p>
                <div className="option__foot">
                  <strong>Ask for pricing</strong>
                  <button type="button" aria-pressed={on} className={`chip-btn ${on ? 'is-active' : ''}`} onClick={() => toggle(o.id)}>{on ? 'Added ✓' : 'Ask about this'}</button>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}

export function AdPackages({ eyebrow = 'PACKAGES', title = 'Simple bundles, local prices' }) {
  const { pkg } = useAdSelection();
  return (
    <section className="band-soft section">
      <div className="container stack-28">
        <div className="stack-8 center">
          <E k="eyebrow" className="eyebrow">{eyebrow}</E>
          <E k="title" as="h2" className="h2">{title}</E>
        </div>
        <div className="grid grid--auto">
          {AD_PACKAGES.map((p) => (
            <div key={p.name} className={`card lift package ${p.featured ? 'package--featured' : ''}`}>
              <div className="option__top">
                <h3 className="h3">{p.name}</h3>
                {p.featured && <span className="tag tag--yellow">RECOMMENDED</span>}
              </div>
              <p className="muted small">{p.pitch}</p>
              <div className="package__price">{p.price || 'Custom quote'}</div>
              <ul className="package__list">{p.items.map((i) => <li key={i}>✓ {i}</li>)}</ul>
              <a href="#start" onClick={() => setPkg(p.name)} className={`btn ${p.featured ? 'btn--gradient' : 'btn--ghost'}`}>{pkg === p.name ? 'Selected ✓' : `Choose ${p.short}`}</a>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

export function AdSteps({ title = 'On air in three steps' }) {
  return (
    <section className="section">
      <div className="container stack-28">
        <E k="title" as="h2" className="h2">{title}</E>
        <div className="grid grid--auto">
          {AD_STEPS.map((s, i) => (
            <div key={s.title} className="step stack-10">
              <span className="step__n">{i + 1}</span>
              <strong>{s.title}</strong>
              <p className="muted small">{s.text}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

export function AdQuote({
  eyebrow = 'START A CAMPAIGN',
  title = 'Let’s get your business on the air.',
  text = 'Tell us a little about what you need and we’ll reply with a free quote and the media kit.',
  hiringEyebrow = 'WE’RE HIRING',
  hiringText = 'Love radio and sales? Join the team as a Sales Team Member. Send your résumé to',
}) {
  const { picked, pkg } = useAdSelection();
  const [state, setState] = useState('idle');

  const onSubmit = async (e) => {
    e.preventDefault();
    const fd = Object.fromEntries(new FormData(e.currentTarget));
    setState('sending');
    try {
      const interests = AD_OPTIONS.filter((o) => picked.has(o.id)).map((o) => o.chip);
      const data = { ...fd, mediaKit: fd.mediaKit ? 'Yes' : 'No', interests, package: pkg || 'None selected' };
      const message = [
        `Business: ${data.business}`, `Phone: ${data.phone || '—'}`, `Interested in: ${interests.join(', ') || '—'}`,
        `Package: ${data.package}`, `Monthly budget: ${data.budget}`, `Media kit: ${data.mediaKit}`, '', data.message || '',
      ].join('\n');
      const how = await submitForm({
        subject: `Advertising quote request — ${fd.business}`,
        data,
        api: { path: '/contact', body: { name: data.name, email: data.email, topic: 'Advertising quote', message } },
      });
      setState(how);
    } catch {
      setState('error');
    }
  };

  return (
    <section id="start" className="quote band-dark">
      <div className="band-dark__glow" aria-hidden="true" />
      <div className="container quote__inner">
        <div className="quote__copy stack-20">
          <span className="eyebrow eyebrow--gold" data-pb-edit="eyebrow">{eyebrow}</span>
          <h2 className="h2 h2--xl" data-pb-edit="title">{title}</h2>
          <p className="on-dark" data-pb-edit="text">{text}</p>
          <div className="quote__contacts">
            <a href={tel()}>📞 Sales Manager · {STATION.phone}</a>
            <a href={`mailto:${STATION.emails.sales}`}>✉️ {STATION.emails.sales}</a>
            <a href={`sms:${STATION.phone.replace(/\D/g, '')}`}>💬 Studio (call or text) · {STATION.phone}</a>
          </div>
          <div className="hiring">
            <span className="eyebrow eyebrow--gold" data-pb-edit="hiringEyebrow">{hiringEyebrow}</span>
            <p className="small on-dark">
              <span data-pb-edit="hiringText">{hiringText}</span>{' '}
              <a href={`mailto:${STATION.emails.sales}`}>{STATION.emails.sales}</a>, or see <Link to="/careers">Careers</Link>.
            </p>
          </div>
        </div>

        <div className="quote__card card">
          {state === 'sent' || state === 'mailto' ? (
            <div role="status" className="stack-14">
              <h3 className="h3">{state === 'sent' ? 'Thanks — we’ll be in touch.' : 'Almost done — send the email.'}</h3>
              <p className="muted">{state === 'sent' ? 'Our sales team will reply with a quote.' : 'Your email app should have opened with your request. Send it to finish.'} Prefer to talk now? Call {STATION.phone}.</p>
              <button type="button" className="btn btn--ghost" onClick={() => setState('idle')}>Send another inquiry</button>
            </div>
          ) : (
            <form className="stack-14" onSubmit={onSubmit}>
              <fieldset className="fieldset">
                <legend>I’m interested in</legend>
                <div className="chips">
                  {AD_OPTIONS.map((o) => (
                    <button key={o.id} type="button" className={`chip-btn ${picked.has(o.id) ? 'is-active' : ''}`} aria-pressed={picked.has(o.id)} onClick={() => toggle(o.id)}>
                      {o.chip}
                    </button>
                  ))}
                </div>
              </fieldset>
              <fieldset className="fieldset">
                <legend>Package (optional)</legend>
                <div className="chips">
                  {AD_PACKAGES.map((p) => (
                    <button key={p.name} type="button" className={`chip-btn ${pkg === p.name ? 'is-active' : ''}`} aria-pressed={pkg === p.name} onClick={() => setPkg(pkg === p.name ? null : p.name)}>
                      {p.name}{p.featured ? ' ★' : ''}
                    </button>
                  ))}
                </div>
              </fieldset>
              <div className="summary" aria-live="polite">
                <strong>Your selection</strong>
                {picked.size === 0 && !pkg ? (
                  <span className="muted small">Nothing selected yet — pick options or a package above.</span>
                ) : (
                  <ul className="summary__list">
                    {AD_OPTIONS.filter((o) => picked.has(o.id)).map((o) => (
                      <li key={o.id}>
                        <span><b>{o.title}</b> <span className="muted small">· {o.spec}</span></span>
                        <button type="button" aria-label={`Remove ${o.title}`} onClick={() => toggle(o.id)}>✕</button>
                      </li>
                    ))}
                    {pkg && (
                      <li>
                        <span><b>{pkg}</b> <span className="muted small">· package · {AD_PACKAGES.find((x) => x.name === pkg)?.items.length} items</span></span>
                        <button type="button" aria-label={`Remove ${pkg}`} onClick={() => setPkg(null)}>✕</button>
                      </li>
                    )}
                  </ul>
                )}
              </div>
              <div className="field-row">
                <label className="field">Your name<input name="name" required autoComplete="name" /></label>
                <label className="field">Business<input name="business" required autoComplete="organization" /></label>
              </div>
              <div className="field-row">
                <label className="field">Email<input name="email" type="email" required autoComplete="email" /></label>
                <label className="field">Phone<input name="phone" type="tel" autoComplete="tel" /></label>
              </div>
              <label className="field">Monthly budget
                <select name="budget">{AD_BUDGETS.map((b) => <option key={b}>{b}</option>)}</select>
              </label>
              <label className="field">Anything else? (optional)
                <textarea name="message" rows="3" placeholder="Dates, a show you love, a sale you’re promoting…" />
              </label>
              <label className="check"><input type="checkbox" name="mediaKit" defaultChecked /> Email me the media kit too</label>
              {state === 'error' && <p className="delta-bad" role="alert">Couldn’t send that. Please call {STATION.phone}.</p>}
              <button className="btn btn--gradient btn--lg" disabled={state === 'sending'}>
                {state === 'sending' ? 'Sending…' : 'Get my free quote'}
              </button>
            </form>
          )}
        </div>
      </div>
    </section>
  );
}


export function CtaBand({ eyebrow = 'YOUR LOGO HERE', title = 'Join the local businesses already on Classic 1220.', text = 'Our partners’ logos appear at the bottom of every page. Yours could be next.', buttonText = 'Get a free quote →', buttonLink = '#start' }) {
  return (
    <section className="section section--tight-top">
      <div className="container">
        <div className="card panel row-wrap cta-band">
          <div className="stack-8">
            <E k="eyebrow" className="eyebrow">{eyebrow}</E>
            <E k="title" as="h2" className="h3">{title}</E>
            <E k="text" as="p" className="muted small">{text}</E>
          </div>
          <Btn k="buttonText" text={buttonText} href={buttonLink} className="btn btn--gradient btn--lg" />
        </div>
      </div>
    </section>
  );
}

export function SponsorStrip({ title = 'OUR PARTNERS' }) {
  return (
    <section className="section section--tight-top">
      <div className="container stack-18">
        <E k="title" className="eyebrow">{title}</E>
        <Sponsors items={SPONSORS} />
      </div>
    </section>
  );
}

export function AdBanner({ size = 'leaderboard' }) {
  return (
    <section className="container ad-top">
      <AdSlot size={size === 'rectangle' ? 'rectangle' : 'leaderboard'} />
    </section>
  );
}
