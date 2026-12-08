/* Listener-facing radio features: weekly schedule, recently played, song requests and podcasts. */
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { usePlayer } from '../context/PlayerContext.jsx';
import { STATION, getShow } from '../data/station.js';
import { clock12, useRadio } from '../lib/radio.js';
import { submitForm } from '../lib/submitForm.js';
import { SectionHead } from '../components/ui.jsx';

const E = ({ k, children, as: Tag = 'span', ...p }) => <Tag data-pb-edit={k} {...p}>{children}</Tag>;
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export function ScheduleGrid({ eyebrow = 'WEEKLY SCHEDULE', title = 'What’s on, and when' }) {
  const radio = useRadio();
  const [day, setDay] = useState(() => new Date().getDay());
  const list = (radio?.schedule || []).filter((s) => s.days.includes(day)).sort((a, b) => a.start.localeCompare(b.start));
  return (
    <section id="schedule" className="section section--tight-top">
      <div className="container stack-28">
        <SectionHead eyebrow={<E k="eyebrow">{eyebrow}</E>} title={<E k="title">{title}</E>} />
        <div className="chips" role="group" aria-label="Day">
          {[1, 2, 3, 4, 5, 6, 0].map((d) => (
            <button key={d} type="button" className={`chip-btn ${d === day ? 'is-active' : ''}`} aria-pressed={d === day} onClick={() => setDay(d)}>{DAYS[d]}</button>
          ))}
        </div>
        <div className="card sched">
          {!radio && <p className="muted">The schedule is on the <Link to="/on-air">On Air</Link> page.</p>}
          {radio && list.length === 0 && <p className="muted">Music all day — the best of the 60’s, 70’s and 80’s.</p>}
          {list.map((s) => {
            const on = radio.onAir && radio.onAir.show === s.show && radio.onAir.start === s.start && day === new Date().getDay();
            return (
              <div key={`${s.show}-${s.start}`} className={`sched__row ${on ? 'is-on' : ''}`}>
                <span className="sched__time">{clock12(s.start)} – {clock12(s.end)}</span>
                {getShow(s.slug)?.image && <img className="sched__art" src={getShow(s.slug).image} alt="" loading="lazy" />}
                <span className="sched__show">
                  {s.slug ? <Link to={`/on-air/${s.slug}`}><strong>{s.show}</strong></Link> : <strong>{s.show}</strong>}
                  <span className="muted small">{s.host}</span>
                </span>
                {on && <span className="tag tag--yellow">ON AIR</span>}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

export function RecentTracks({ eyebrow = 'RECENTLY PLAYED', title = 'What did we just play?' }) {
  const radio = useRadio();
  const list = radio?.recent || [];
  if (!list.length) return <section className="container pb-hint-quiet" />;
  return (
    <section className="section section--tight-top">
      <div className="container stack-28">
        <SectionHead eyebrow={<E k="eyebrow">{eyebrow}</E>} title={<E k="title">{title}</E>} />
        <ol className="card sched">
          {list.map((t) => (
            <li key={t.created_at} className="sched__row">
              <span className="sched__time">{new Date(t.created_at).toLocaleTimeString('en-CA', { hour: 'numeric', minute: '2-digit' })}</span>
              <span className="sched__show"><strong>{t.title}</strong><span className="muted small">{t.artist}</span></span>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

export function SongRequest({ eyebrow = 'SONG REQUESTS & DEDICATIONS', title = 'Request a song', text = 'Tell us the classic you want to hear, and who it’s for.', buttonText = 'Send my request' }) {
  const radio = useRadio();
  const [state, setState] = useState('');
  const closed = radio && radio.requestsOpen === false;
  const submit = async (e) => {
    e.preventDefault();
    const form = e.currentTarget;
    const data = Object.fromEntries(new FormData(form));
    setState('sending');
    try {
      const how = await submitForm({ subject: `Song request: ${data.song}`, to: STATION.emails.general, data, api: { path: '/radio/requests', body: data } });
      setState(how);
      if (how === 'sent') form.reset();
    } catch (err) {
      setState(err.message);
    }
  };
  return (
    <section id="request" className="section section--tight-top">
      <div className="container">
        <form className="card panel stack-14 request" onSubmit={submit}>
          <E k="eyebrow" className="eyebrow">{eyebrow}</E>
          <E k="title" as="h2" className="h3">{title}</E>
          <E k="text" as="p" className="muted">{text}</E>
          {closed ? <p className="subscribe__done">Requests are closed right now — please check back soon.</p> : (
            <>
              <div className="field-row">
                <label className="field">Song<input name="song" required maxLength={200} /></label>
                <label className="field">Artist<input name="artist" maxLength={200} /></label>
              </div>
              <label className="field">Your name<input name="name" required maxLength={120} /></label>
              <label className="field">Dedication (optional)<textarea name="dedication" rows="2" maxLength={500} /></label>
              <button type="submit" className="btn btn--gradient btn--lg align-start" disabled={state === 'sending'}>
                {state === 'sending' ? 'Sending…' : <E k="buttonText">{buttonText}</E>}
              </button>
              {state && state !== 'sending' && (
                <p className="subscribe__done" role="status">
                  {state === 'sent' ? 'Got it — thanks for listening!' : state === 'mailto' ? 'Your email app should have opened — send it to finish.' : state}
                </p>
              )}
            </>
          )}
        </form>
      </div>
    </section>
  );
}

export function Episodes({ eyebrow = 'ON DEMAND', title = 'Podcasts & replays' }) {
  const { playEpisode, current, status } = usePlayer();
  const [list, setList] = useState(null);
  useEffect(() => {
    const base = (import.meta.env.VITE_API_URL || '/api').replace(/\/$/, '');
    fetch(`${base}/episodes`).then((r) => r.json()).then((d) => setList(d.episodes || [])).catch(() => setList([]));
  }, []);
  return (
    <section id="podcasts" className="section section--tight-top">
      <div className="container stack-28">
        <SectionHead eyebrow={<E k="eyebrow">{eyebrow}</E>} title={<E k="title">{title}</E>} />
        {list?.length === 0 && <p className="muted">No episodes yet — check back soon.</p>}
        <div className="grid grid--auto">
          {(list || []).map((ep) => {
            const on = current?.kind === 'episode' && current.id === ep.id && (status === 'playing' || status === 'loading');
            return (
              <article key={ep.id} className="card episode">
                {ep.image && <img src={ep.image} alt="" loading="lazy" />}
                <div className="episode__body">
                  <span className="eyebrow">{ep.show_name}</span>
                  <h3 className="h3">{ep.title}</h3>
                  <p className="muted small">{ep.description}</p>
                  <div className="episode__foot">
                    <button type="button" className="btn btn--gradient" onClick={() => playEpisode(ep)}>{on ? '❚❚ Pause' : '▶ Play'}</button>
                    <span className="muted small">{[ep.published_on, ep.duration].filter(Boolean).join(' · ')}</span>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
