import { createGate } from '../lib/perf.js';
import { useEffect, useRef } from 'react';

/* Weather that lands on the tops of the headline letters. Each new slide starts bare: snowflakes fall and pile up
   where they land; raindrops hit the tops and splash. The letters are redrawn on a hidden canvas to find their shapes. */
const PAD = 60; // room above the headline for drops and flakes to fall through
const noise = (i) => {
  const x = Math.sin(i * 91.7) * 43758.5453;
  return x - Math.floor(x);
};

/* For each headline line: which pixels the letters cover. */
function letterShapes(box, W, H) {
  const origin = box.getBoundingClientRect();
  const mask = document.createElement('canvas');
  mask.width = W;
  mask.height = H;
  const ctx = mask.getContext('2d', { willReadFrequently: true });
  return [...box.querySelectorAll('.hslider__line')].map((line) => {
    ctx.clearRect(0, 0, W, H);
    const style = getComputedStyle(line);
    ctx.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
    ctx.textBaseline = 'alphabetic';
    const ascent = ctx.measureText('Mg').fontBoundingBoxAscent;
    const node = line.firstChild;
    const range = document.createRange();
    for (let i = 0; i < (node?.length || 0); i += 1) {
      range.setStart(node, i);
      range.setEnd(node, i + 1);
      const r = range.getBoundingClientRect();
      ctx.fillText(node.data[i], r.left - origin.left, r.top - origin.top + PAD + ascent);
    }
    const alpha = ctx.getImageData(0, 0, W, H).data;
    const solid = (x, y) => alpha[(y * W + x) * 4 + 3] > 140;
    const tops = [];
    const bottoms = [];
    for (let x = 0; x < W; x += 1) {
      let top = -1;
      let bottom = -1;
      for (let y = 0; y < H; y += 1) {
        if (!solid(x, y)) continue;
        if (top < 0) top = y;
        bottom = y;
      }
      tops.push(top);
      bottoms.push(bottom);
    }
    return { tops, bottoms, solid, size: parseFloat(style.fontSize) };
  });
}

/* stretches of letter top that are level enough to hold snow */
function ledges(tops) {
  const runs = [];
  let run = [];
  tops.forEach((y, x) => {
    if (y >= 0 && (!run.length || Math.abs(y - run[run.length - 1][1]) <= 2)) run.push([x, y]);
    else {
      if (run.length > 3) runs.push(run);
      run = y >= 0 ? [[x, y]] : [];
    }
  });
  if (run.length > 3) runs.push(run);
  return runs;
}

/* Where something can land: the top of a letter, and how far above it there is open sky.
   Under another line of letters, things fall from the gap just below it, never across its face. */
function targets(shapes) {
  const list = [];
  shapes.forEach((shape, line) => {
    shape.tops.forEach((top, x) => {
      if (top < 0) return;
      const above = shapes.slice(0, line).reduce((low, s) => Math.max(low, s.bottoms[x]), -1);
      const room = above < 0 ? PAD + 40 : top - above - 1;
      if (room >= 3) list.push({ line, x, top, room: Math.min(room, PAD + 40) });
    });
  });
  return list;
}
const pick = (list) => list[Math.floor(Math.random() * list.length)];

/* ---------- snow ---------- */
const FLAKES_PER_SECOND = 220;

/* one soft flake drawn once and reused: far smoother than blurring hundreds every frame */
function flakeSprite() {
  const c = document.createElement('canvas');
  c.width = c.height = 32;
  const g = c.getContext('2d').createRadialGradient(16, 16, 0, 16, 16, 16);
  g.addColorStop(0, '#fff');
  g.addColorStop(0.5, '#fff');
  g.addColorStop(0.68, 'rgba(130, 170, 230, 0.55)');
  g.addColorStop(1, 'rgba(130, 170, 230, 0)');
  const x = c.getContext('2d');
  x.fillStyle = g;
  x.fillRect(0, 0, 32, 32);
  return c;
}

function snowScene(shapes, W) {
  const spots = targets(shapes);
  const piles = shapes.map(() => new Float32Array(W)); // snow depth per column, starting bare
  const shown = shapes.map(() => new Float32Array(W)); // what is drawn: eases up towards the depth
  const sprite = flakeSprite();
  const runs = shapes.map((shape) => ledges(shape.tops));
  let flakes = [];
  let due = 0;

  const settle = ({ line, x }) => {
    const { tops, size } = shapes[line];
    const max = Math.max(4, size * 0.09);
    for (let dx = -6; dx <= 6; dx += 1) {
      const c = x + dx;
      if (c < 0 || c >= W || tops[c] < 0 || Math.abs(tops[c] - tops[x]) > 4) continue;
      const lump = 0.75 + 0.2 * Math.sin(c * 0.21 + line) + 0.25 * noise(Math.floor(c / 7));
      piles[line][c] = Math.min(max * lump, piles[line][c] + 1.4 * (1 - Math.abs(dx) / 7));
    }
  };

  const ease = (dt) => {
    const k = dt ? 1 - Math.exp(-dt * 5) : 1;
    shown.forEach((line, l) => {
      for (let x = 0; x < W; x += 1) line[x] += (piles[l][x] - line[x]) * k;
    });
  };

  const drawPiles = (ctx) => {
    runs.forEach((lineRuns, line) => {
      lineRuns.forEach((run) => {
        const n = run.length - 1;
        // average a few neighbouring columns so the surface is a soft curve, not steps
        const heights = run.map((_, i) => {
          let sum = 0;
          let count = 0;
          for (let j = Math.max(0, i - 3); j <= Math.min(n, i + 3); j += 1, count += 1) sum += shown[line][run[j][0]];
          return (sum / count) * Math.sqrt(Math.sin((Math.PI * (i + 0.5)) / (n + 1))); // thin at both ends
        });
        if (!heights.some((h) => h > 0.25)) return;
        const outline = (drop) => {
          ctx.beginPath();
          ctx.moveTo(run[0][0], run[0][1] + drop);
          run.forEach(([x, y], i) => ctx.lineTo(x, y - heights[i] + drop));
          for (let i = n; i >= 0; i -= 1) ctx.lineTo(run[i][0], run[i][1] + Math.min(2.5, heights[i]) + drop);
          ctx.closePath();
        };
        outline(2);
        ctx.fillStyle = 'rgba(60, 100, 170, 0.28)';
        ctx.fill();
        outline(0);
        ctx.fillStyle = '#fff';
        ctx.fill();
        ctx.strokeStyle = 'rgba(125, 165, 225, 0.8)';
        ctx.lineWidth = 0.9;
        ctx.stroke();
      });
    });
  };

  return {
    settleAll: () => spots.forEach((t) => { for (let i = 0; i < 3; i += 1) settle(t); }), // for reduced motion
    draw(ctx, dt) {
      for (due += dt * FLAKES_PER_SECOND; due >= 1; due -= 1) {
        const t = pick(spots);
        flakes.push({ ...t, y: t.top - t.room, age: 0, speed: 70 + Math.random() * 60, r: 1.6 + Math.random() * 1.8, sway: Math.random() * 6 });
      }
      ease(dt);
      drawPiles(ctx);
      flakes = flakes.filter((f) => {
        f.y += f.speed * dt;
        f.age += dt;
        if (f.y >= f.top - shown[f.line][f.x]) {
          settle(f);
          return false;
        }
        const size = f.r * 2.9;
        ctx.globalAlpha = Math.min(1, f.age * 6); // appear gently
        ctx.drawImage(sprite, f.x + Math.sin(f.y / 13 + f.sway) * 2.5 - size / 2, f.y - size / 2, size, size);
        ctx.globalAlpha = 1;
        return true;
      });
    },
  };
}

/* ---------- rain ---------- */
const DROPS_PER_SECOND = 75;

function rainScene(shapes) {
  const spots = targets(shapes);
  let drops = [];
  let bits = []; // splash droplets and the brief wet mark where a drop hit
  let due = 0;

  return {
    draw(ctx, dt) {
      for (due += dt * DROPS_PER_SECOND; due >= 1; due -= 1) {
        const t = pick(spots);
        drops.push({ ...t, y: t.top - t.room, speed: 420 + Math.random() * 220 });
      }
      ctx.lineCap = 'round';
      drops = drops.filter((d) => {
        d.y += d.speed * dt;
        if (d.y >= d.top) {
          bits.push({ mark: true, x: d.x, y: d.top, life: 0 });
          for (let i = 0; i < 4; i += 1) bits.push({ x: d.x, y: d.top - 1, vx: (Math.random() - 0.5) * 150, vy: -50 - Math.random() * 90, life: 0 });
          return false;
        }
        const length = Math.min(15, d.room - (d.top - d.y)); // never drawn above its patch of sky
        const g = ctx.createLinearGradient(0, d.y - length, 0, d.y);
        g.addColorStop(0, 'rgba(60, 125, 215, 0)');
        g.addColorStop(1, 'rgba(60, 125, 215, 0.95)');
        ctx.strokeStyle = g;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(d.x, d.y - Math.max(0, length));
        ctx.lineTo(d.x, d.y);
        ctx.stroke();
        return true;
      });
      bits = bits.filter((b) => {
        b.life += dt;
        const left = 1 - b.life / (b.mark ? 0.22 : 0.34);
        if (left <= 0) return false;
        ctx.globalAlpha = left;
        if (b.mark) {
          ctx.strokeStyle = '#9fd0ff';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.ellipse(b.x, b.y, 2 + b.life * 38, 1.2, 0, Math.PI, Math.PI * 2); // a ripple on top only
          ctx.stroke();
        } else {
          b.vy += 620 * dt;
          b.x += b.vx * dt;
          b.y += b.vy * dt;
          ctx.fillStyle = '#4f9be8';
          ctx.beginPath();
          ctx.arc(b.x, b.y, 1.5, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
        return true;
      });
    },
  };
}

export default function HeadlineWeather({ falling, boxRef }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    const box = boxRef.current;
    const canvas = canvasRef.current;
    if (!box || !canvas) return undefined;
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let frame = 0;
    let cancelled = false;
    let watchView = null;

    const run = () => {
      cancelAnimationFrame(frame);
      const W = Math.ceil(box.clientWidth);
      const H = Math.ceil(box.clientHeight) + PAD * 2;
      if (!W) return;
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = W * ratio;
      canvas.height = H * ratio;
      canvas.style.width = `${W}px`;
      canvas.style.height = `${H}px`;
      const ctx = canvas.getContext('2d');
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      const shapes = letterShapes(box, W, H);
      if (!targets(shapes).length) return;
      const scene = falling === 'snow' ? snowScene(shapes, W) : rainScene(shapes);
      if (still) {
        if (falling === 'snow') {
          scene.settleAll();
          scene.draw(ctx, 0);
        }
        return;
      }
      let last = performance.now();
      let visible = true;
      const gate = createGate();
      const paint = (now) => {
        if (!visible) return;                                   // scrolled out of view: nothing runs
        if (gate(now)) { frame = requestAnimationFrame(paint); return; }
        const dt = Math.min(0.05, (now - last) / 1000); // a hidden tab does not dump a backlog on return
        last = now;
        ctx.clearRect(0, 0, W, H);
        scene.draw(ctx, dt);
        frame = requestAnimationFrame(paint);
      };
      watchView?.disconnect();
      watchView = new IntersectionObserver(([entry]) => {
        visible = entry.isIntersecting;
        cancelAnimationFrame(frame);
        last = performance.now();
        if (visible) frame = requestAnimationFrame(paint);
      });
      watchView.observe(box);
      frame = requestAnimationFrame(paint);
    };

    // wait for the headline to finish sliding in and for the web font
    const timer = setTimeout(() => (document.fonts?.ready || Promise.resolve()).then(() => !cancelled && run()), 880);
    let resizing;
    const onResize = () => {
      clearTimeout(resizing);
      resizing = setTimeout(run, 200);
    };
    window.addEventListener('resize', onResize);
    return () => {
      cancelled = true;
      clearTimeout(timer);
      clearTimeout(resizing);
      cancelAnimationFrame(frame);
      watchView?.disconnect();
      window.removeEventListener('resize', onResize);
    };
  }, [falling, boxRef]);

  return <canvas ref={canvasRef} className="headline-weather" style={{ top: -PAD }} aria-hidden="true" />;
}
