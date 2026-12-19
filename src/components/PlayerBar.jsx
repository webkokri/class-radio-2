import { STATION } from '../data/station.js';
import { usePlayer } from '../context/PlayerContext.jsx';
import { useRadio } from '../lib/radio.js';
import { CloseIcon, PauseIcon, PlayIcon } from './ui.jsx';

const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

/* Sticks to the bottom while listening, and keeps playing as visitors move around the site. */
export default function PlayerBar() {
  const { current, status, toggle, playEpisode, stop, error, volume, setVolume, time, seek } = usePlayer();
  const radio = useRadio();
  if (!current) return null;
  const live = current.kind === 'live';
  const busy = status === 'playing' || status === 'loading';
  const track = radio?.track;
  const art = live ? track?.art : current.image;
  const title = live ? (track ? track.title : radio?.onAir?.show || STATION.name) : current.title;
  const sub = live ? (track?.artist ? `${track.artist} · ` : '') + (radio?.onAir ? `${radio.onAir.show} with ${radio.onAir.host}` : `${STATION.name} ${STATION.callSign}`) : current.show_name || STATION.name;

  return (
    <div className="playerbar" role="region" aria-label="Audio player">
      <button type="button" className="playerbar__btn" onClick={() => (live ? toggle() : playEpisode(current))} aria-label={busy ? 'Pause' : 'Play'}>
        {busy ? <PauseIcon size={20} /> : <PlayIcon size={22} />}
      </button>
      {art && <img className="playerbar__art" src={art} alt="" width="46" height="46" onError={(e) => { e.currentTarget.style.display = 'none'; }} />}
      <div className="playerbar__meta">
        <span className="playerbar__title">
          {live && <em className={`playerbar__live ${status === 'playing' ? 'is-on' : ''}`}>{status === 'loading' ? 'CONNECTING' : 'LIVE'}</em>}
          {title}
        </span>
        <span className="playerbar__sub" role={error ? 'alert' : undefined}>{error || sub}</span>
      </div>
      {!live && time.length > 0 && (
        <label className="playerbar__seek">
          <span>{mmss(time.at)}</span>
          <input type="range" min="0" max={time.length} value={time.at} onChange={(e) => seek(Number(e.target.value))} aria-label="Position" />
          <span>{mmss(time.length)}</span>
        </label>
      )}
      <input className="playerbar__vol" type="range" min="0" max="1" step="0.05" value={volume} onChange={(e) => setVolume(Number(e.target.value))} aria-label="Volume" />
      <button type="button" className="playerbar__close" onClick={stop} aria-label="Close player"><CloseIcon /></button>
    </div>
  );
}
