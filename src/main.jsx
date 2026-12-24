import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { fetchContent } from './lib/api.js';
import { applyStation } from './data/station.js';
import { applyAdvertise } from './data/advertise.js';
import { applyLive } from './data/live.js';
import { setPublishedPages } from './builder/registry.js';
import { setDisabledOccasions } from './data/occasions.js';
import { syncSeo, watchSeo } from './lib/seoSync.js';

const root = ReactDOM.createRoot(document.getElementById('root'));
// the animated-logo splash (in index.html) stays until the app has painted, then fades out
function hideSplash() {
  const el = document.getElementById('splash');
  if (!el) return;
  requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(() => {
    el.classList.add('is-done');
    setTimeout(() => el.remove(), 600);
  }, 250)));
}
const mount = (App) => {
  root.render(
    <React.StrictMode>
      <BrowserRouter>
        <App />
      </BrowserRouter>
    </React.StrictMode>,
  );
  hideSplash();
};

async function start() {
  // The Studio CMS is a separate bundle with its own styles.
  if (/^\/admin(\/|$)/.test(window.location.pathname)) {
    mount((await import('./admin/AdminApp.jsx')).default);
    return;
  }
  // Apply published CMS content first, then load the site (built-in content is used if there is no backend).
  const data = await fetchContent();
  if (data) {
    applyStation(data.content);
    applyAdvertise(data.content);
    applyLive(data.content);
    setPublishedPages(data.pages);
    setDisabledOccasions(data.occasionsOff || []);
  }
  await import('./styles/global.css');
  syncSeo(); watchSeo();
  mount((await import('./App.jsx')).default);
}

start();
