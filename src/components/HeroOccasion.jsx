import { createGate, onResizeSoon } from '../lib/perf.js';
import { useEffect, useRef } from 'react';
import { useOccasion } from '../hooks/useOccasion.js';

/* The hero on a Canadian occasion. Each kind of thing moves the way it would in life (see data/occasions.js):
   snow and leaves fall, hearts and lamps rise, bats and sleighs cross the sky, lanterns hang and swing, presents
   pop up, a bunny hops along the bottom. On some days, fireworks too. One canvas, paused while the hero is off
   screen. `front` is a sparse, larger layer passing in front of the text (only things that fall, rise, fly or
   float); fireworks and ground-level things stay behind it. */
const FONT = '"Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';
const spread = (i, step) => ((i * step) % 100) / 100;
const between = ([a, b], t) => a + (b - a) * t;
const FRONT_MODES = ['fall', 'rise', 'fly', 'float'];
const easeOutBack = (t) => 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2; // overshoots a little, then settles

/* a glyph drawn once and reused */
function sprite(glyph) {
  const c = document.createElement('canvas');
  c.width = c.height = 72;
  const x = c.getContext('2d');
  if (glyph === 'poppy') {
    x.translate(36, 36);
    x.fillStyle = '#d4142a';
    for (let k = 0; k < 5; k += 1) {
      x.rotate((Math.PI * 2) / 5);
      x.beginPath();
      x.ellipse(0, -15, 12, 16, 0, 0, Math.PI * 2);
      x.fill();
    }
    x.fillStyle = '#1b1b1b';
    x.beginPath();
    x.arc(0, 0, 6, 0, Math.PI * 2);
    x.fill();
  } else {
    x.font = `54px ${FONT}`;
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    x.fillText(glyph, 36, 40);
  }
  return c;
}

/* Santa's sleigh, drawn in a 240 × 90 box facing right: three reindeer at a full gallop (shaded coats, jointed legs,
   branching antlers, breath in the cold air; the leader's nose glows) pulling a sleigh with Santa. If a real picture
   is put at public/occasions/sleigh.png it is used instead (see the note in HeroOccasion). */
const grad = (ctx, x0, y0, x1, y1, stops) => {
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  stops.forEach(([o, c]) => g.addColorStop(o, c));
  return g;
};
const radial = (ctx, x, y, r, stops) => {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  stops.forEach(([o, c]) => g.addColorStop(o, c));
  return g;
};
const stroke = (ctx, x1, y1, x2, y2, color, w) => {
  ctx.strokeStyle = color;
  ctx.lineWidth = w;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
};
const blob = (ctx, x, y, rx, ry, fill, rot = 0) => {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
  ctx.fill();
};

/* soft round light and a flame, drawn once and re-used every frame (cheaper than a new gradient fill each time) */
const lights = new Map();
function lightSprite(color) {
  if (!lights.has(color)) {
    const c = document.createElement('canvas'); c.width = 128; c.height = 128;
    const x = c.getContext('2d');
    const g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, color); g.addColorStop(1, `${color.slice(0, 7)}00`);
    x.fillStyle = g; x.fillRect(0, 0, 128, 128);
    lights.set(color, c);
  }
  return lights.get(color);
}
let flameArt;
function flameSprite() {
  if (!flameArt) {
    flameArt = document.createElement('canvas'); flameArt.width = 28; flameArt.height = 40;
    const x = flameArt.getContext('2d');
    const g = x.createLinearGradient(0, 0, 0, 40);
    g.addColorStop(0, '#fff3b0'); g.addColorStop(0.5, '#ffb400'); g.addColorStop(1, '#ff5a1f');
    x.fillStyle = g;
    x.beginPath(); x.moveTo(14, 0); x.quadraticCurveTo(28, 23, 14, 38); x.quadraticCurveTo(0, 23, 14, 0); x.fill();
  }
  return flameArt;
}

const CYCLE = (2 * Math.PI) / 9;       // seconds in one gallop; everything on the sleigh repeats with it, so it can be pre-drawn
const CYC = 1 / CYCLE;
function drawReindeer(ctx, x, y0, phase, time, lead) {
  const y = y0 + Math.sin(phase * 2) * 2.2; // the rise and fall of the gallop

  // one leg: thigh, knee that folds as the leg swings forward, cannon bone, hoof
  const leg = (hx, hy, ph, col, w) => {
    const a1 = Math.sin(ph) * 0.8;
    const fold = Math.max(0, Math.sin(ph + 1.3)) * 1.05;
    const kx = hx + Math.sin(a1) * 12;
    const ky = hy + Math.cos(a1) * 12;
    const a2 = a1 - fold;
    const fx = kx + Math.sin(a2) * 12;
    const fy = ky + Math.cos(a2) * 12;
    stroke(ctx, hx, hy, kx, ky, col, w);
    stroke(ctx, kx, ky, fx, fy, col, w * 0.62);
    stroke(ctx, fx, fy, fx + Math.sin(a2 - 0.35) * 3.5, fy + Math.cos(a2 - 0.35) * 3.5, '#241812', w * 0.75);
  };
  const antler = (ox, oy, col, w) => {
    ctx.strokeStyle = col;
    ctx.lineCap = 'round';
    ctx.lineWidth = w;
    ctx.beginPath();
    ctx.moveTo(x + 31 + ox, y - 30 + oy);
    ctx.quadraticCurveTo(x + 22 + ox, y - 40 + oy, x + 16 + ox, y - 55 + oy);
    ctx.stroke();
    ctx.lineWidth = w * 0.65;
    [[26, 37, 33, 46], [22, 44, 13, 47], [19, 50, 24, 56], [18, 52, 10, 55]].forEach(([a, b, c, d]) => {
      ctx.beginPath();
      ctx.moveTo(x + a + ox, y - b + oy);
      ctx.lineTo(x + c + ox, y - d + oy);
      ctx.stroke();
    });
  };

  const dark = '#5a3a21';
  const coat = '#8c5b34';
  leg(x + 12, y + 7, phase + Math.PI, dark, 4.6); // far legs, in shadow
  leg(x - 12, y + 7, phase, dark, 4.8);
  antler(-4, 2, '#a38d68', 2.2); // far antler

  // torso: powerful chest, tapering to the rump
  ctx.fillStyle = grad(ctx, 0, y - 12, 0, y + 11, [[0, '#b27d4f'], [0.45, coat], [1, '#5c3b21']]);
  ctx.beginPath();
  ctx.moveTo(x - 23, y - 2);
  ctx.bezierCurveTo(x - 22, y - 12, x - 6, y - 13, x + 6, y - 11);
  ctx.bezierCurveTo(x + 16, y - 11, x + 24, y - 6, x + 24, y + 3);
  ctx.bezierCurveTo(x + 22, y + 11, x + 10, y + 11, x + 2, y + 9);
  ctx.bezierCurveTo(x - 8, y + 10, x - 20, y + 9, x - 23, y - 2);
  ctx.fill();
  blob(ctx, x + 1, y + 8, 17, 3.600, 'rgba(238, 224, 198, 0.9)'); // pale belly
  blob(ctx, x - 8, y - 6, 11, 3.400, 'rgba(255, 224, 180, 0.22)', -0.15); // light on the back
  blob(ctx, x + 18, y - 1, 6, 8, 'rgba(240, 226, 200, 0.95)'); // the cream chest
  blob(ctx, x - 22, y - 6, 3.400, 2.800, '#f3ecdf'); // short white tail
  // neck and head
  ctx.fillStyle = grad(ctx, x + 10, y - 30, x + 26, y, [[0, '#a2703f'], [1, '#6f4626']]);
  ctx.beginPath();
  ctx.moveTo(x + 9, y - 8);
  ctx.bezierCurveTo(x + 15, y - 20, x + 21, y - 27, x + 30, y - 30);
  ctx.lineTo(x + 35, y - 27);
  ctx.bezierCurveTo(x + 39, y - 23, x + 44, y - 20, x + 47, y - 18);
  ctx.lineTo(x + 47, y - 14.500);
  ctx.bezierCurveTo(x + 42, y - 13, x + 37, y - 12, x + 33, y - 12);
  ctx.bezierCurveTo(x + 31, y - 6, x + 28, y - 1, x + 25, y + 4);
  ctx.lineTo(x + 12, y + 2);
  ctx.closePath();
  ctx.fill();
  for (let k = 0; k < 7; k += 1) { // a shaggy pale throat ruff
    const t = k / 6;
    stroke(ctx, x + 33 - t * 9, y - 12 + t * 15, x + 29 - t * 10, y - 8 + t * 16, '#f0e4d0', 2.2);
  }
  blob(ctx, x + 44.500, y - 16.500, 4.200, 2.800, '#c9a67d', 0.35); // lighter muzzle
  blob(ctx, x + 38, y - 24.500, 1.800, 1.500, '#140d08'); // eye
  blob(ctx, x + 38.500, y - 25, 0.600, 0.600, '#fff');
  ctx.fillStyle = '#7a4c2b'; // ear, laid back
  ctx.beginPath();
  ctx.moveTo(x + 31, y - 29);
  ctx.quadraticCurveTo(x + 24, y - 33, x + 22, y - 38);
  ctx.quadraticCurveTo(x + 30, y - 36, x + 34, y - 28);
  ctx.fill();
  if (lead) {
    ctx.save();
    ctx.shadowColor = '#ff2a2a';
    ctx.shadowBlur = 14;
    blob(ctx, x + 47.500, y - 16.500, 3, 3, radial(ctx, x + 47.500, y - 16.500, 3, [[0, '#ff9a9a'], [1, '#e01212']]));
    ctx.restore();
  } else blob(ctx, x + 47, y - 16.500, 1.800, 1.500, '#1d130d');
  antler(0, 0, '#dcc79e', 2.600); // near antler
  leg(x + 12, y + 7, phase, coat, 4.800); // near legs
  leg(x - 12, y + 7, phase + Math.PI, coat, 5);

  // cold breath
  for (let k = 0; k < 3; k += 1) {
    const f = (time * CYC + k / 3 + x * 0.01) % 1;
    ctx.globalAlpha = (1 - f) * 0.4;
    blob(ctx, x + 50 + f * 20, y - 17 - f * 7, 2 + f * 5, 1.600 + f * 4, '#fff');
  }
  ctx.globalAlpha = 1;
}

function drawSleigh(ctx, time) {
  const gait = time * 9;

  // speed streaks and a trail of sparkle
  for (let k = 0; k < 4; k += 1) {
    ctx.globalAlpha = 0.18 - k * 0.03;
    stroke(ctx, -128 - k * 6, -26 + k * 14, -190 - k * 16, -26 + k * 14, '#fff', 1.400);
  }
  for (let k = 0; k < 9; k += 1) {
    ctx.globalAlpha = (0.9 - k * 0.09) * (0.55 + 0.45 * Math.sin(time * 9 + k * 2));
    blob(ctx, -126 - k * 12, 4 + Math.sin(time * 9 + k * 0.7) * 8, 2.800 - k * 0.2, 2.800 - k * 0.2, '#ffe9a3');
  }
  ctx.globalAlpha = 1;

  // reindeer, leader at the front; the reins sag between them and Santa's hands
  const xs = [-4, 52, 108];
  [...xs].reverse().forEach((x, n) => drawReindeer(ctx, x, -15, gait + n * 0.9, time, n === 0 ? true : false));
  ctx.strokeStyle = '#5a3a1d';
  ctx.lineWidth = 1.300;
  xs.forEach((x) => {
    ctx.beginPath();
    ctx.moveTo(-48, -16);
    ctx.quadraticCurveTo((x - 48) / 2 - 20, -8 + Math.sin(time * 9) * 2, x + 14, -25);
    ctx.stroke();
  });

  // snow thrown up behind the runners
  for (let k = 0; k < 6; k += 1) {
    const f = (time * 2 * CYC + k / 6) % 1;
    ctx.globalAlpha = (1 - f) * 0.55;
    blob(ctx, -120 - f * 46, 15 - f * 9, 1.600 + f * 4.500, 1.200 + f * 3, '#fff');
  }
  ctx.globalAlpha = 1;

  // runners: polished steel with a curled tip
  ctx.strokeStyle = grad(ctx, 0, 12, 0, 20, [[0, '#f2f2f6'], [1, '#7d7d8a']]);
  ctx.lineWidth = 3.400;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-118, 16);
  ctx.lineTo(-50, 17);
  ctx.bezierCurveTo(-38, 17, -30, 12, -31, 0);
  ctx.stroke();
  stroke(ctx, -100, 8, -100, 16, '#c9a227', 2.400);
  stroke(ctx, -64, 8, -64, 16, '#c9a227', 2.400);

  // the carriage: deep lacquered red, gold trim, curled front
  ctx.fillStyle = grad(ctx, 0, -28, 0, 10, [[0, '#c4222b'], [0.5, '#9a1219'], [1, '#5e0a10']]);
  ctx.beginPath();
  ctx.moveTo(-117, -30);
  ctx.bezierCurveTo(-122, -14, -108, 8, -82, 9);
  ctx.lineTo(-48, 9);
  ctx.bezierCurveTo(-36, 8, -32, -4, -38, -14);
  ctx.bezierCurveTo(-42, -10, -46, -8, -52, -8);
  ctx.lineTo(-103, -8);
  ctx.bezierCurveTo(-108, -14, -110, -22, -108, -30);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = grad(ctx, -120, 0, -30, 0, [[0, '#ffe27a'], [0.5, '#c9a227'], [1, '#ffe27a']]);
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.lineWidth = 1.200;
  ctx.beginPath();
  ctx.moveTo(-104, 2);
  ctx.bezierCurveTo(-80, 6, -56, 4, -42, -4); // a gold swag along the side
  ctx.stroke();

  // sack of toys with parcels
  blob(ctx, -100, -18, 11, 13, grad(ctx, -111, -30, -89, -5, [[0, '#a8743f'], [1, '#5f3f1f']]));
  ctx.fillStyle = '#1f8f4a';
  ctx.fillRect(-107, -38, 9, 9);
  ctx.fillStyle = '#2f6fe0';
  ctx.fillRect(-97, -40, 9, 10);
  stroke(ctx, -102.500, -38, -102.500, -29, '#ffd24a', 1.600);
  stroke(ctx, -92.500, -40, -92.500, -30, '#fff', 1.600);
  stroke(ctx, -105, -29, -94, -29, '#6b4620', 2.400); // tied neck

  // Santa: heavy red coat, black belt, fur trim
  ctx.fillStyle = grad(ctx, -90, -34, -62, -6, [[0, '#e0322f'], [1, '#8a1214']]);
  ctx.beginPath();
  ctx.moveTo(-90, -4);
  ctx.bezierCurveTo(-93, -24, -86, -34, -76, -34);
  ctx.bezierCurveTo(-66, -34, -60, -24, -62, -4);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#16161c';
  ctx.fillRect(-90, -17, 28, 4.200);
  ctx.strokeStyle = '#ffd24a';
  ctx.lineWidth = 1.800;
  ctx.strokeRect(-80.500, -18, 8, 6);
  stroke(ctx, -76.500, -34, -76.500, -5, '#fff', 3.400); // white fur down the front
  // an arm out to the reins, in a black glove
  stroke(ctx, -67, -29, -52, -17, '#c52a2c', 7);
  blob(ctx, -50, -16, 3.800, 3.400, '#15151a');
  // head and beard
  blob(ctx, -76, -41, 8.500, 9, radial(ctx, -77, -43, 11, [[0, '#f6c3a0'], [1, '#d28f6b']]));
  blob(ctx, -82, -39, 2.800, 2.200, 'rgba(255, 110, 110, 0.45)');
  blob(ctx, -69.500, -39, 2.800, 2.200, 'rgba(255, 110, 110, 0.45)');
  blob(ctx, -75.500, -38.500, 2, 1.800, '#e59a88');
  blob(ctx, -80, -43, 1.200, 1.500, '#2a1a12');
  blob(ctx, -71.500, -43, 1.200, 1.500, '#2a1a12');
  stroke(ctx, -83, -46, -78, -46.500, '#fff', 1.800);
  stroke(ctx, -74, -46.500, -69, -46, '#fff', 1.800);
  ctx.fillStyle = grad(ctx, 0, -38, 0, -17, [[0, '#ffffff'], [1, '#d5dbe6']]);
  ctx.beginPath();
  ctx.moveTo(-84, -39);
  ctx.bezierCurveTo(-90, -22, -72, -14, -66, -30);
  ctx.bezierCurveTo(-65, -36, -67, -39, -68, -40);
  ctx.bezierCurveTo(-72, -33, -80, -33, -84, -39);
  ctx.fill();
  ctx.strokeStyle = 'rgba(150, 165, 190, 0.7)';
  ctx.lineWidth = 0.800;
  for (let k = 0; k < 5; k += 1) { // the texture of the beard
    ctx.beginPath();
    ctx.moveTo(-82 + k * 3, -33);
    ctx.quadraticCurveTo(-83 + k * 3.400, -26, -80 + k * 3.200, -21 + (k % 2) * 3);
    ctx.stroke();
  }
  blob(ctx, -79.500, -35, 5.500, 2.600, '#fff', 0.35); // the moustache
  blob(ctx, -71, -35, 5.500, 2.600, '#fff', -0.35);
  // the hat, its tail streaming back in the wind
  const flap = Math.sin(time * 9) * 2.500;
  ctx.fillStyle = grad(ctx, -100, -66, -66, -46, [[0, '#e0322f'], [1, '#9c1519']]);
  ctx.beginPath();
  ctx.moveTo(-66, -47);
  ctx.bezierCurveTo(-66, -61, -78, -67, -92, -60);
  ctx.bezierCurveTo(-96, -58, -98, -54, -100, -52 + flap);
  ctx.bezierCurveTo(-90, -54, -87, -50, -85, -47);
  ctx.closePath();
  ctx.fill();
  blob(ctx, -100.500, -51.500 + flap, 4.200, 4.200, radial(ctx, -100.500, -51.500 + flap, 5, [[0, '#fff'], [1, '#d8dde8']]));
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.roundRect(-86, -50, 21, 6.500, 3.200); // the fur band
  ctx.fill();
}

/* A real picture of the sleigh, if one has been added at public/occasions/sleigh.png (a transparent PNG facing right).
   It is then used in place of the drawing. */
const sleighPhoto = { img: null, ready: false };
function loadSleighPhoto() {
  if (sleighPhoto.img || typeof Image === 'undefined') return;
  const img = new Image();
  img.onload = () => { sleighPhoto.ready = img.naturalWidth > 0; };
  img.src = '/occasions/sleigh.png';
  sleighPhoto.img = img;
}
/* The drawing is expensive (three shaded reindeer and a sleigh), so one gallop cycle is drawn once, a few frames at a time while
   the browser is idle, into a sprite sheet. After that each animation frame is a single drawImage. Until it is ready the
   sleigh is drawn live as before. */
const BOX = { x: -260, y: -100, w: 470, h: 132 };
const SHEET = { n: 36, cols: 6, scale: 1.25, canvas: null, built: 0, halo: null };
function sheetStep() {
  if (SHEET.built >= SHEET.n) return;
  const fw = Math.round(BOX.w * SHEET.scale); const fh = Math.round(BOX.h * SHEET.scale);
  if (!SHEET.canvas) {
    SHEET.canvas = document.createElement('canvas');
    SHEET.canvas.width = fw * SHEET.cols; SHEET.canvas.height = fh * Math.ceil(SHEET.n / SHEET.cols);
  }
  const c = SHEET.canvas.getContext('2d');
  for (let k = 0; k < 4 && SHEET.built < SHEET.n; k += 1, SHEET.built += 1) {
    const f = SHEET.built;
    c.setTransform(SHEET.scale, 0, 0, SHEET.scale, (f % SHEET.cols) * fw - BOX.x * SHEET.scale, Math.floor(f / SHEET.cols) * fh - BOX.y * SHEET.scale);
    drawSleigh(c, (f / SHEET.n) * CYCLE);
  }
  c.setTransform(1, 0, 0, 1, 0, 0);
  (window.requestIdleCallback || ((fn) => setTimeout(fn, 60)))(sheetStep);
}
function paintSleigh(ctx, time) {
  if (sleighPhoto.ready) {
    const { img } = sleighPhoto;
    const w = 240;
    ctx.drawImage(img, -w / 2, (-w * (img.naturalHeight / img.naturalWidth)) / 2, w, w * (img.naturalHeight / img.naturalWidth));
    return;
  }
  if (!SHEET.halo) { // a warm glow around the sleigh, drawn once
    SHEET.halo = document.createElement('canvas'); SHEET.halo.width = 190; SHEET.halo.height = 160;
    const h = SHEET.halo.getContext('2d');
    h.fillStyle = radial(h, 95, 80, 85, [[0, 'rgba(255, 205, 90, 0.38)'], [1, 'rgba(255, 205, 90, 0)']]);
    h.fillRect(0, 0, 190, 160);
    (window.requestIdleCallback || ((fn) => setTimeout(fn, 60)))(sheetStep);
  }
  ctx.drawImage(SHEET.halo, -190, -160, 380, 320);
  if (SHEET.built >= SHEET.n) {
    const fw = Math.round(BOX.w * SHEET.scale); const fh = Math.round(BOX.h * SHEET.scale);
    const f = Math.floor(((time % CYCLE) / CYCLE) * SHEET.n) % SHEET.n;
    ctx.drawImage(SHEET.canvas, (f % SHEET.cols) * fw, Math.floor(f / SHEET.cols) * fh, fw, fh, BOX.x, BOX.y, BOX.w, BOX.h);
  } else drawSleigh(ctx, time);
}

export default function HeroOccasion({ front = false }) {
  const occasion = useOccasion();
  const ref = useRef(null);
  const id = occasion?.id;

  useEffect(() => {
    const canvas = ref.current;
    if (!occasion || !canvas || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    const ctx = canvas.getContext('2d');

    const sprites = new Map();
    const art = (g) => {
      if (!sprites.has(g)) sprites.set(g, sprite(g));
      return sprites.get(g);
    };
    loadSleighPhoto();
    const items = [];
    occasion.layers.forEach((layer, li) => {
      if (front && !FRONT_MODES.includes(layer.mode)) return;
      if (front && layer.count < 5) return; // a lone sleigh or eagle appears once, behind the text
      const count = front ? Math.round(layer.count / 5) : layer.count > 3 ? Math.round(layer.count * 1.3) : layer.count;
      for (let k = 0; k < count; k += 1) {
        const i = (front ? k * 5 + 2 : k) + li * 17;
        const period = layer.period ? between(layer.period, spread(i, 19)) : 6;
        items.push({
          art: layer.glyphs[i % layer.glyphs.length] === 'sleigh' ? null : art(layer.glyphs[i % layer.glyphs.length]),
          draw: layer.glyphs[i % layer.glyphs.length] === 'sleigh' ? paintSleigh : null,
          pause: layer.pause,
          wait: layer.pause ? between(layer.pause, spread(i, 43)) * 0.4 : 0, // the first one does not make you wait long
          mode: layer.mode,
          x: spread(i, 41),
          y: layer.mode === 'fly' && layer.band ? between(layer.band, spread(i, 67)) : spread(i, 67),
          size: between(layer.size, spread(i, 53)) * (front ? 1.5 : 1.2),
          speed: layer.speed ? between(layer.speed, spread(i, 29)) : 0,
          len: layer.len ? between(layer.len, spread(i, 37)) : 0,
          band: layer.band,
          period,
          t: spread(i, 23), // where in its cycle it starts, so they are not in step
          ground: 0.86 + spread(i, 59) * 0.1, // how far down the bottom edge it travels
          alpha: front ? 1 : 0.8 + spread(i, 79) * 0.2,
          phase: spread(i, 13) * Math.PI * 2,
          turn: (spread(i, 31) - 0.5) * 1.6,
        });
      }
    });

    // a soft coloured bulb glow, drawn once per colour
    const bulbs = (occasion.lights || []).map((c) => {
      const b = document.createElement('canvas');
      b.width = b.height = 48;
      const x = b.getContext('2d');
      const g = x.createRadialGradient(24, 24, 0, 24, 24, 24);
      g.addColorStop(0, '#fff');
      g.addColorStop(0.18, c);
      g.addColorStop(0.45, `${c}88`);
      g.addColorStop(1, `${c}00`);
      x.fillStyle = g;
      x.fillRect(0, 0, 48, 48);
      return b;
    });

    // the front layer reacts to the visitor: sparkles follow the pointer and a click throws the occasion around
    let fx = [];
    const host = canvas.parentElement;
    const glyphs = occasion.layers.flatMap((l) => l.glyphs).filter((g) => g !== 'sleigh');
    let lastTrail = 0;
    const where = (e) => {
      const r = canvas.getBoundingClientRect();
      return [e.clientX - r.left, e.clientY - r.top];
    };
    const onMove = (e) => {
      if (occasion.calm || performance.now() - lastTrail < 45) return;
      lastTrail = performance.now();
      const [x, y] = where(e);
      fx.push({ art: art('✨'), x, y, vx: (Math.random() - 0.5) * 30, vy: 10 + Math.random() * 25, g: 0, life: 0, ttl: 0.7, size: 10 + Math.random() * 12, spin: 0, rot: 0 });
    };
    const onClick = (e) => {
      if (e.target.closest('a, button, input, select, textarea, [role="slider"]')) return;
      const [x, y] = where(e);
      for (let k = 0; k < 18; k += 1) {
        const a = Math.random() * Math.PI * 2;
        const v = 120 + Math.random() * 260;
        fx.push({ art: art(glyphs[k % glyphs.length]), x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 120, g: 520, life: 0, ttl: 1.2 + Math.random() * 0.5, size: 18 + Math.random() * 16, spin: (Math.random() - 0.5) * 8, rot: 0 });
      }
    };
    if (front) {
      host.addEventListener('pointermove', onMove);
      host.addEventListener('click', onClick);
    }

    let W = 0;
    let H = 0;
    const size = () => {
      W = canvas.clientWidth;
      H = canvas.clientHeight;
      canvas.width = W;
      canvas.height = H;
    };
    size();

    // fireworks: a rocket-less burst of sparks that arc and fade
    let sparks = [];
    let nextBurst = 0.4;
    let rockets = [];
    let fountain = []; // sparks from the ground fountains (anars)
    const burst = (cx = W * (0.12 + Math.random() * 0.76), cy = H * (0.12 + Math.random() * 0.45)) => {
      const colors = occasion.fireworks;
      const base = colors[Math.floor(Math.random() * colors.length)];
      const power = 90 + Math.random() * 90;
      for (let k = 0; k < 44; k += 1) {
        const a = (k / 44) * Math.PI * 2;
        const v = power * (0.75 + Math.random() * 0.25);
        sparks.push({ x: cx, y: cy, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0, ttl: 1.1 + Math.random() * 0.5, color: Math.random() < 0.25 ? colors[Math.floor(Math.random() * colors.length)] : base });
      }
    };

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

      if (!front) {
        // a warm light that slowly breathes behind everything
        occasion.glow.forEach((c, k) => {
          const cx = W * (k ? 0.82 : 0.16);
          const cy = H * (k ? 0.7 : 0.3);
          const r = H * (0.75 + 0.08 * Math.sin(time * 0.9 + k * 2));
          ctx.drawImage(lightSprite(`${c}${k ? '3a' : '4a'}`), cx - r, cy - r, r * 2, r * 2);
        });
        // a row of clay lamps along the bottom, flames flickering
        if (occasion.diyas) {
          const gap = Math.max(90, W / 14);
          for (let x = gap / 2, n = 0; x < W; x += gap, n += 1) {
            const y = H - 24;
            const flick = 1 + 0.18 * Math.sin(time * 9 + n * 2.3) + 0.1 * Math.sin(time * 14 + n);
            ctx.drawImage(lightSprite('#ffbe468c'), x - 46 * flick, y - 10 - 46 * flick, 92 * flick, 92 * flick);
            ctx.fillStyle = '#b5651d'; // the clay bowl
            ctx.beginPath();
            ctx.moveTo(x - 17, y - 5);
            ctx.quadraticCurveTo(x, y + 16, x + 17, y - 5);
            ctx.quadraticCurveTo(x, y - 1, x - 17, y - 5);
            ctx.fill();
            ctx.strokeStyle = '#e0a050';
            ctx.lineWidth = 1.8;
            ctx.beginPath();
            ctx.moveTo(x - 17, y - 5);
            ctx.quadraticCurveTo(x, y - 1, x + 17, y - 5);
            ctx.stroke();
            const h = 17 * flick; // the flame
            { const fw = 28 * ((h + 1) / 40) * 1.1; ctx.drawImage(flameSprite(), x - fw / 2, y - 5 - h, fw, h + 1); }
          }
        }
        // fountains (anars) that spray sparks up from the ground, each for a few seconds in turn
        if (occasion.crackers) {
          [0.2, 0.52, 0.82].forEach((fx0, n) => {
            if (((time + n * 2.6) % 8) > 3) return;
            for (let k = 0; k < 2; k += 1) {
              fountain.push({ x: W * fx0 + (Math.random() - 0.5) * 8, y: H - 30, vx: (Math.random() - 0.5) * 120, vy: -(200 + Math.random() * 190), life: 0, ttl: 0.7 + Math.random() * 0.5, color: ['#ffd23b', '#ff9a3d', '#fff3b0', '#ff5a1f'][Math.floor(Math.random() * 4)] });
            }
          });
          fountain = fountain.filter((f) => {
            f.life += dt;
            if (f.life >= f.ttl) return false;
            f.vy += 460 * dt;
            f.x += f.vx * dt;
            f.y += f.vy * dt;
            ctx.globalAlpha = 1 - f.life / f.ttl;
            ctx.fillStyle = f.color;
            ctx.beginPath();
            ctx.arc(f.x, f.y, 2.2, 0, Math.PI * 2);
            ctx.fill();
            ctx.globalAlpha = 1;
            return true;
          });
        }
        // a string of lights swagged across the top
        if (bulbs.length) {
          const swags = Math.max(2, Math.round(W / 420));
          const gap = 44;
          const wireY = (x) => 6 + Math.abs(Math.sin((x / W) * Math.PI * swags)) * 26;
          ctx.strokeStyle = 'rgba(20, 70, 40, 0.75)';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          for (let x = 0; x <= W; x += 6) ctx[x ? 'lineTo' : 'moveTo'](x, wireY(x));
          ctx.stroke();
          for (let x = gap / 2, n = 0; x < W; x += gap, n += 1) {
            const y = wireY(x) + 5;
            const lit = 0.55 + 0.45 * Math.sin(time * 3 + n * 1.7);
            ctx.globalAlpha = 0.5 + 0.5 * lit;
            ctx.drawImage(bulbs[n % bulbs.length], x - 15, y - 12, 30, 30);
            ctx.globalAlpha = 1;
          }
        }
      }

      if (occasion.fireworks && !front) {
        for (nextBurst -= dt; nextBurst <= 0; nextBurst += 0.9 + Math.random() * 1.1) {
          if (occasion.crackers) { // a rocket climbs from the ground and bursts
            rockets.push({ x: W * (0.1 + Math.random() * 0.8), y: H, to: H * (0.12 + Math.random() * 0.4), color: occasion.fireworks[Math.floor(Math.random() * occasion.fireworks.length)] });
          } else burst();
        }
        rockets = rockets.filter((r) => {
          r.y -= 430 * dt;
          if (r.y <= r.to) { burst(r.x, r.y); return false; }
          const g = ctx.createLinearGradient(r.x, r.y, r.x, r.y + 46);
          g.addColorStop(0, r.color);
          g.addColorStop(1, `${r.color}00`);
          ctx.strokeStyle = g;
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.moveTo(r.x, r.y);
          ctx.lineTo(r.x, r.y + 46);
          ctx.stroke();
          return true;
        });
        sparks = sparks.filter((s) => {
          s.life += dt;
          if (s.life >= s.ttl) return false;
          s.vy += 70 * dt; // gravity
          s.vx *= 0.985;
          s.x += s.vx * dt;
          s.y += s.vy * dt;
          const left = 1 - s.life / s.ttl;
          ctx.globalAlpha = left;
          ctx.strokeStyle = s.color;
          ctx.lineWidth = 2.2;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(s.x, s.y);
          ctx.lineTo(s.x - s.vx * 0.035, s.y - s.vy * 0.035); // a short trail
          ctx.stroke();
          return true;
        });
      }

      items.forEach((p) => {
        let px;
        let py;
        let angle = 0;
        let scale = 1;
        let alpha = p.alpha;
        switch (p.mode) {
          case 'fly': { // crosses the sky, rests off screen for a while, and returns at a new height
            if (p.wait > 0) { p.wait -= dt; return; }
            p.x += (p.speed * dt) / W;
            if (p.x > 1.15) {
              p.x = -0.15;
              p.y = p.band ? between(p.band, Math.random()) : 0.08 + Math.random() * 0.6;
              if (p.pause) p.wait = between(p.pause, Math.random());
            }
            px = p.x * W;
            py = p.y * H + Math.sin(time * (p.speed > 80 ? 5 : 1.4) + p.phase) * (p.speed > 80 ? 14 : 8);
            angle = Math.sin(time * (p.speed > 80 ? 5 : 1.4) + p.phase) * 0.18;
            break;
          }
          case 'glide': { // travels along the bottom edge; Santa's sleigh runs on it, smooth and level
            if (p.wait > 0) { p.wait -= dt; return; }
            const edge = p.draw ? 0.22 : 0.06; // a wide sprite leaves fully before it returns
            p.x += (p.speed * dt) / W;
            if (p.x > 1 + edge) {
              p.x = -edge;
              if (p.pause) p.wait = between(p.pause, Math.random());
            }
            px = p.x * W;
            py = p.draw ? H - 10 - 19 * (p.size / 240) : p.ground * H - Math.abs(Math.sin(time * 3 + p.phase)) * 4;
            break;
          }
          case 'hop': { // a series of arcs along the bottom edge
            p.x += (p.speed * dt) / W;
            if (p.x > 1.06) p.x = -0.06;
            const arc = Math.abs(Math.sin(p.x * W * 0.018 + p.phase));
            px = p.x * W;
            py = p.ground * H - arc * 34;
            angle = (arc - 0.5) * 0.3;
            break;
          }
          case 'hang': { // swings from a string fixed at the top
            const swing = Math.sin(time * 1.3 + p.phase) * 0.22;
            const top = (p.y * 0.1) * H; // strings start a little below the top edge, staggered
            px = p.x * W + Math.sin(swing) * p.len;
            py = top + Math.cos(swing) * p.len;
            ctx.globalAlpha = 0.5;
            ctx.strokeStyle = 'rgba(120, 120, 140, 0.7)';
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(p.x * W, top);
            ctx.lineTo(px, py - p.size * 0.4);
            ctx.stroke();
            angle = -swing;
            break;
          }
          case 'float':
          case 'pop': {
            p.t += dt / p.period;
            if (p.t >= 1) { p.t -= 1; p.x = 0.04 + Math.random() * 0.92; p.y = 0.05 + Math.random() * 0.85; } // turns up somewhere new
            if (p.mode === 'pop') {
              const grow = Math.min(1, p.t / 0.15);
              const fade = Math.min(1, (1 - p.t) / 0.2);
              scale = easeOutBack(grow) * (0.85 + 0.15 * fade);
              alpha *= fade;
              px = p.x * W;
              py = p.y * H - Math.sin(Math.min(1, p.t / 0.3) * Math.PI) * 6;
              angle = (1 - grow) * -0.5;
            } else {
              alpha *= Math.sin(Math.PI * p.t); // fades in, hangs there, fades out
              px = p.x * W + Math.sin(time * 0.5 + p.phase) * 22;
              py = p.y * H + Math.cos(time * 0.6 + p.phase) * 12;
              angle = Math.sin(time * 0.7 + p.phase) * 0.2;
            }
            break;
          }
          default: { // fall and rise
            p.y += ((p.mode === 'rise' ? -p.speed : p.speed) * dt) / H;
            if (p.y > 1.06) p.y = -0.06;
            if (p.y < -0.06) p.y = 1.06;
            px = p.x * W + Math.sin(time * 0.8 + p.phase) * 18;
            py = p.y * H;
            angle = Math.sin(time * 0.9 + p.phase) * 0.5 * p.turn;
          }
        }
        ctx.globalAlpha = Math.max(0, alpha);
        ctx.setTransform(Math.cos(angle) * scale, Math.sin(angle) * scale, -Math.sin(angle) * scale, Math.cos(angle) * scale, px, py);
        if (p.draw) {
          ctx.scale(p.size / 240, p.size / 240);
          p.draw(ctx, time);
        } else ctx.drawImage(p.art, -p.size / 2, -p.size / 2, p.size, p.size);
        ctx.setTransform(1, 0, 0, 1, 0, 0);
      });
      fx = fx.filter((f) => {
        f.life += dt;
        if (f.life >= f.ttl) return false;
        f.vy += f.g * dt;
        f.x += f.vx * dt;
        f.y += f.vy * dt;
        f.rot += f.spin * dt;
        ctx.globalAlpha = Math.min(1, (1 - f.life / f.ttl) * 1.5);
        ctx.setTransform(Math.cos(f.rot), Math.sin(f.rot), -Math.sin(f.rot), Math.cos(f.rot), f.x, f.y);
        ctx.drawImage(f.art, -f.size / 2, -f.size / 2, f.size, f.size);
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        return true;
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
      offResize();
      host.removeEventListener('pointermove', onMove);
      host.removeEventListener('click', onClick);
    };
  }, [id, front]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!occasion) return null;
  return <canvas key={`${id}-${front}`} ref={ref} className={`hero-weather hero-occasion ${front ? 'hero-weather--front' : ''}`} aria-hidden="true" />;
}
