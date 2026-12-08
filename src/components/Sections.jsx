import { useState } from 'react';
import { Link } from 'react-router-dom';
import { GRADIENTS, SPONSORS, STATION } from '../data/station.js';
import { SmartImage, Sponsors } from './ui.jsx';
import { submitForm } from '../lib/submitForm.js';
import FooterAds from './FooterAds.jsx';

const telHref = () => `tel:${STATION.phone.replace(/\D/g, '')}`;

/* ---------- Show card (links to the show's own page) ---------- */
export function ShowCard({ show, index = 0 }) {
  return (
    <Link to={`/on-air/${show.slug}`} className="show card lift show--link">
      <div className="show__art" style={{ background: GRADIENTS[index % GRADIENTS.length] }}>
        <SmartImage src={show.image} alt={`${show.name} with ${show.host}`} className="cover" />
        <span className="show__time">{show.time}</span>
      </div>
      <div className="show__body">
        <h3 className="show__name">{show.name}</h3>
        <span className="show__host">{show.host}</span>
        <p className="muted small">{show.blurb}</p>
        <span className="show__more">Show details →</span>
      </div>
    </Link>
  );
}

/* ---------- Newsletter (saved to the Studio backend; falls back to email) ---------- */
export function Subscribe() {
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(''); // '', 'sent', 'mailto' or an error message

  const subscribe = async (e) => {
    e.preventDefault();
    if (!email) return;
    try {
      setSent(
        await submitForm({
          subject: 'Subscribe to Classic 1220 AM',
          to: STATION.emails.general,
          data: { email, request: 'Please add me to the contests & special offers list.' },
          api: { path: '/newsletter', body: { email, source: 'website' } },
        }),
      );
    } catch (err) {
      setSent(err.message);
    }
  };

  if (sent) {
    return (
      <p className="subscribe__done" role="status">
        {sent === 'sent' ? 'You’re subscribed. Thanks for listening!' : sent === 'mailto' ? 'Almost done — send the email that just opened to finish subscribing.' : sent}
      </p>
    );
  }
  return (
    <form className="subscribe" onSubmit={subscribe}>
      <label htmlFor="email">Subscribe to Classic 1220 AM</label>
      <div className="subscribe__row">
        <input id="email" type="email" required placeholder="you@email.com" value={email} onChange={(e) => setEmail(e.target.value)} />
        <button type="submit" className="btn btn--dark btn--lg">
          Subscribe
        </button>
      </div>
      <span className="small on-dark">Contests &amp; special offers. We don't spam — see our <Link to="/privacy-policy">privacy policy</Link>.</span>
    </form>
  );
}

/* ---------- Footer ---------- */
export function Footer() {
  const { emails } = STATION;
  return (
    <footer className="footer" data-edit="SITE">
      <div className="container stack-40">
        <FooterAds />
        <div data-edit="SPONSORS"><Sponsors items={SPONSORS} /></div>
        <div className="footer__top">
          <div className="stack-10 footer__brand">
            <span className="footer__name">
              {STATION.name} {STATION.callSign}
            </span>
            <address className="muted small">
              {STATION.owner}
              <br />
              {STATION.address}
              <br />
              Studio: <a href={telHref()}>{STATION.phone}</a>
            </address>
          </div>
          <div className="footer__cols">
            {[
              ['GENERAL INQUIRIES', emails.general],
              ['SALES', emails.sales],
              ['NEWS · SPORTS · EVENTS', emails.news],
            ].map(([label, mail]) => (
              <div key={label} className="stack-8">
                <span className="eyebrow">{label}</span>
                <a href={`mailto:${mail}`}>{mail}</a>
              </div>
            ))}
          </div>
        </div>
        <div className="footer__bottom">
          <span>
            Classic 1220AM CFAJ Radio · St. Catharines, Ontario, Canada · © {new Date().getFullYear()} All rights reserved. ·{' '}
            <Link to="/privacy-policy">Privacy policy</Link>
          </span>
          <nav aria-label="Footer" className="footer__nav">
            <Link to="/on-air">On Air</Link>
            <Link to="/schedule">Schedule</Link>
            <Link to="/podcasts">Podcasts</Link>
            <Link to="/news">News</Link>
            <Link to="/book-ad">Book an ad</Link>
            <Link to="/requests">Requests</Link>
            <Link to="/hosts">Hosts</Link>
            <Link to="/careers">Careers</Link>
            <Link to="/advertise">Advertise</Link>
            <Link to="/about-us">About Us</Link>
            <Link to="/traffic">Traffic</Link>
            <Link to="/contact">Contact</Link>
          </nav>
        </div>
      </div>
    </footer>
  );
}
