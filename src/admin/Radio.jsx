// Radio tools: on-air desk, streams, schedule, requests, podcasts, announcements and ad campaigns.
import { useEffect, useRef, useState } from 'react';
import { adminApi, ago, fmtDate } from './adminApi.js';
import { Badge, confirmAction, Empty, Page, Status, useLoad, useToast } from './ui.jsx';
import MediaPicker from './MediaPicker.jsx';
import { expandPlaylist } from '../lib/streams.js';
import { clock12 } from '../lib/radio.js';
import { DAYS } from './Team.jsx';
import { OCCASIONS } from '../data/occasions.js';

const Field = ({ label, hint, children }) => (
  <div className="rd-field"><label className="ad-label">{label}</label>{children}{hint && <small className="ad-muted">{hint}</small>}</div>
);
const attempt = async (toast, fn, done) => { try { await fn(); if (done) toast(done); return true; } catch (e) { toast(e.message, 'error'); return false; } };

/* Plays a stream inside Studio so staff can check it. */
function Preview({ source }) {
  const audio = useRef(null);
  const hls = useRef(null);
  const [state, setState] = useState('Stopped');
  const stop = () => { hls.current?.destroy(); hls.current = null; if (audio.current) { audio.current.pause(); audio.current.removeAttribute('src'); audio.current.load(); } setState('Stopped'); };
  useEffect(() => stop, [source?.url]); // eslint-disable-line react-hooks/exhaustive-deps
  const play = async () => {
    stop(); setState('Connecting…');
    const [s] = await expandPlaylist(source);
    const a = audio.current;
    a.onplaying = () => setState('Playing');
    a.onerror = () => setState('Could not play this stream in the browser');
    if (s.type === 'hls') {
      const Hls = (await import('hls.js')).default;
      if (Hls.isSupported()) { hls.current = new Hls(); hls.current.on(Hls.Events.ERROR, (_, d) => d.fatal && setState('Could not play this HLS stream')); hls.current.loadSource(s.url); hls.current.attachMedia(a); } else a.src = s.url;
    } else a.src = s.url;
    a.play().catch(() => setState('Could not play this stream in the browser'));
  };
  return (
    <span className="rd-preview">
      <audio ref={audio} />
      <button type="button" className="ad-btn sm" onClick={state === 'Stopped' ? play : stop}>{state === 'Stopped' ? '▶ Listen' : '■ Stop'}</button>
      <span className="ad-muted">{state}</span>
    </span>
  );
}

/* ============================== On air desk ============================== */
export function OnAirDesk() {
  const s = useLoad(() => adminApi.get('/radio/overview'));
  const toast = useToast();
  const [song, setSong] = useState({ title: '', artist: '' });
  useEffect(() => { const t = setInterval(s.reload, 15000); return () => clearInterval(t); }, [s.reload]);
  const d = s.data;
  const max = Math.max(1, ...(d?.stats || []).map((x) => x.sessions));
  const send = async (e) => {
    e.preventDefault();
    if (await attempt(toast, () => adminApi.post('/radio/now-playing', song), 'Now playing updated')) { setSong({ title: '', artist: '' }); s.reload(); }
  };
  return (
    <Page title="On air" sub="What’s playing right now, who is listening, and the song log. Refreshes every 15 seconds."
      actions={<a className="ad-btn" href="/" target="_blank" rel="noreferrer">Open the website ↗</a>}>
      <Status state={s} />
      {d && <>
        <div className="ad-stats">
          <div className="ad-stat"><span>Listening online now</span><strong>{d.listeners}</strong><em>web player</em></div>
          <div className="ad-stat"><span>On air</span><strong className="rd-big">{d.current?.show_name || 'Music'}</strong><em>{d.current ? `${d.current.host} · until ${clock12(d.current.end_time)}` : 'no show scheduled'}</em></div>
          <div className="ad-stat"><span>Up next</span><strong className="rd-big">{d.next?.show_name || '—'}</strong><em>{d.next ? `${DAYS.find(([v]) => v === String(d.next.nextDay))?.[1]} ${clock12(d.next.start_time)}` : ''}</em></div>
          <div className="ad-stat"><span>New requests</span><strong>{d.newRequests}</strong><em><a href="/admin/requests">open the queue</a></em></div>
        </div>
        <div className="ad-two">
          <section className="ad-panel">
            <div className="ad-panelhead"><h2>Now playing</h2><Badge kind="muted">{d.source === 'manual' ? 'entered by hand' : d.source === 'push' ? 'studio software' : 'stream server'}</Badge></div>
            <form className="rd-row" onSubmit={send}>
              <input className="ad-input" placeholder="Song title" required value={song.title} onChange={(e) => setSong({ ...song, title: e.target.value })} />
              <input className="ad-input" placeholder="Artist" value={song.artist} onChange={(e) => setSong({ ...song, artist: e.target.value })} />
              <button className="ad-btn ad-primary" type="submit">Update</button>
            </form>
            {d.tracks.length === 0 && <Empty>No songs logged yet.</Empty>}
            {d.tracks.map((t) => (
              <div key={t.id} className="ad-row"><div><strong>{t.title}</strong><p className="ad-muted">{t.artist}</p></div>
                <span className="ad-muted">{ago(t.created_at)} <button className="ad-btn sm ghost danger" onClick={() => attempt(toast, () => adminApi.del(`/radio/tracks/${t.id}`)).then(s.reload)}>✕</button></span></div>
            ))}
          </section>
          <section className="ad-panel">
            <div className="ad-panelhead"><h2>Online listening, last 14 days</h2></div>
            <div className="rd-chart" role="img" aria-label="Listening sessions per day">
              {d.stats.map((x) => <div key={x.day} title={`${x.day}: ${x.sessions} sessions, ${x.hours} hours`}><span>{x.sessions || ''}</span><i style={{ height: `${(x.sessions / max) * 100}%` }} /><em>{x.day.slice(8)}</em></div>)}
            </div>
            <p className="ad-muted">{d.stats.reduce((n, x) => n + x.sessions, 0)} sessions · {Math.round(d.stats.reduce((n, x) => n + x.hours, 0) * 10) / 10} listening hours. Counts the website player only, not AM or TuneIn.</p>
            <div className="ad-panelhead"><h2>Check the stream</h2></div>
            {d.streams.length === 0 ? <Empty>No stream set up yet. Add one under Streams.</Empty> : d.streams.map((x) => <div key={x.url} className="ad-row"><div><strong>{x.label}</strong><p className="ad-muted ad-clip">{x.type.toUpperCase()} · {x.url}</p></div><Preview source={x} /></div>)}
          </section>
        </div>
      </>}
    </Page>
  );
}

/* ============================== Streams & metadata ============================== */
export function Streams({ admin }) {
  const s = useLoad(() => adminApi.get('/radio/settings'));
  const toast = useToast();
  const [v, setV] = useState(null);
  const [tests, setTests] = useState({});
  const [key, setKey] = useState('');
  const canEdit = admin.role === 'admin';
  useEffect(() => { if (s.data) setV(s.data.settings); }, [s.data]);
  if (!v) return <Page title="Streams"><Status state={s} /></Page>;
  const setStream = (i, patch) => setV({ ...v, streams: v.streams.map((x, j) => (j === i ? { ...x, ...patch } : x)) });
  const move = (i, d) => { const j = i + d; if (j < 0 || j >= v.streams.length) return; const n = [...v.streams]; [n[i], n[j]] = [n[j], n[i]]; setV({ ...v, streams: n }); };
  const test = async (i) => {
    setTests({ ...tests, [i]: { message: 'Testing…' } });
    try { const r = await adminApi.post('/radio/test', v.streams[i]); setTests((t) => ({ ...t, [i]: r })); } catch (e) { setTests((t) => ({ ...t, [i]: { ok: false, message: e.message } })); }
  };
  const save = () => attempt(toast, async () => { const r = await adminApi.put('/radio/settings', v); setV(r.settings); }, 'Saved — the player uses it now');
  return (
    <Page title="Streams" sub="The live audio on the website. Supports MP3, AAC, OGG, HLS (.m3u8), .m3u and .pls playlists, Icecast and Shoutcast."
      actions={canEdit && <button className="ad-btn ad-primary" onClick={save}>Save changes</button>}>
      {!canEdit && <div className="ad-banner">Only administrators can change stream settings.</div>}
      <section className="ad-panel">
        <div className="ad-panelhead"><h2>Stream sources</h2><span className="ad-muted">Tried from the top; the next one is the backup.</span></div>
        {v.streams.map((x, i) => (
          <div key={i} className="rd-stream">
            <div className="rd-row">
              <input className="ad-input rd-w2" placeholder="Name, e.g. Main 128k" value={x.label} onChange={(e) => setStream(i, { label: e.target.value })} />
              <input className="ad-input rd-w5" type="url" placeholder="https://stream.example.com/live.mp3" value={x.url} onChange={(e) => setStream(i, { url: e.target.value })} />
              <select className="ad-input rd-w1" value={x.type} onChange={(e) => setStream(i, { type: e.target.value })} aria-label="Format">
                {s.data.types.map((t) => <option key={t} value={t}>{t === 'auto' ? 'Detect' : t.toUpperCase()}</option>)}
              </select>
            </div>
            <div className="rd-row">
              <label className="ad-check"><input type="checkbox" checked={x.enabled} onChange={(e) => setStream(i, { enabled: e.target.checked })} /> Enabled</label>
              {canEdit && <button className="ad-btn sm" onClick={() => test(i)} disabled={!x.url}>Test address</button>}
              {x.url && <Preview source={{ url: x.url, type: x.type === 'auto' ? (/\.m3u8(\?|$)/i.test(x.url) ? 'hls' : /\.pls(\?|$)/i.test(x.url) ? 'pls' : /\.m3u(\?|$)/i.test(x.url) ? 'm3u' : 'mp3') : x.type }} />}
              <button className="ad-btn sm ghost" onClick={() => move(i, -1)} disabled={i === 0}>↑</button>
              <button className="ad-btn sm ghost" onClick={() => move(i, 1)} disabled={i === v.streams.length - 1}>↓</button>
              <button className="ad-btn sm ghost danger" onClick={() => setV({ ...v, streams: v.streams.filter((_, j) => j !== i) })}>Remove</button>
            </div>
            {tests[i] && <p className={tests[i].ok === false ? 'ad-error' : 'ad-muted'}>{tests[i].ok ? '✓ ' : ''}{tests[i].message}</p>}
          </div>
        ))}
        <button className="ad-btn" onClick={() => setV({ ...v, streams: [...v.streams, { label: `Backup ${v.streams.length}`, url: '', type: 'auto', enabled: true }] })}>+ Add a stream</button>
      </section>
      <section className="ad-panel ad-form">
        <h2>Now-playing song information</h2>
        <Field label="Where song titles come from">
          <select className="ad-input" value={v.metadata.source} onChange={(e) => setV({ ...v, metadata: { ...v.metadata, source: e.target.value } })}>
            <option value="manual">Typed in by staff (On air page)</option>
            <option value="stream">Read from the live stream itself (recommended)</option>
            <option value="server">Read from the Icecast / Shoutcast server</option>
            <option value="push">Sent by studio software (RadioDJ, RCS, etc.)</option>
          </select>
        </Field>
        {v.metadata.source === 'server' && <Field label="Status address" hint="Icecast: https://host:port/status-json.xsl · Shoutcast: https://host:port/currentsong?sid=1">
          <input className="ad-input" type="url" value={v.metadata.statusUrl} onChange={(e) => setV({ ...v, metadata: { ...v.metadata, statusUrl: e.target.value } })} />
        </Field>}
        <Field label="Time zone for the schedule"><input className="ad-input" value={v.timezone} onChange={(e) => setV({ ...v, timezone: e.target.value })} /></Field>
        <label className="ad-check"><input type="checkbox" checked={v.requestsOpen} onChange={(e) => setV({ ...v, requestsOpen: e.target.checked })} /> Accept song requests on the website</label>
      </section>
      {canEdit && (
        <section className="ad-panel ad-form">
          <h2>Studio software key</h2>
          <p className="ad-muted">Lets your playout software send the current song. Creating a new key replaces the old one, and it is shown only once.</p>
          <button type="button" className="ad-btn" onClick={() => (!s.data.hasKey || confirmAction('Replace the existing key? Software using it will stop working.')) && attempt(toast, async () => setKey((await adminApi.post('/radio/key')).key))}>{s.data.hasKey ? 'Create a new key' : 'Create a key'}</button>
          {key && <><code className="rd-code">{key}</code><p className="ad-muted">Address to call when a song starts:</p><code className="rd-code">{`${window.location.origin}/api/radio/now-playing?key=${key}&artist=%artist%&title=%title%`}</code></>}
        </section>
      )}
    </Page>
  );
}

/* ============================== Song requests ============================== */
export function Requests() {
  const s = useLoad(() => adminApi.get('/radio/requests'));
  const toast = useToast();
  const [filter, setFilter] = useState('open');
  useEffect(() => { const t = setInterval(s.reload, 20000); return () => clearInterval(t); }, [s.reload]);
  const items = (s.data?.items || []).filter((r) => (filter === 'open' ? r.status === 'new' || r.status === 'queued' : filter === 'all' || r.status === filter));
  const mark = (r, status) => attempt(toast, () => adminApi.put(`/radio/requests/${r.id}`, { status })).then(s.reload);
  const played = async (r) => { await attempt(toast, () => adminApi.post('/radio/now-playing', { title: r.song, artist: r.artist }), 'Marked as played and shown as now playing'); mark(r, 'played'); };
  return (
    <Page title="Song requests" sub="Requests and dedications from listeners."
      actions={['open', 'played', 'declined', 'all'].map((f) => <button key={f} className={`ad-btn sm ${filter === f ? 'ad-primary' : ''}`} onClick={() => setFilter(f)}>{f[0].toUpperCase() + f.slice(1)}</button>)}>
      <Status state={s} />
      <section className="ad-panel">
        {s.data && items.length === 0 && <Empty>Nothing here.</Empty>}
        {items.map((r) => (
          <div key={r.id} className="ad-row">
            <div><strong>{r.song}</strong> {r.artist && <span className="ad-muted">— {r.artist}</span>}
              <p className="ad-muted">From {r.name}{r.dedication ? ` · “${r.dedication}”` : ''} · {ago(r.created_at)}</p></div>
            <span className="rd-row">
              <Badge kind={r.status === 'new' ? 'ok' : r.status === 'queued' ? 'warn' : 'muted'}>{r.status}</Badge>
              {r.status === 'new' && <button className="ad-btn sm" onClick={() => mark(r, 'queued')}>Queue</button>}
              {r.status !== 'played' && <button className="ad-btn sm ad-primary" onClick={() => played(r)}>Played</button>}
              {r.status !== 'declined' && r.status !== 'played' && <button className="ad-btn sm ghost" onClick={() => mark(r, 'declined')}>Decline</button>}
              <button className="ad-btn sm ghost danger" onClick={() => confirmAction('Delete this request?') && attempt(toast, () => adminApi.del(`/radio/requests/${r.id}`)).then(s.reload)}>✕</button>
            </span>
          </div>
        ))}
      </section>
    </Page>
  );
}

/* ============================== Table tools ============================== */
function ImageInput({ value, onChange }) {
  const [pick, setPick] = useState(false);
  return (
    <div className="rd-row">
      {value && <img className="rd-thumb" src={value} alt="" />}
      <input className="ad-input" placeholder="Image address" value={value} onChange={(e) => onChange(e.target.value)} />
      <button type="button" className="ad-btn" onClick={() => setPick(true)}>Choose image</button>
      {pick && <MediaPicker onClose={() => setPick(false)} onPick={(m) => { onChange(m.url); setPick(false); }} />}
    </div>
  );
}
function AudioInput({ value, onChange, onDuration }) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const upload = async (file) => {
    if (!file) return;
    setBusy(true);
    await attempt(toast, async () => onChange((await adminApi.uploadAudio(file)).url), 'Audio uploaded');
    setBusy(false);
  };
  return (
    <div className="rd-audio">
      <input className="ad-input" placeholder="https://…/episode.mp3, or upload a file" value={value} onChange={(e) => onChange(e.target.value)} />
      <label className="ad-btn">{busy ? 'Uploading…' : 'Upload audio'}<input type="file" hidden accept=".mp3,.aac,.m4a,.ogg,.wav,audio/*" disabled={busy} onChange={(e) => upload(e.target.files[0])} /></label>
      {value && <audio controls preload="metadata" src={value} onLoadedMetadata={(e) => { const d = e.target.duration; if (Number.isFinite(d)) onDuration?.(`${Math.floor(d / 60)}:${String(Math.floor(d % 60)).padStart(2, '0')}`); }} />}
    </div>
  );
}

function Input({ f, row, set }) {
  const v = row[f.key] ?? '';
  if (f.type === 'days') {
    const on = String(v).split(',').filter(Boolean);
    return <div className="rd-row">{DAYS.map(([d, l]) => <label key={d} className="ad-check"><input type="checkbox" checked={on.includes(d)} onChange={() => set({ [f.key]: (on.includes(d) ? on.filter((x) => x !== d) : [...on, d]).join(',') })} />{l}</label>)}</div>;
  }
  if (f.type === 'bool') return <label className="ad-check"><input type="checkbox" checked={Number(v) !== 0} onChange={(e) => set({ [f.key]: e.target.checked ? 1 : 0 })} /> {f.text}</label>;
  if (f.type === 'select') return <select className="ad-input" value={v} onChange={(e) => set({ [f.key]: e.target.value, ...f.also?.(e.target.value) })}>{f.options.map(([o, l]) => <option key={o} value={o}>{l}</option>)}</select>;
  if (f.type === 'area') return <textarea className="ad-input" rows={3} value={v} onChange={(e) => set({ [f.key]: e.target.value })} />;
  if (f.type === 'image') return <ImageInput value={v} onChange={(x) => set({ [f.key]: x })} />;
  if (f.type === 'audio') return <AudioInput value={v} onChange={(x) => set({ [f.key]: x })} onDuration={(d) => !row.duration && set({ duration: d })} />;
  return <input className="ad-input" type={f.type || 'text'} required={f.required} value={v} onChange={(e) => set({ [f.key]: e.target.value })} />;
}

function Table({ kind, title, sub, noun, fields, blank, line, top }) {
  const s = useLoad(() => adminApi.get(`/radio/${kind}`), [kind]);
  const toast = useToast();
  const [row, setRow] = useState(null);
  const set = (patch) => setRow((r) => ({ ...r, ...patch }));
  const save = async (e) => {
    e.preventDefault();
    const ok = await attempt(toast, () => (row.id ? adminApi.put(`/radio/${kind}/${row.id}`, row) : adminApi.post(`/radio/${kind}`, row)), 'Saved');
    if (ok) { setRow(null); s.reload(); }
  };
  return (
    <Page title={title} sub={sub} actions={<button className="ad-btn ad-primary" onClick={() => setRow({ ...blank })}>+ New {noun}</button>}>
      <Status state={s} />
      {!row && s.data && top?.(s.data.items, (it) => { setRow({ ...it }); window.scrollTo(0, 0); })}
      {row && (
        <form className="ad-panel ad-form" onSubmit={save}>
          <h2>{row.id ? `Edit ${noun}` : `New ${noun}`}</h2>
          {fields.map((f) => <Field key={f.key} label={f.label} hint={f.hint}><Input f={f} row={row} set={set} /></Field>)}
          <div className="rd-row"><button className="ad-btn ad-primary" type="submit">Save</button><button className="ad-btn ghost" type="button" onClick={() => setRow(null)}>Cancel</button></div>
        </form>
      )}
      <section className="ad-panel">
        {s.data?.items.length === 0 && <Empty>No {noun}s yet.</Empty>}
        {(s.data?.items || []).map((it) => {
          const l = line(it);
          return (
            <div key={it.id} className="ad-row">
              {l.image && <img className="tm-mini" src={l.image} alt="" />}
              <div className="rd-grow"><strong>{l.title}</strong><p className="ad-muted">{l.sub}</p></div>
              <span className="rd-row">
                <Badge kind={Number(it.active) ? 'ok' : 'muted'}>{Number(it.active) ? 'on' : 'off'}</Badge>
                <button className="ad-btn sm" onClick={() => { setRow({ ...it }); window.scrollTo(0, 0); }}>Edit</button>
                <button className="ad-btn sm ghost danger" onClick={() => confirmAction(`Delete this ${noun}?`) && attempt(toast, () => adminApi.del(`/radio/${kind}/${it.id}`), 'Deleted').then(s.reload)}>Delete</button>
              </span>
            </div>
          );
        })}
      </section>
    </Page>
  );
}

const dayNames = (days) => DAYS.filter(([d]) => String(days).split(',').includes(d)).map(([, l]) => l).join(' ');
const dates = (x) => (x.starts_on || x.ends_on ? `${x.starts_on || 'now'} → ${x.ends_on || 'no end'}` : 'always');
const DATE_FIELDS = [{ key: 'starts_on', label: 'Start date (optional)', type: 'date' }, { key: 'ends_on', label: 'End date (optional)', type: 'date' }];

export function Schedule() {
  const content = useLoad(() => adminApi.get('/content'));
  const block = content.data?.blocks?.SHOWS;
  const shows = block ? [...block.value.weekdays, ...block.value.weekends] : [];
  const bySlug = Object.fromEntries(shows.map((x) => [x.slug, x]));
  const fields = [
    { key: 'show_slug', label: 'Show', type: 'select', options: [['', 'Other (type the name below)'], ...shows.map((x) => [x.slug, x.name])], also: (slug) => (bySlug[slug] ? { show_name: bySlug[slug].name, host: bySlug[slug].host } : {}) },
    { key: 'show_name', label: 'Name on the schedule', required: true },
    { key: 'host', label: 'Host' },
    { key: 'days', label: 'Days', type: 'days' },
    { key: 'start_time', label: 'Starts', type: 'time', required: true },
    { key: 'end_time', label: 'Ends (00:00 = midnight)', type: 'time', required: true },
    { key: 'active', label: 'Status', type: 'bool', text: 'On the air' },
  ];
  const week = (items, open) => (
    <section className="ad-panel">
      <div className="ad-panelhead"><h2>The week at a glance</h2><span className="ad-muted">Select a show to edit its time. Pictures are changed under Shows.</span></div>
      <div className="tm-week">
        {DAYS.map(([d, label]) => (
          <div key={d} className="tm-day">
            <h3>{label}</h3>
            {items.filter((x) => Number(x.active) && x.days.split(',').includes(d)).map((x) => (
              <button type="button" key={x.id} className="tm-slot" onClick={() => open(x)}>
                {bySlug[x.show_slug]?.image && <img src={bySlug[x.show_slug].image} alt="" />}
                <b>{clock12(x.start_time)} – {clock12(x.end_time)}</b>
                <span>{x.show_name}</span>
              </button>
            ))}
          </div>
        ))}
      </div>
    </section>
  );
  return (
    <Table kind="schedule" title="Schedule" noun="time slot" sub="The weekly programme. It drives “On air now”, the player and the Schedule page." fields={fields} top={week}
      blank={{ show_name: '', host: '', show_slug: '', days: '1,2,3,4,5', start_time: '09:00', end_time: '10:00', active: 1 }}
      line={(x) => ({ image: bySlug[x.show_slug]?.image, title: x.show_name, sub: `${dayNames(x.days)} · ${clock12(x.start_time)} – ${clock12(x.end_time)}${x.host ? ` · ${x.host}` : ''}` })} />
  );
}

export const Podcasts = () => <Table kind="episodes" title="Podcasts" noun="episode" sub="Show replays and podcast episodes, played on the Podcasts page."
  blank={{ title: '', show_name: '', description: '', audio_url: '', image: '', duration: '', published_on: new Date().toLocaleDateString('en-CA'), active: 1 }}
  fields={[{ key: 'title', label: 'Title', required: true }, { key: 'show_name', label: 'Show' }, { key: 'description', label: 'Description', type: 'area' }, { key: 'audio_url', label: 'Audio (MP3, AAC, M4A, OGG, WAV — up to 200 MB)', type: 'audio' }, { key: 'image', label: 'Cover image', type: 'image' }, { key: 'duration', label: 'Length' }, { key: 'published_on', label: 'Publish date', type: 'date' }, { key: 'active', label: 'Status', type: 'bool', text: 'Visible on the website' }]}
  line={(x) => ({ title: x.title, sub: `${x.show_name || 'No show'} · ${x.published_on || fmtDate(x.created_at)} · ${x.duration || '—'} · ${x.plays} plays` })} />;

export const Announcements = () => <Table kind="announcements" title="Announcements" noun="announcement" sub="A notice bar across the top of every page: closures, special broadcasts, contests."
  blank={{ message: '', link: '', level: 'info', starts_on: '', ends_on: '', active: 1 }}
  fields={[{ key: 'message', label: 'Message', required: true }, { key: 'link', label: 'Link (optional)', hint: '/contact or https://…' }, { key: 'level', label: 'Type', type: 'select', options: [['info', 'News'], ['alert', 'Urgent alert'], ['contest', 'Contest']] }, ...DATE_FIELDS, { key: 'active', label: 'Status', type: 'bool', text: 'Show it' }]}
  line={(x) => ({ title: x.message, sub: `${x.level} · ${dates(x)}` })} />;

export const Campaigns = () => <Table kind="campaigns" title="Ad campaigns" noun="campaign" sub="Banner ads with run dates, views and clicks. A running campaign fills its slot; several rotate."
  blank={{ advertiser: '', placement: 'leaderboard', image: '', link: '', alt: '', starts_on: '', ends_on: '', active: 1 }}
  fields={[{ key: 'advertiser', label: 'Advertiser', required: true }, { key: 'placement', label: 'Slot', type: 'select', options: [['leaderboard', 'Leaderboard 728×90 (top of every page)'], ['rectangle', 'Rectangle 300×250 (Niagara Today)'], ['footer', 'Footer 1000×200 (bottom of every page)']] }, { key: 'image', label: 'Banner image', type: 'image' }, { key: 'link', label: 'Click-through link' }, { key: 'alt', label: 'Image description' }, ...DATE_FIELDS, { key: 'active', label: 'Status', type: 'bool', text: 'Running' }]}
  line={(x) => ({ title: x.advertiser, sub: `${x.placement} · ${dates(x)} · ${x.impressions} views · ${x.clicks} clicks${x.impressions ? ` (${((x.clicks / x.impressions) * 100).toFixed(1)}%)` : ''}` })} />;

/* ============================== Holiday animations ============================== */
export function Occasions() {
  const s = useLoad(() => adminApi.get('/radio/occasions'));
  const toast = useToast();
  const off = s.data?.off || [];
  const toggle = async (id, on) => {
    const next = on ? off.filter((x) => x !== id) : [...off, id];
    if (await attempt(toast, () => adminApi.put('/radio/occasions', { off: next }), on ? 'Switched on' : 'Switched off')) s.reload();
  };
  return (
    <Page title="Holiday animations" sub="Untick an occasion to stop its decorations on the website and in the mobile apps. Apps update within about five minutes; website visitors see it when the page next loads.">
      <Status state={s} />
      {s.data && (
        <div style={{ display: 'grid', gap: 10, gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))' }}>
          {OCCASIONS.map((o) => (
            <label key={o.id} style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
              <input type="checkbox" checked={!off.includes(o.id)} onChange={(e) => toggle(o.id, e.target.checked)} />
              <span>{o.icon} {o.name}</span>
            </label>
          ))}
        </div>
      )}
    </Page>
  );
}
