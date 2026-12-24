import { useEffect, useState } from 'react';
import { Route, Routes, useLocation } from 'react-router-dom';
import { PlayerProvider } from './context/PlayerContext.jsx';
import { useTheme } from './hooks/useTheme.js';
import { ScrollProgress, useScrollReveal } from './components/Effects.jsx';
import SiteChrome from './components/SiteChrome.jsx';
import PlayerBar from './components/PlayerBar.jsx';
import ShowDetail from './pages/ShowDetail.jsx';
import Article from './pages/Article.jsx';
import NotFound from './pages/NotFound.jsx';
import { BuiltinPage, CustomPage } from './builder/Pages.jsx';
import CanvasEditor from './builder/CanvasEditor.jsx';
import EditBar from './builder/EditBar.jsx';
import { BUILTIN_PAGES } from './builder/schema.js';
import { hasPublishedPage, slugOf } from './builder/registry.js';
import './builder/builder.css';
import { getShow } from './data/station.js';
import { syncSeo } from './lib/seoSync.js';

const TITLES = {
  '/': 'Hometown Radio · St. Catharines / Niagara',
  '/on-air': 'On Air',
  '/hosts': 'Hosts',
  '/about-us': 'About Us',
  '/advertise': 'Advertise',
  '/careers': 'Careers',
  '/contact': 'Contact',
  '/traffic': 'Local Traffic',
  '/privacy-policy': 'Privacy Policy',
  '/schedule': 'Schedule',
  '/podcasts': 'Podcasts',
  '/requests': 'Song Requests',
  '/news': 'News',
  '/book-ad': 'Book an Ad',
};

/* Scroll to top (or to #hash) and set the page title on every navigation. */
function RouteEffects() {
  const { pathname, hash } = useLocation();
  useEffect(() => {
    const path = pathname.replace(/\/$/, '') || '/';
    const show = path.startsWith('/on-air/') ? getShow(path.split('/')[2]) : null;
    const title = show ? show.name : TITLES[path] || (path.startsWith('/news/') ? 'News' : 'Page not found');
    document.title = `${title} — Classic 1220 AM CFAJ`;   // instant; the server's exact title replaces it just below
    syncSeo(pathname);
    if (hash) {
      requestAnimationFrame(() => document.getElementById(hash.slice(1))?.scrollIntoView());
    } else {
      window.scrollTo(0, 0);
    }
  }, [pathname, hash]);
  return null;
}

export default function App() {
  const { theme, toggleTheme } = useTheme();
  const { pathname } = useLocation();
  const [bare, setBare] = useState(false);
  useScrollReveal();

  // The page builder loads this site inside an iframe at /__pb to edit pages visually.
  if (pathname === '/__pb' && window.parent !== window) {
    return (
      <PlayerProvider>
        <CanvasEditor theme={theme} onToggleTheme={toggleTheme} />
      </PlayerProvider>
    );
  }

  const slug = slugOf(pathname);
  return (
    <PlayerProvider>
      <RouteEffects />
      <ScrollProgress />
      <a href="#main" className="skip-link">
        Skip to content
      </a>
      <SiteChrome bare={bare} theme={theme} onToggleTheme={toggleTheme}>
        <main id="main" key={pathname} className="page-enter">
          {hasPublishedPage(slug) ? (
            <CustomPage slug={slug} onBare={setBare} />
          ) : (
            <Routes>
              {Object.keys(BUILTIN_PAGES).map((key) => (
                <Route key={key} path={key === 'home' ? '/' : `/${key}`} element={<BuiltinPage key={key} slug={key} />} />
              ))}
              <Route path="/on-air/:slug" element={<ShowDetail />} />
              <Route path="/news/:slug" element={<Article />} />
              <Route path="*" element={<NotFound />} />
            </Routes>
          )}
        </main>
      </SiteChrome>
      <EditBar />
      <PlayerBar />
    </PlayerProvider>
  );
}
