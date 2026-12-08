import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useRadio } from '../lib/radio.js';

/* Station notices (closures, contests, special broadcasts) published from Studio. */
export default function Announcements() {
  const radio = useRadio();
  const [hidden, setHidden] = useState([]);
  const list = (radio?.announcements || []).filter((a) => !hidden.includes(a.id));
  return list.map((a) => (
    <div key={a.id} className={`announce announce--${a.level}`} role={a.level === 'alert' ? 'alert' : 'status'}>
      <div className="container announce__inner">
        <strong>{a.level === 'alert' ? '⚠ ALERT' : a.level === 'contest' ? '🎁 CONTEST' : '📢 NEWS'}</strong>
        <span>{a.message}</span>
        {a.link && (a.link.startsWith('/') ? <Link to={a.link}>Details →</Link> : <a href={a.link} target="_blank" rel="noopener noreferrer">Details →</a>)}
        <button type="button" onClick={() => setHidden((h) => [...h, a.id])} aria-label="Dismiss">✕</button>
      </div>
    </div>
  ));
}
