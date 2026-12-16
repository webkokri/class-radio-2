import LogoOccasion from './LogoOccasion.jsx';

/* The weather (or, on a Canadian occasion, the celebration) drawn over the logo. */
const Sun = () => (
  <svg className="lw-sky lw-sun" viewBox="0 0 32 32" aria-hidden="true">
    <g className="lw-rays">
      {[0, 45, 90, 135, 180, 225, 270, 315].map((r) => <path key={r} d="M16 2v5" transform={`rotate(${r} 16 16)`} />)}
    </g>
    <circle cx="16" cy="16" r="7" />
  </svg>
);
const Cloud = ({ className }) => (
  <svg className={`lw-sky lw-cloud ${className}`} viewBox="0 0 40 24" aria-hidden="true">
    <path d="M10 22C4 22 2 18 2 15.500c0-4 3.500-6 7-5.500C10 4 14 2 19 2c5.500 0 9 3.500 9.500 8 5-1 9.500 1.500 9.500 6 0 3.500-3 6-7 6z" />
  </svg>
);
const Umbrella = () => (
  <>
    <svg className="lw-umbrella" viewBox="0 0 64 50" aria-hidden="true">
      <path className="lw-stick" d="M32 20v22c0 6-8 6-8 1" />
      <path className="lw-canopy" d="M2 24C3 11 16 2 32 2s29 9 30 22c-3-4-9-4-12 0-3-4-9-4-12 0-3-4-9-4-12 0-3-4-9-4-12 0-3-4-9-4-12 0z" />
      <path className="lw-panel" d="M32 2c-7 5-11 13-12 22 3-4 9-4 12 0zM32 2c11 4 17 12 18 22-3-4-9-4-12 0-.5-9-2.500-17-6-22z" />
      <circle className="lw-tip" cx="32" cy="2" r="2" />
    </svg>
    <span className="lw-fall lw-rain">{[0, 1, 2, 3, 4, 5].map((i) => <i key={i} />)}</span>
  </>
);

export default function LogoWeather({ mood }) {
  if (mood?.startsWith('oc-')) return <LogoOccasion id={mood.slice(3)} />;
  if (mood === 'sunny') return <Sun />;
  if (mood === 'partly') {
    return (
      <>
        <Sun />
        <Cloud className="lw-cloud--peek" />
      </>
    );
  }
  if (mood === 'cloudy') {
    return (
      <>
        <Cloud className="lw-cloud--a" />
        <Cloud className="lw-cloud--b" />
      </>
    );
  }
  if (mood === 'night') {
    return (
      <>
        <svg className="lw-sky lw-moon" viewBox="0 0 24 24" aria-hidden="true"><path d="M20 15.500A9.500 9.500 0 019 3a9.500 9.500 0 1011 12.500z" /></svg>
        <span className="lw-sky lw-stars"><i>★</i><i>★</i><i>★</i></span>
      </>
    );
  }
  if (mood === 'fog') return <span className="lw-sky lw-mist"><i /><i /><i /></span>;
  if (mood === 'windy') {
    return (
      <span className="lw-sky lw-wind">
        <i className="lw-gust" /><i className="lw-gust" /><i className="lw-gust" />
        <i className="lw-leaf" /><i className="lw-leaf" />
      </span>
    );
  }
  if (mood === 'rain') return <Umbrella />;
  if (mood === 'storm') {
    return (
      <>
        <Umbrella />
        <svg className="lw-sky lw-bolt" viewBox="0 0 16 26" aria-hidden="true"><path d="M10 1L2 15h5l-2 10 9-15H9z" /></svg>
      </>
    );
  }

  if (mood === 'snow') {
    return (
      <>
        <svg className="lw-cap" viewBox="0 0 48 20" aria-hidden="true">
          <path d="M2 14C3 7 12 1 24 1s21 5 22 12c.4 3-2 4.5-3.500 2.500-1-1.5-3-1.5-3.500.5-.6 2.6-4 2.6-4.600 0-.4-2-2.4-2.500-3.800-1-1.2 1.400-3.600 1-4-1-.5-2-3-2.200-4.200-.400-1 1.600-1 5.400-3.600 5.400s-2.200-3.800-3.800-4.800c-1.600-1-3.200.2-4.600 1.200C4.500 16.600 1.700 16.500 2 14z" />
        </svg>
        <span className="lw-fall lw-flakes">{[0, 1, 2, 3, 4, 5].map((i) => <i key={i}>❄</i>)}</span>
      </>
    );
  }
  if (mood === 'hot') {
    // keeping cool: sunglasses and an iced drink
    return (
      <>
        <svg className="lw-shades" viewBox="0 0 48 18" aria-hidden="true">
          <path className="lw-frame" d="M1 4h46M20 6q4-3 8 0" />
          <path className="lw-lens" d="M3 4h17l-1 6c-1 5-4 6-8 6s-7-3-7-6zM28 4h17l-1 6c0 3-3 6-7 6s-7-1-8-6z" />
          <path className="lw-glint" d="M7 7l5 6M32 7l5 6" />
        </svg>
        <svg className="lw-drink" viewBox="0 0 36 40" aria-hidden="true">
          <path className="lw-straw" d="M14 30L21 7L33 3" />
          <path className="lw-glass" d="M4 13h20l-3 25H7z" />
          <path className="lw-juice" d="M5.500 19q4.500-2.500 9 0t8.500 0l-2.200 17H7.700z" />
          <g className="lw-ice">
            <rect x="8" y="19" width="6.500" height="6.500" rx="1.500" />
            <rect x="14.500" y="23" width="5.500" height="5.500" rx="1.500" />
          </g>
          <circle className="lw-slice" cx="6" cy="13" r="5.500" />
          <path className="lw-slice-lines" d="M6 8v10M1 13h10M2.500 9.500l7 7M9.500 9.500l-7 7" />
        </svg>
      </>
    );
  }
  return null;
}
