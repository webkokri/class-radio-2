import { useRadio } from '../lib/radio.js';
import AdCarousel from './AdCarousel.jsx';

/* Booked footer banners, above the sponsor logos. */
export default function FooterAds() {
  const ads = useRadio()?.ads?.footer || [];
  if (!ads.length) return null;
  return (
    <div className="ad-wrap">
      <div className="ad-label">ADVERTISEMENT</div>
      <AdCarousel key={ads.map((a) => a.id).join()} banners={ads} size="footer" />
    </div>
  );
}
