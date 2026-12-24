import { lazy, Suspense, useEffect, useState } from 'react';
import { Link, NavLink, Navigate, Outlet, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { adminApi } from './adminApi.js';
import { ToastProvider, useLoad } from './ui.jsx';
import { Account, Activity, ContentEdit, ContentList, Dashboard, Leads, MediaPage, Subscribers, Users, AppKeys } from './pages.jsx';
import { Announcements, Campaigns, Occasions, OnAirDesk, Podcasts, Requests, Schedule, Streams } from './Radio.jsx';
import { ShowsManager, TeamManager } from './Team.jsx';
import { ArticleEdit, Articles } from './Articles.jsx';
import { AdOrders, AdPricing } from './Ads.jsx';
import './admin.css';

const PageBuilder = lazy(() => import('./PageBuilder.jsx'));
const PagesList = lazy(() => import('./PagesList.jsx'));
const AutoBlog = lazy(() => import('./AutoBlog.jsx'));
const Seo = lazy(() => import('./Seo.jsx'));

const I = ({ d }) => <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>;
const NAV = [
  ['/admin', 'Dashboard', 'M3 3h7v9H3zM14 3h7v5h-7zM14 12h7v9h-7zM3 16h7v5H3z', true],
  ['/admin/on-air', 'On air', 'M12 14a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM16.2 7.8a6 6 0 0 1 0 8.5M7.8 16.2a6 6 0 0 1 0-8.5M19.1 4.9a10 10 0 0 1 0 14.2M4.9 19.1a10 10 0 0 1 0-14.2'],
  ['/admin/streams', 'Streams', 'M4 12h2M8 8v8M12 4v16M16 8v8M20 11v2'],
  ['/admin/shows', 'Shows', 'M4 6h16v10H4zM8 20h8M12 16v4M10 9l5 2-5 2z'],
  ['/admin/team', 'Team', 'M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM23 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8'],
  ['/admin/schedule', 'Schedule', 'M4 5h16v15H4zM4 10h16M8 3v4M16 3v4'],
  ['/admin/requests', 'Song requests', 'M9 18V5l12-2v13M9 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0zM21 16a3 3 0 1 1-6 0 3 3 0 0 1 6 0z'],
  ['/admin/podcasts', 'Podcasts', 'M12 3a3 3 0 0 0-3 3v5a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3zM6 11a6 6 0 0 0 12 0M12 17v4M8 21h8'],
  ['/admin/articles', 'Articles', 'M4 4h13a3 3 0 0 1 3 3v13H7a3 3 0 0 1-3-3zM8 9h8M8 13h8M8 17h4'],
  ['/admin/autoblog', 'AI blog', 'M12 3l1.8 4.6L18 9l-4.2 1.4L12 15l-1.8-4.6L6 9l4.2-1.4zM18 15l.9 2.1L21 18l-2.1.9L18 21l-.9-2.1L15 18l2.1-.9z', false, null, 'admin'],
  ['/admin/ad-orders', 'Ad orders', 'M3 6h18v12H3zM3 10h18M7 15h4', false, 'orders'],
  ['/admin/ad-pricing', 'Ad pricing', 'M12 2v20M17 6.5C16 5 14.3 4.5 12 4.5c-2.8 0-5 1.4-5 3.6 0 5 10 2.6 10 7.6 0 2.3-2.2 3.8-5 3.8-2.4 0-4.300-.8-5.3-2.3'],
  ['/admin/announcements', 'Announcements', 'M3 10v4h3l9 5V5l-9 5zM18 8a5 5 0 0 1 0 8'],
  ['/admin/occasions', 'Holiday animations', 'M12 3l2.6 5.6 6.1.7-4.5 4.2 1.2 6L12 16.500l-5.4 3 1.2-6-4.500-4.200 6.100-.7z'],
  ['/admin/campaigns', 'Ad campaigns', 'M3 5h18v14H3zM7 15l3-6 3 6M8 13h4M16 9v6'],
  ['/admin/pages', 'Page editor', 'M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z'],
  ['/admin/content', 'Site content', 'M3 5h18v6H3zM3 15h8v4H3zM15 15h6v4h-6z'],
  ['/admin/seo', 'SEO & discovery', 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM21 21l-4.300-4.300'],
  ['/admin/media', 'Media', 'M3 5h18v14H3zM8 11l3 3 2-2 4 4M8.5 9.5h.01'],
  ['/admin/leads', 'Enquiries', 'M3 6h18v12H3zM3 7l9 7 9-7', false, 'unread'],
  ['/admin/subscribers', 'Subscribers', 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM19 8v6M22 11h-6'],
  ['/admin/activity', 'Activity', 'M3 12h4l3-8 4 16 3-8h4'],
  ['/admin/app-keys', 'App keys', 'M4 4h16v16H4zM9 9h6v6H9z', false, null, 'admin'],
  ['/admin/users', 'Users', 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z', false, null, 'admin'],
];

function Login({ onIn }) {
  const [f, setF] = useState({ email: '', password: '' });
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault(); setBusy(true); setErr('');
    try { const { admin } = await adminApi.post('/login', f); try { localStorage.setItem('c1220_admin', '1'); } catch { /* ignore */ } onIn(admin); } catch (x) { setErr(x.message); setBusy(false); }
  };
  return (
    <div className="ad-login">
      <form onSubmit={submit} className="ad-loginbox">
        <div className="ad-brand big"><img className="ad-logo" src="/images/classic-new-logo.png" alt="" /><div><strong>Classic 1220</strong><em>Studio</em></div></div>
        <p>Sign in to manage the Classic 1220 website.</p>
        <label className="ad-label" htmlFor="ad-email">Email</label>
        <input id="ad-email" className="ad-input" type="email" autoComplete="username" required autoFocus value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} />
        <label className="ad-label" htmlFor="ad-pass">Password</label>
        <input id="ad-pass" className="ad-input" type="password" autoComplete="current-password" required value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} />
        {err && <p className="ad-error" role="alert">{err}</p>}
        <button className="ad-btn ad-primary wide" disabled={busy} type="submit">{busy ? 'Signing in…' : 'Sign in'}</button>
        <Link to="/" className="ad-muted center">← Back to the site</Link>
      </form>
    </div>
  );
}

function Layout({ admin, onOut }) {
  const stats = useLoad(() => adminApi.get('/stats'), [useLocation().pathname]);
  const [menu, setMenu] = useState(false);
  const loc = useLocation();
  useEffect(() => setMenu(false), [loc.pathname]);
  return (
    <div className={`ad-shell ${menu ? 'menu-open' : ''}`}>
      <aside className="ad-sidebar">
        <Link to="/admin" className="ad-brand"><img className="ad-logo" src="/images/classic-new-logo.png" alt="" /><strong>Studio</strong></Link>
        <nav aria-label="Admin">
          {NAV.filter((n) => !n[5] || n[5] === admin.role).map(([to, label, d, end, badge]) => (
            <NavLink key={to} to={to} end={end} className={({ isActive }) => `ad-nav ${isActive ? 'on' : ''}`}>
              <I d={d} />{label}{badge && stats.data?.[badge] > 0 && <b>{stats.data[badge]}</b>}
            </NavLink>
          ))}
        </nav>
        <div className="ad-sidefoot">
          <a className="ad-nav" href="/" target="_blank" rel="noreferrer">View live site ↗</a>
          <NavLink to="/admin/account" className="ad-who"><strong>{admin.name}</strong><span>{admin.email}</span></NavLink>
          <button className="ad-nav" onClick={onOut}>Sign out</button>
        </div>
      </aside>
      <div className="ad-main">
        <div className="ad-mobilebar"><button className="ad-btn sm" onClick={() => setMenu(!menu)} aria-label="Menu">☰ Menu</button><strong>Classic 1220 Studio</strong></div>
        <Outlet />
      </div>
    </div>
  );
}

function Shell() {
  const [admin, setAdmin] = useState(undefined); // undefined = checking, null = signed out
  const nav = useNavigate();
  const loc = useLocation();
  useEffect(() => { adminApi.get('/me').then((d) => { setAdmin(d.admin); try { localStorage.setItem('c1220_admin', '1'); } catch { /* ignore */ } }).catch(() => setAdmin(null)); }, []);
  useEffect(() => { const h = () => setAdmin(null); window.addEventListener('c1220:signed-out', h); return () => window.removeEventListener('c1220:signed-out', h); }, []);
  useEffect(() => { document.title = 'Studio — Classic 1220'; document.documentElement.classList.add('ad-root'); return () => document.documentElement.classList.remove('ad-root'); }, []);
  const out = async () => { await adminApi.post('/logout').catch(() => {}); try { localStorage.removeItem('c1220_admin'); } catch { /* ignore */ } setAdmin(null); nav('/admin/login'); };

  if (admin === undefined) return <div className="ad-login"><p className="ad-muted">Loading…</p></div>;
  if (!admin) return loc.pathname === '/admin/login' ? <Login onIn={(a) => { setAdmin(a); nav('/admin'); }} /> : <Navigate to="/admin/login" replace />;
  return (
    <ToastProvider>
      <Routes>
        <Route path="login" element={<Navigate to="/admin" replace />} />
        <Route path="builder/:id" element={<Suspense fallback={<div className="ad-login"><p className="ad-muted">Loading the editor…</p></div>}><PageBuilder /></Suspense>} />
        <Route element={<Layout admin={admin} onOut={out} />}>
          <Route path="pages" element={<Suspense fallback={null}><PagesList /></Suspense>} />
          <Route index element={<Dashboard admin={admin} />} />
          <Route path="content" element={<ContentList />} />
          <Route path="content/:key" element={<ContentEdit />} />
          <Route path="seo" element={<Suspense fallback={null}><Seo admin={admin} /></Suspense>} />
          <Route path="media" element={<MediaPage />} />
          <Route path="on-air" element={<OnAirDesk />} />
          <Route path="streams" element={<Streams admin={admin} />} />
          <Route path="schedule" element={<Schedule />} />
          <Route path="shows" element={<ShowsManager />} />
          <Route path="team" element={<TeamManager />} />
          <Route path="requests" element={<Requests />} />
          <Route path="podcasts" element={<Podcasts />} />
          <Route path="announcements" element={<Announcements />} />
          <Route path="occasions" element={<Occasions />} />
          <Route path="campaigns" element={<Campaigns />} />
          <Route path="articles" element={<Articles />} />
          <Route path="articles/:id" element={<ArticleEdit />} />
          <Route path="autoblog" element={admin.role === 'admin' ? <Suspense fallback={null}><AutoBlog /></Suspense> : <Navigate to="/admin" replace />} />
          <Route path="ad-orders" element={<AdOrders admin={admin} />} />
          <Route path="ad-pricing" element={<AdPricing admin={admin} />} />
          <Route path="leads" element={<Leads />} />
          <Route path="subscribers" element={<Subscribers />} />
          <Route path="activity" element={<Activity />} />
          <Route path="app-keys" element={admin.role === 'admin' ? <AppKeys /> : <Navigate to="/admin" replace />} />
          <Route path="users" element={admin.role === 'admin' ? <Users admin={admin} /> : <Navigate to="/admin" replace />} />
          <Route path="account" element={<Account admin={admin} />} />
          <Route path="*" element={<Navigate to="/admin" replace />} />
        </Route>
      </Routes>
    </ToastProvider>
  );
}

// Mounted under /admin/* so every child route path is relative to /admin.
export default function AdminApp() {
  return (
    <Routes>
      <Route path="/admin/*" element={<Shell />} />
      <Route path="*" element={<Navigate to="/admin" replace />} />
    </Routes>
  );
}
