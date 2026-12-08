// Shows and Team managers: the same cards visitors see, editable. They publish to the SHOWS and HOSTS content blocks,
// and a show's days and times are kept in step with the Schedule.
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { adminApi } from './adminApi.js';
import { Badge, confirmAction, Empty, Page, Status, useLoad, useToast } from './ui.jsx';
import MediaPicker from './MediaPicker.jsx';
import { clock12 } from '../lib/radio.js';

export const DAYS = [['1', 'Mon'], ['2', 'Tue'], ['3', 'Wed'], ['4', 'Thu'], ['5', 'Fri'], ['6', 'Sat'], ['0', 'Sun']];
const GROUPS = [['weekdays', 'Weekdays'], ['weekends', 'Weekends']];
const slugify = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80);
const move = (list, i, d) => { const j = i + d; if (j < 0 || j >= list.length) return list; const n = [...list]; [n[i], n[j]] = [n[j], n[i]]; return n; };

/* Card wording such as "MON–FRI · 6–9 AM", from the chosen days and times. */
export function timeLabel(days, start, end) {
  const d = String(days).split(',').filter(Boolean);
  if (!d.length || !start || !end) return '';
  const key = DAYS.map(([v]) => v).filter((v) => d.includes(v)).join('');
  const names = { 12345: 'MON–FRI', 60: 'SAT & SUN', 1234560: 'DAILY' }[key] || DAYS.filter(([v]) => d.includes(v)).map(([, l]) => l.toUpperCase()).join(', ');
  const a = clock12(start); const b = clock12(end);
  return `${names} · ${a.slice(-2) === b.slice(-2) ? a.slice(0, -3) : a}–${b}`;
}

const useBlock = (blocks, key) => { const b = blocks?.[key]; return b ? (b.hasDraft ? b.draft : b.value) : null; };
const publish = (key, value) => adminApi.put(`/content/${key}`, { value, publish: true });

function Photo({ value, onChange, round }) {
  const [pick, setPick] = useState(false);
  return (
    <div className="tm-photo">
      <div className={`tm-photo__frame ${round ? 'round' : ''}`}>{value ? <img src={value} alt="" /> : <span>No image</span>}</div>
      <div className="rd-row">
        <button type="button" className="ad-btn" onClick={() => setPick(true)}>{value ? 'Change image' : 'Choose or upload image'}</button>
        {value && <button type="button" className="ad-btn ghost danger" onClick={() => onChange('')}>Remove</button>}
      </div>
      {pick && <MediaPicker onClose={() => setPick(false)} onPick={(m) => { onChange(m.url); setPick(false); }} />}
    </div>
  );
}
const Field = ({ label, hint, children }) => <div className="rd-field"><label className="ad-label">{label}</label>{children}{hint && <small className="ad-muted">{hint}</small>}</div>;

/* ============================== Shows ============================== */
export function ShowsManager() {
  const content = useLoad(() => adminApi.get('/content'));
  const schedule = useLoad(() => adminApi.get('/radio/schedule'));
  const toast = useToast();
  const [edit, setEdit] = useState(null); // { show, group, original, slot }
  const [busy, setBusy] = useState(false);
  const shows = useBlock(content.data?.blocks, 'SHOWS');
  const hosts = useBlock(content.data?.blocks, 'HOSTS') || [];
  const slots = schedule.data?.items || [];
  const slotsOf = (slug) => slots.filter((s) => s.show_slug === slug);
  const reload = () => { content.reload(); schedule.reload(); };

  const open = (show, group) => {
    const own = show ? slotsOf(show.slug) : [];
    const s = own[0];
    setEdit({
      group, original: show?.slug || '', many: own.length > 1,
      show: show ? { ...show } : { name: '', host: '', slug: '', time: '', image: '', blurb: '', bio: '', email: '', gallery: [] },
      slot: { id: s?.id, days: s?.days || (group === 'weekends' ? '6,0' : '1,2,3,4,5'), start_time: s?.start_time || '', end_time: s?.end_time || '', active: s ? Number(s.active) : 1 },
    });
    window.scrollTo(0, 0);
  };
  const setShow = (patch) => setEdit((e) => ({ ...e, show: { ...e.show, ...patch } }));
  const setSlot = (patch) => setEdit((e) => {
    const slot = { ...e.slot, ...patch };
    const label = timeLabel(slot.days, slot.start_time, slot.end_time);
    return { ...e, slot, show: label ? { ...e.show, time: label + (slot.active ? '' : ' · RETURNS SOON') } : e.show };
  });

  const save = async (e) => {
    e.preventDefault();
    const slug = slugify(edit.show.slug || edit.show.name);
    const all = [...shows.weekdays, ...shows.weekends];
    if (all.some((s) => s.slug === slug && s.slug !== edit.original)) return toast('Another show already uses that page address.', 'error');
    setBusy(true);
    try {
      const show = { ...edit.show, slug };
      const next = { ...shows };
      for (const [g] of GROUPS) {
        const i = next[g].findIndex((s) => s.slug === edit.original);
        if (g === edit.group) next[g] = i >= 0 ? next[g].map((s, j) => (j === i ? show : s)) : [...next[g], show];
        else if (i >= 0) next[g] = next[g].filter((_, j) => j !== i);
      }
      const { slot } = edit;
      if (!edit.many && slot.start_time && slot.end_time) {
        const row = { show_name: show.name, host: show.host, show_slug: slug, days: slot.days, start_time: slot.start_time, end_time: slot.end_time, active: slot.active };
        if (slot.id) await adminApi.put(`/radio/schedule/${slot.id}`, row);
        else await adminApi.post('/radio/schedule', row);
      } else if (edit.many) {
        for (const s of slotsOf(edit.original)) await adminApi.put(`/radio/schedule/${s.id}`, { ...s, show_name: show.name, host: show.host, show_slug: slug });
      }
      await publish('SHOWS', next);
      if (edit.original && edit.original !== slug) await publish('HOSTS', hosts.map((h) => (h.showSlug === edit.original ? { ...h, showSlug: slug } : h)));
      toast('Saved — live on the site'); setEdit(null); reload();
    } catch (err) { toast(err.message, 'error'); } finally { setBusy(false); }
  };

  const remove = async (show, group) => {
    if (!confirmAction(`Delete “${show.name}”? Its page and time slots are removed too.`)) return;
    try {
      for (const s of slotsOf(show.slug)) await adminApi.del(`/radio/schedule/${s.id}`);
      await publish('SHOWS', { ...shows, [group]: shows[group].filter((s) => s.slug !== show.slug) });
      toast('Show deleted'); reload();
    } catch (err) { toast(err.message, 'error'); }
  };
  const reorder = (group, i, d) => publish('SHOWS', { ...shows, [group]: move(shows[group], i, d) }).then(reload).catch((e) => toast(e.message, 'error'));

  return (
    <Page title="Shows" sub="The shows on the website, with their pictures and air times. Saving publishes right away."
      actions={shows && <button className="ad-btn ad-primary" onClick={() => open(null, 'weekdays')}>+ New show</button>}>
      <Status state={content} />
      {content.data?.blocks?.SHOWS?.hasDraft && <div className="ad-banner">There is an unpublished draft of the shows (from Site content or the page editor). Saving here publishes it.</div>}
      {edit && (
        <form className="ad-panel ad-form" onSubmit={save}>
          <h2>{edit.original ? `Edit ${edit.show.name}` : 'New show'}</h2>
          <div className="tm-form">
            <Photo value={edit.show.image} onChange={(image) => setShow({ image })} />
            <div className="stack">
              <Field label="Show name"><input className="ad-input" required value={edit.show.name} onChange={(e) => setShow({ name: e.target.value })} /></Field>
              <Field label="Host(s)"><input className="ad-input" required value={edit.show.host} onChange={(e) => setShow({ host: e.target.value })} /></Field>
              <Field label="Group"><select className="ad-input" value={edit.group} onChange={(e) => setEdit({ ...edit, group: e.target.value })}>{GROUPS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></Field>
            </div>
          </div>
          {edit.many ? <p className="ad-muted">This show has several time slots — change them under <Link className="ad-link" to="/admin/schedule">Schedule</Link>.</p> : (
            <>
              <Field label="Days on air">
                <div className="rd-row">{DAYS.map(([d, l]) => { const on = edit.slot.days.split(',').includes(d); return <label key={d} className="ad-check"><input type="checkbox" checked={on} onChange={() => setSlot({ days: (on ? edit.slot.days.split(',').filter((x) => x !== d) : [...edit.slot.days.split(',').filter(Boolean), d]).join(',') })} />{l}</label>; })}</div>
              </Field>
              <div className="rd-row">
                <Field label="Starts"><input className="ad-input" type="time" value={edit.slot.start_time} onChange={(e) => setSlot({ start_time: e.target.value })} /></Field>
                <Field label="Ends (00:00 = midnight)"><input className="ad-input" type="time" value={edit.slot.end_time} onChange={(e) => setSlot({ end_time: e.target.value })} /></Field>
                <label className="ad-check"><input type="checkbox" checked={!!edit.slot.active} onChange={(e) => setSlot({ active: e.target.checked ? 1 : 0 })} /> Currently on the air</label>
              </div>
            </>
          )}
          <Field label="Time shown on the card"><input className="ad-input" value={edit.show.time} onChange={(e) => setShow({ time: e.target.value })} /></Field>
          <Field label="Short description (card)"><textarea className="ad-input" rows={2} value={edit.show.blurb} onChange={(e) => setShow({ blurb: e.target.value })} /></Field>
          <Field label="Full description (show page)"><textarea className="ad-input" rows={4} value={edit.show.bio} onChange={(e) => setShow({ bio: e.target.value })} /></Field>
          <Field label="Contact email (optional)"><input className="ad-input" type="email" value={edit.show.email || ''} onChange={(e) => setShow({ email: e.target.value })} /></Field>
          <Field label="Page address" hint="classic1220.ca/on-air/…  (leave empty to make one from the name)"><input className="ad-input" value={edit.show.slug} onChange={(e) => setShow({ slug: e.target.value })} /></Field>
          <div className="rd-row"><button className="ad-btn ad-primary" disabled={busy} type="submit">{busy ? 'Saving…' : 'Save show'}</button><button type="button" className="ad-btn ghost" onClick={() => setEdit(null)}>Cancel</button></div>
        </form>
      )}
      {shows && GROUPS.map(([group, label]) => (
        <section key={group} className="ad-group">
          <h2>{label}</h2>
          {shows[group].length === 0 && <Empty>No {label.toLowerCase()} shows.</Empty>}
          <div className="tm-grid">
            {shows[group].map((s, i) => (
              <article key={s.slug} className="tm-card">
                <div className="tm-card__art">{s.image ? <img src={s.image} alt="" /> : <span>No image</span>}</div>
                <div className="tm-card__body">
                  <strong>{s.name}</strong>
                  <span className="ad-muted">{s.host}</span>
                  <span className="tm-card__time">{s.time}</span>
                  {slotsOf(s.slug).length === 0 && <Badge kind="warn">not on the schedule</Badge>}
                  <div className="rd-row">
                    <button className="ad-btn sm ad-primary" onClick={() => open(s, group)}>Edit</button>
                    <a className="ad-btn sm ghost" href={`/on-air/${s.slug}`} target="_blank" rel="noreferrer">View</a>
                    <button className="ad-btn sm ghost" disabled={i === 0} onClick={() => reorder(group, i, -1)} aria-label="Move earlier">←</button>
                    <button className="ad-btn sm ghost" disabled={i === shows[group].length - 1} onClick={() => reorder(group, i, 1)} aria-label="Move later">→</button>
                    <button className="ad-btn sm ghost danger" onClick={() => remove(s, group)}>Delete</button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </section>
      ))}
    </Page>
  );
}

/* ============================== Team ============================== */
export function TeamManager() {
  const content = useLoad(() => adminApi.get('/content'));
  const toast = useToast();
  const [edit, setEdit] = useState(null); // { index, person }
  const [busy, setBusy] = useState(false);
  const team = useBlock(content.data?.blocks, 'HOSTS');
  const shows = useBlock(content.data?.blocks, 'SHOWS');
  const allShows = shows ? [...shows.weekdays, ...shows.weekends] : [];
  const set = (patch) => setEdit((e) => ({ ...e, person: { ...e.person, ...patch } }));
  const commit = async (next, done) => {
    setBusy(true);
    try { await publish('HOSTS', next); toast(done); setEdit(null); content.reload(); } catch (e) { toast(e.message, 'error'); } finally { setBusy(false); }
  };
  const save = (e) => {
    e.preventDefault();
    if (team.some((p, i) => p.name === edit.person.name && i !== edit.index)) return toast('Someone with that name is already on the team.', 'error');
    return commit(edit.index < 0 ? [...team, edit.person] : team.map((p, i) => (i === edit.index ? edit.person : p)), 'Saved — live on the site');
  };

  return (
    <Page title="Team" sub="The hosts shown on the Hosts page and the home page. Saving publishes right away."
      actions={team && <button className="ad-btn ad-primary" onClick={() => { setEdit({ index: -1, person: { name: '', show: '', image: '', showSlug: '' } }); window.scrollTo(0, 0); }}>+ Add person</button>}>
      <Status state={content} />
      {content.data?.blocks?.HOSTS?.hasDraft && <div className="ad-banner">There is an unpublished draft of the team. Saving here publishes it.</div>}
      {edit && (
        <form className="ad-panel ad-form" onSubmit={save}>
          <h2>{edit.index < 0 ? 'Add a person' : `Edit ${edit.person.name}`}</h2>
          <div className="tm-form">
            <Photo round value={edit.person.image} onChange={(image) => set({ image })} />
            <div className="stack">
              <Field label="Name"><input className="ad-input" required value={edit.person.name} onChange={(e) => set({ name: e.target.value })} /></Field>
              <Field label="Line under the name" hint="e.g. Morning Wake Up Call"><input className="ad-input" value={edit.person.show} onChange={(e) => set({ show: e.target.value })} /></Field>
              <Field label="Their show (the card links to it)">
                <select className="ad-input" value={edit.person.showSlug || ''} onChange={(e) => set({ showSlug: e.target.value, show: edit.person.show || allShows.find((s) => s.slug === e.target.value)?.name || '' })}>
                  <option value="">No show page</option>
                  {allShows.map((s) => <option key={s.slug} value={s.slug}>{s.name}</option>)}
                </select>
              </Field>
            </div>
          </div>
          <div className="rd-row"><button className="ad-btn ad-primary" disabled={busy} type="submit">{busy ? 'Saving…' : 'Save'}</button><button type="button" className="ad-btn ghost" onClick={() => setEdit(null)}>Cancel</button></div>
        </form>
      )}
      <div className="tm-grid tm-grid--people">
        {(team || []).map((p, i) => (
          <article key={p.name} className="tm-card tm-card--person">
            <div className="tm-photo__frame round">{p.image ? <img src={p.image} alt="" /> : <span>No photo</span>}</div>
            <strong>{p.name}</strong>
            <span className="ad-muted">{p.show}</span>
            <div className="rd-row">
              <button className="ad-btn sm ad-primary" onClick={() => { setEdit({ index: i, person: { ...p } }); window.scrollTo(0, 0); }}>Edit</button>
              <button className="ad-btn sm ghost" disabled={i === 0 || busy} onClick={() => commit(move(team, i, -1), 'Order updated')} aria-label="Move earlier">←</button>
              <button className="ad-btn sm ghost" disabled={i === team.length - 1 || busy} onClick={() => commit(move(team, i, 1), 'Order updated')} aria-label="Move later">→</button>
              <button className="ad-btn sm ghost danger" onClick={() => confirmAction(`Remove ${p.name} from the team?`) && commit(team.filter((_, j) => j !== i), 'Removed')}>Remove</button>
            </div>
          </article>
        ))}
      </div>
    </Page>
  );
}
