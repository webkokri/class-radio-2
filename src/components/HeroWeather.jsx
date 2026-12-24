import { createGate, onResizeSoon } from '../lib/perf.js';
import { useEffect, useRef } from 'react';
import { useLogoWeather } from '../hooks/useLogoWeather.js';

/* Light rain or snow over the hero while it is actually falling in Niagara: a layer behind the content, and for
   snow a few larger flakes passing in front of it. Drawn on one canvas, which stays smooth where many animated
   elements do not, and paused while the hero is off screen. */

// scattered but stable: a different place, speed and size for each particle
const spread = (i, step) => ((i * step) % 100) / 100;

function sprite(kind, dark) {
  const c = document.createElement('canvas');
  const x = () => c.getContext('2d');
  if (kind === 'snow') {
    c.width = c.height = 24;
    const g = x().createRadialGradient(12, 12, 0, 12, 12, 12);
    g.addColorStop(0, '#fff');
    g.addColorStop(0.55, '#fff');
    g.addColorStop(0.72, dark ? 'rgba(255,255,255,0.35)' : 'rgba(112,150,215,0.5)');
    g.addColorStop(1, 'rgba(112,150,215,0)');
    x().fillStyle = g;
    x().fillRect(0, 0, 24, 24);
  } else {
    c.width = 4;
    c.height = 32;
    const g = x().createLinearGradient(0, 0, 0, 32);
    g.addColorStop(0, 'rgba(74,127,208,0)');
    g.addColorStop(1, dark ? '#9fc4ff' : '#4a7fd0');
    x().fillStyle = g;
    x().fillRect(1, 0, 2, 32);
  }
  return c;
}

export default function HeroWeather({ front = false }) {
  const { falling } = useLogoWeather();
  const ref = useRef(null);
  const skip = !falling || (front && falling === 'rain'); // rain never crosses the letters' faces

  useEffect(() => {
    const canvas = ref.current;
    if (skip || !canvas || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    const ctx = canvas.getContext('2d');
    const snow = falling === 'snow';
    const count = snow ? (front ? 10 : 50) : 60;
    const items = Array.from({ length: count }, (_, k) => {
      const i = front ? k * 5 + 2 : k;
      return {
        x: spread(i, snow ? 41 : 37),
        y: spread(i, snow ? 67 : 61),
        speed: snow ? 45 + spread(i, 29) * 55 : 620 + spread(i, 23) * 420,
        size: snow ? (5 + spread(i, 53) * 9) * (front ? 1.35 : 1) : 16 + spread(i, 47) * 18,
        alpha: snow ? 0.5 + spread(i, 79) * 0.45 : 0.25 + spread(i, 71) * 0.3,
        phase: spread(i, 13) * Math.PI * 2,
      };
    });
    let art = sprite(falling, document.documentElement.dataset.theme === 'dark');
    let W = 0;
    let H = 0;
    const size = () => {
      W = canvas.clientWidth;
      H = canvas.clientHeight;
      canvas.width = W;
      canvas.height = H;
    };
    size();
    const theme = new MutationObserver(() => { art = sprite(falling, document.documentElement.dataset.theme === 'dark'); });
    theme.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

    let frame = 0;
    let last = 0;
    let time = 0;
    const gate = createGate();
    const paint = (now) => {
      if (gate(now)) { frame = requestAnimationFrame(paint); return; }
      const dt = Math.min(0.05, last ? (now - last) / 1000 : 0);
      last = now;
      time += dt;
      ctx.clearRect(0, 0, W, H);
      items.forEach((p) => {
        p.y += (p.speed * dt) / H;
        if (p.y > 1.05) p.y = -0.05;
        ctx.globalAlpha = p.alpha;
        if (snow) {
          const x = p.x * W + Math.sin(time * 0.9 + p.phase) * 16;
          ctx.drawImage(art, x - p.size / 2, p.y * H - p.size / 2, p.size, p.size);
        } else {
          p.x -= (p.speed * dt * 0.17) / W; // slanting
          if (p.x < -0.02) p.x += 1.06;
          ctx.setTransform(1, 0, -0.17, 1, p.x * W + 0.17 * p.y * H, 0);
          ctx.drawImage(art, -2, p.y * H, 4, p.size);
          ctx.setTransform(1, 0, 0, 1, 0, 0);
        }
      });
      ctx.globalAlpha = 1;
      frame = requestAnimationFrame(paint);
    };
    const watch = new IntersectionObserver(([entry]) => {
      cancelAnimationFrame(frame);
      last = 0;
      if (entry.isIntersecting) frame = requestAnimationFrame(paint);
    });
    watch.observe(canvas);
    const offResize = onResizeSoon(size);
    return () => {
      cancelAnimationFrame(frame);
      watch.disconnect();
      theme.disconnect();
      offResize();
    };
  }, [falling, front, skip]);

  if (skip) return null;
  return <canvas key={falling} ref={ref} className={`hero-weather hero-weather--${falling} ${front ? 'hero-weather--front' : ''}`} aria-hidden="true" />;
}
