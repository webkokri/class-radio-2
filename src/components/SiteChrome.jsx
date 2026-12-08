import Announcements from './Announcements.jsx';
import { Header, TopBar } from './Header.jsx';
import { Footer } from './Sections.jsx';
import { AdSlot, Ticker } from './Widgets.jsx';

/* Header, ticker, top ad and footer around a page. Used by the site, custom pages and the page-builder canvas. */
export default function SiteChrome({ bare = false, theme, onToggleTheme, children }) {
  return (
    <div className="page">
      {!bare && (
        <>
          <Announcements />
          <TopBar />
          <Header theme={theme} onToggleTheme={onToggleTheme} />
          <div data-edit="LIVE_VALUES"><Ticker /></div>
          <div className="ad-strip" data-edit="AD_PLACEMENTS">
            <div className="container ad-top">
              <AdSlot size="leaderboard" />
            </div>
          </div>
        </>
      )}
      {children}
      {!bare && <Footer />}
    </div>
  );
}
