import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { HERO_SLIDES, STATION, getShow } from '../data/station.js';
import { usePlayer } from '../context/PlayerContext.jsx';
import { clock12, useRadio } from '../lib/radio.js';
import { Equalizer, PauseIcon, PlayIcon } from './ui.jsx';
import HeroWeather from './HeroWeather.jsx';
import HeroOccasion from './HeroOccasion.jsx';
import HeadlineWeather from './HeadlineWeather.jsx';
import { useLogoWeather } from '../hooks/useLogoWeather.js';

/* Auto-rotating, animated headline slider (pauses on hover/focus, respects reduced motion). */
function HeroSlider() {
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);
  const { falling } = useLogoWeather();
  const boxRef = useRef(null);
  const n = HERO_SLIDES.length;
  const go = (k) => setI((k + n) % n);

  useEffect(() => {
    if (paused || document.documentElement.classList.contains('pb-canvas') || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    // longer while it snows or rains, so it has time to settle; the clock restarts after each change
    const t = setTimeout(() => setI((x) => (x + 1) % n), falling ? 7500 : 5000);
    return () => clearTimeout(t);
  }, [paused, n, i, falling]);

  const slide = HERO_SLIDES[i] || HERO_SLIDES[0];
  return (
    <div
      className="hslider"
      role="region"
      aria-roledescription="carousel"
      aria-label="Station highlights"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      <div key={i} ref={boxRef} className="hslider__slide" aria-live={paused ? 'polite' : 'off'}>
        {falling && <HeadlineWeather key={`${i}-${falling}`} falling={falling} boxRef={boxRef} />}
        <h1 className="hero__title">
          <span className="hslider__line">{slide.top}</span>
          <br />
          <span className="hslider__line hslider__line--2 gradient-text">{slide.accent}</span>
        </h1>
        <p className="hero__lead hslider__text">{slide.text}</p>
      </div>
      <div className="hslider__controls">
        <button type="button" className="hslider__arrow" onClick={() => go(i - 1)} aria-label="Previous slide">
          ‹
        </button>
        <div className="hslider__dots">
          {HERO_SLIDES.map((_, k) => (
            <button
              key={k}
              type="button"
              className={`hslider__dot ${k === i ? 'is-active' : ''}`}
              onClick={() => setI(k)}
              aria-label={`Go to slide ${k + 1}`}
              aria-current={k === i}
            />
          ))}
        </div>
        <button type="button" className="hslider__arrow" onClick={() => go(i + 1)} aria-label="Next slide">
          ›
        </button>
      </div>
    </div>
  );
}

export default function Hero({
  pill = 'LIVE ON 1220 AM · ST. CATHARINES · NIAGARA', chipDial = 'On your dial at 1220 AM', chipTuneIn = 'Listen on TuneIn',
  chipStream = 'Stream online', chipSchedule = 'Full schedule',
}) {
  const { playing, toggle, error, current } = usePlayer();
  const radio = useRadio();
  // from the Studio schedule when there is a backend, otherwise the text set under Station details
  const on = radio?.onAir;
  const np = radio
    ? { show: on?.show || 'Classic Hits', host: on?.host, time: on ? `${clock12(on.start)} – ${clock12(on.end)}` : 'The best of the 60’s, 70’s and 80’s' }
    : STATION.nowPlaying;
  const art = radio?.track?.art || '';
  // the record always carries a picture: podcast image, else the song's cover, else the show on air, else the station logo
  const diskArt = (current?.kind === 'episode' && current.image) || art || (on?.slug && getShow(on.slug)?.image) || STATION.logo;
  const song = radio ? (radio.track ? [radio.track.title, radio.track.artist].filter(Boolean).join(' — ') : '') : '';

  return (
    <section id="home" className="hero">
      <div className="orb orb--a" aria-hidden="true" />
      <div className="orb orb--b" aria-hidden="true" />
      <HeroWeather />
      <HeroWeather front />
      <HeroOccasion />
      <HeroOccasion front />

      <div className="container hero__inner">
        <span className="pill">
          <span className="dot dot--orange" />
          <span data-pb-edit="pill">{pill}</span>
        </span>

        <HeroSlider />

        <div className="player card">
          <button type="button" className={`player__disc ${playing ? 'is-playing' : ''}`} onClick={toggle} aria-label={playing ? 'Pause live stream' : 'Play live stream'}>
            <span className="player__disc-spin" style={{ '--art': `url("${diskArt}")` }} />
          </button>
          <div className="player__dial">
            <div className={`player__ring ${playing ? '' : 'is-paused'}`} aria-hidden="true" />
            <div className="player__inner" style={art ? { backgroundImage: `url("${art}")` } : undefined}>
              <button
                type="button"
                className="player__btn"
                onClick={toggle}
                aria-label={playing ? 'Pause live stream' : 'Play live stream'}
              >
                {playing ? <PauseIcon size={26} /> : <PlayIcon size={28} />}
              </button>
            </div>
          </div>

          <div className="player__meta">
            <span className="eyebrow">{playing ? 'NOW STREAMING · 1220 AM' : 'ON AIR NOW'}</span>
            <span className="player__show">{np.show}</span>
            <span className="muted">{np.host ? `with ${np.host} · ${np.time}` : np.time}</span>
            {song && (
              <span className="player__recent muted">
                {art && <img className="player__art" src={art} alt="" width="40" height="40" onError={(e) => { e.currentTarget.style.display = 'none'; }} />}
                Now playing: <strong>{song}</strong>
              </span>
            )}
            {!song && radio?.upNext && (
              <span className="player__recent muted">
                Up next: <strong>{radio.upNext.show}</strong> at {clock12(radio.upNext.start)}
              </span>
            )}
            {error && (
              <span className="player__error" role="alert">
                {error}
              </span>
            )}
          </div>

          <Equalizer playing={playing} className="player__eq" />
        </div>

        <div className="hero__chips">
          <span className="chip" data-pb-edit="chipDial">{chipDial}</span>
          <a className="chip" href={STATION.tuneInUrl} target="_blank" rel="noopener noreferrer">
            <span data-pb-edit="chipTuneIn">{chipTuneIn}</span>
          </a>
          <Link className="chip" to="/on-air#listen">
            <span data-pb-edit="chipStream">{chipStream}</span>
          </Link>
          <Link className="chip" to="/on-air">
            <span data-pb-edit="chipSchedule">{chipSchedule}</span>
          </Link>
        </div>
      </div>
    </section>
  );
}
