import { useEffect, useRef, useState } from 'react';
import { postApi } from '../lib/api.js';

const ROTATE_MS = 5000;
const track = (id, event) => id && postApi('/radio/ad-event', { id, event }).catch(() => {});

/* All the banners booked into one slot take turns, with a slide-and-fade.
   Pauses on hover and keyboard focus; a view is counted when a banner is actually shown. */
export default function AdCarousel({ banners, size }) {
  const count = banners.length;
  const [start] = useState(() => Math.random()); // a random first banner, so no advertiser is always first
  const [step, setStep] = useState(0);
  const [paused, setPaused] = useState(false);
  const seen = useRef(new Set());
  const index = (Math.floor(start * count) + step) % count;
  const current = banners[index];

  useEffect(() => {
    if (count < 2 || paused || document.documentElement.classList.contains('pb-canvas')) return undefined;
    const t = setInterval(() => !document.hidden && setStep((s) => s + 1), ROTATE_MS);
    return () => clearInterval(t);
  }, [count, paused, step]);

  useEffect(() => {
    if (!current.id || seen.current.has(current.id) || document.documentElement.classList.contains('pb-canvas')) return;
    seen.current.add(current.id);
    track(current.id, 'impression');
  }, [current.id]);

  return (
    <div
      className={`adcar adcar--${size}`}
      aria-roledescription={count > 1 ? 'carousel' : undefined}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      {banners.map((b, i) => (
        <a
          key={b.id || b.src}
          className={`adcar__slide ${i === index ? 'is-on' : i === (index - 1 + count) % count ? 'is-out' : ''}`}
          href={b.href || undefined}
          target="_blank"
          rel="noopener sponsored"
          aria-hidden={i !== index}
          tabIndex={i === index ? 0 : -1}
          onClick={() => track(b.id, 'click')}
        >
          <img src={b.src} alt={b.alt} />
        </a>
      ))}
      {count > 1 && (
        <div className="adcar__dots">
          {banners.map((b, i) => (
            <button key={b.id || b.src} type="button" className={i === index ? 'is-on' : ''} aria-label={`Show advertisement ${i + 1} of ${count}`} onClick={() => setStep(i - Math.floor(start * count) + count)} />
          ))}
        </div>
      )}
    </div>
  );
}
