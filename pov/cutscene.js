// Opening story: three storybook panels before the first night. Scenes are painted once into a cache with the
// village painters (scenery.js) and the story art (story-art.js, mouse-art.js); figures, flames, dust and snow
// are animated on top. Compositions are 1000 x 700 units, fitted to the screen.
import { storyPainters } from './scenery.js';
import { drawStoryMouse } from './mouse-art.js';
import { drawStoryNutcracker, paintTerricon, paintHeadframe, paintMineTunnel } from './story-art.js';

const STORY_KEY = 'nsn_pov_story_done';
const TYPE_RATE = 42;       // characters per second
const HOLD = 6.5;           // seconds a fully typed panel stays before moving on
const seeded = (seed) => () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
const hash = (i, k) => { const s = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return s - Math.floor(s); };
const mouseState = (type) => ({ hp: 1, armor: 0, pole: false, jumpT: 0, flying: false, enraged: false, commandLeft: type === 'K' ? 1 : 0 });

export function storySeen() { try { return localStorage.getItem(STORY_KEY) === '1'; } catch (e) { return false; } }

function sky(c, P, random, horizon) {
  c.fillStyle = P.wash(0, horizon, '#10182f', '#1b2d4c', '#4e6982');
  c.fillRect(-2000, -2000, 5000, 2000 + horizon + 2);
  for (let i = 0; i < 150; i++) P.dot(random() * 1000, random() * horizon * 0.8, 0.35 + random(), i % 9 === 0 ? '#f4e4c6bb' : '#d6e6fc54');
}
function moon(c, P, x, y, r) {
  P.glow(x, y, r * 2.8, '#ffebba37');
  P.dot(x, y, r, P.wash(y - r, y + r, '#fff3cf', '#ebd9ad', '#d2cfbc'));
  c.save(); c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.clip();
  P.shadow(x - r * 0.25, y + r * 0.2, r * 0.44, r * 0.27, '#b2a59354');
  P.shadow(x + r * 0.47, y - r * 0.33, r * 0.34, r * 0.22, '#aaab9e59');
  c.restore();
}
function cityLights(P, random, y0, depth, n) {
  for (let i = 0; i < n; i++) {
    const x = random() * 1000, y = y0 + random() * depth;
    P.glow(x, y, 5, '#ffd08038');
    P.dot(x, y, 0.8 + random() * 0.8, random() > 0.72 ? '#ffb36b' : '#ffe39a');
  }
}
function snowball(c, x, y, r) {
  const g = c.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
  g.addColorStop(0, '#ffffff'); g.addColorStop(0.6, '#e5eff7'); g.addColorStop(1, '#a8bed8');
  c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
}
function falling(c, W, H, t, dpr, heavy) { // screen-space snowfall, deterministic per flake
  c.fillStyle = '#e5eff7';
  for (let i = 0; i < (heavy ? 110 : 70); i++) {
    const v = 18 + hash(i, 1) * 34, x = ((hash(i, 2) * W + Math.sin(t * 0.7 + i) * 18) % W + W) % W;
    const y = (hash(i, 3) * H + t * v) % (H + 10), r = (0.7 + hash(i, 4) * 1.7) * dpr;
    c.globalAlpha = 0.25 + hash(i, 5) * 0.45; c.beginPath(); c.arc(x * dpr, y * dpr, r, 0, Math.PI * 2); c.fill();
  }
  c.globalAlpha = 1;
}

const PANELS = [
  { // Christmas Eve in Karaganda: the miners' tree on the old terricon, the carved Nutcracker beside it
    title: 'story1t', text: 'story1', focus: [520, 330], snow: true,
    paint(c, P, rnd) {
      sky(c, P, rnd, 430); moon(c, P, 790, 95, 24);
      paintTerricon(c, P, 140, 425, 130, 105, false);
      paintTerricon(c, P, 880, 428, 160, 130, false);
      paintTerricon(c, P, 660, 420, 90, 70, false);
      c.fillStyle = P.wash(410, 445, '#24324d', '#3c566d'); c.fillRect(-2000, 414, 5000, 34);
      cityLights(P, rnd, 418, 18, 110);
      for (const [x, y, w, hh] of [[-260, 428, 150, 120], [1250, 430, 170, 140]]) paintTerricon(c, P, x, y, w, hh, false);
      for (let i = 0; i < 70; i++) { const x = rnd() < 0.5 ? -420 + rnd() * 420 : 1000 + rnd() * 420, y = 418 + rnd() * 18; P.glow(x, y, 5, '#ffd08038'); P.dot(x, y, 0.8 + rnd() * 0.8, '#ffe39a'); }
      c.fillStyle = P.wash(440, 760, '#587792', '#8aa7c4', '#6c8cac', '#375673'); c.fillRect(-2000, 440, 5000, 3000);
      for (let i = 0; i < 26; i++) P.drift(rnd() * 1060 - 30, 470 + rnd() * 260, 12 + rnd() * 100, 5 + rnd() * 14, i % 4 ? '#a8bed857' : '#2f537547');
      paintHeadframe(c, P, 245, 566, 150);
      paintTerricon(c, P, 520, 566, 300, 330, true);
      for (const [x, y, s] of [[436, 548, 17], [474, 476, 14], [500, 404, 12], [488, 338, 10]]) P.lantern(x, y, s);
      P.tree(520, 241, 92, 1, true, 0.95);
      P.cottage(95, 612, 100, '#8e5240', false, 102, 619);
      P.cottage(905, 600, 92, '#70452e', true, 898, 607);
      P.lantern(330, 642, 40); P.lantern(722, 634, 38);
      P.cottage(-170, 606, 96, '#834237', true, -177, 613); P.cottage(1170, 610, 98, '#79503e', false, 1177, 617);
      for (const [a, b, h, br] of [[10, 724, 240, 1], [995, 732, 250, 1], [62, 690, 150, 0.85], [942, 690, 140, 0.85],
        [-90, 700, 200, 0.9], [-300, 720, 230, 1], [1090, 705, 210, 0.9], [1300, 725, 240, 1]]) {
        P.shadow(a, b, h * 0.47, h * 0.09, '#20385391'); P.tree(a, b, h, 1, false, br); P.drift(a, b + 8, h * 0.51, h * 0.12, '#789bb7ae');
      }
    },
    animate(c, P, t) {
      c.save(); c.translate(560, 247); drawStoryNutcracker(c, 34, t); c.restore();
    },
  },
  { // Deep in the abandoned shaft the Mouse King wakes and raises his army
    title: 'story2t', text: 'story2', focus: [500, 500],
    paint(c, P) { paintMineTunnel(c, P); },
    animate(c, P, t) {
      for (let i = 0; i < 46; i++) { // coal dust drifting up through the lamplight
        const x = 140 + hash(i, 7) * 720 + 16 * Math.sin(t * 0.6 + i), y = 690 - ((t * (12 + hash(i, 8) * 16) + i * 41) % 560);
        P.dot(x, y, 0.9 + hash(i, 9) * 1.6, `rgba(150,160,175,${0.25 + 0.3 * hash(i, 6)})`);
      }
      const army = [['m', 458, 450, 50, 0], ['m', 545, 453, 48, 1.3], ['t', 408, 512, 80, 0.4], ['t', 595, 509, 80, 2.1],
        ['d', 330, 576, 108, 0.9], ['d', 670, 572, 108, 2.7], ['K', 500, 596, 170, 0]];
      for (const [type, x, y, s] of army) if (type === 't') P.glow(x + s * 0.42, y - s * 0.9, s * 1.6, '#ff9d4122');
      for (const [type, x, y, s, ph] of army) {
        P.shadow(x, y, s * 0.36, s * 0.07, '#00000066');
        c.save(); c.translate(x, y); drawStoryMouse(c, type, s, t + ph, mouseState(type)); c.restore();
      }
    },
  },
  { // At nightfall the toys come alive: the Nutcracker on the hilltop with a snowball, the mice climbing below
    title: 'story3t', text: 'story3', focus: [480, 470], snow: true,
    paint(c, P, rnd) {
      sky(c, P, rnd, 470); moon(c, P, 805, 108, 30);
      paintTerricon(c, P, 120, 470, 150, 120, false);
      paintTerricon(c, P, 930, 476, 170, 150, false);
      c.fillStyle = P.wash(452, 560, '#2a3d5a', '#1f2f49'); c.fillRect(-2000, 455, 5000, 200);
      cityLights(P, rnd, 462, 70, 130);
      for (const [x, y, w, hh] of [[-230, 474, 160, 130], [1230, 478, 150, 120]]) paintTerricon(c, P, x, y, w, hh, false);
      for (let i = 0; i < 80; i++) { const x = rnd() < 0.5 ? -420 + rnd() * 420 : 1000 + rnd() * 420, y = 462 + rnd() * 70; P.glow(x, y, 5, '#ffd08033'); P.dot(x, y, 0.8 + rnd() * 0.9, '#ffe39a'); }
      c.fillStyle = P.wash(480, 760, '#e5eff7', '#bfd0e2', '#8ea6c0');
      c.fill(new Path2D('M-2000 3000 L-2000 560 Q120 522 300 506 Q520 488 720 500 Q880 512 3000 548 L3000 3000Z'));
      P.ink('#ffffff55', 'M-2000 562 Q120 524 300 508 Q520 490 720 502 Q880 514 3000 550 L3000 556 Q880 520 720 510 Q520 498 300 516 Q120 532 -2000 570Z');
      for (let i = 0; i < 18; i++) P.drift(rnd() * 1060 - 30, 560 + rnd() * 170, 14 + rnd() * 90, 5 + rnd() * 12, i % 4 ? '#a8bed857' : '#2f537547');
      for (const [a, b, h, br] of [[-60, 720, 230, 1], [-250, 700, 200, 0.9], [1070, 725, 240, 1], [1260, 705, 210, 0.9]]) {
        P.shadow(a, b, h * 0.47, h * 0.09, '#20385391'); P.tree(a, b, h, 1, false, br); P.drift(a, b + 8, h * 0.51, h * 0.12, '#789bb7ae');
      }
      P.shadow(690, 596, 118, 22, '#20385391');
      P.tree(690, 596, 280, 1, true, 1.0);
      P.shadow(505, 600, 58, 12, '#20384e85');
      for (const [x, y, r] of [[478, 596, 21], [520, 598, 23], [499, 571, 19], [541, 576, 14]]) snowball(c, x, y, r);
    },
    animate(c, P, t) {
      for (const [type, x, y, s, ph] of [['m', 205, 548, 30, 0], ['t', 560, 534, 30, 1], ['m', 612, 530, 26, 2], ['d', 850, 556, 31, 0.5]]) {
        c.save(); c.translate(x, y); drawStoryMouse(c, type, s, t + ph, mouseState(type)); c.restore();
      }
      for (let i = 0; i < 26; i++) { // the toys wake: golden glints rising around the Nutcracker and the tree
        const a = i * 2.399 + t * 0.6, r = 70 + 60 * hash(i, 11), x = (i % 3 ? 360 : 690) + Math.cos(a) * r * 1.2;
        const y = (i % 3 ? 470 : 430) + Math.sin(a) * r * 0.7 - ((t * 22 + i * 13) % 70), k = 0.5 + 0.5 * Math.sin(t * 3 + i);
        P.glow(x, y, 9, `rgba(255,214,128,${0.32 * k})`); P.dot(x, y, 1.7, `rgba(255,240,190,${k})`);
      }
      P.shadow(360, 600, 70, 12, '#20384e85');
      c.save(); c.translate(360, 600); drawStoryNutcracker(c, 210, t, { snowball: true, alive: true }); c.restore();
    },
  },
];

export function playStory({ tr, audio, onDone }) {
  const root = document.getElementById('story'), cv = document.getElementById('story-cv'), ctx = cv.getContext('2d');
  const el = (id) => document.getElementById(id);
  const reduce = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  let W = 0, H = 0, dpr = 1, k = 1, ox = 0, oy = 0, idx = 0, start = 0, shown = -1, typedAt = 0, cache = null, raf = 0, finished = false;
  let scene = { x: 0, y: 0, w: 1, h: 1 }, side = false;

  // The picture gets the area the caption does not use, like a page in a storybook: above the text,
  // or beside it on short landscape screens. Main subjects stay inside x 180-820, y 80-660 of the composition.
  function layout() {
    W = window.innerWidth; H = window.innerHeight; dpr = Math.min(window.devicePixelRatio || 1, 2);
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    side = W / H > 1.6 && H < 560;
    root.classList.toggle('side', side);
    const card = root.querySelector('.story-card').getBoundingClientRect();
    scene = side ? { x: 0, y: 0, w: Math.max(200, card.left - 8), h: H } : { x: 0, y: 0, w: W, h: Math.max(160, card.top - 8) };
    const wide = scene.w / scene.h > 1.2;
    k = Math.min(scene.w / (wide ? 1000 : 640), scene.h / 620);
    ox = scene.x + (scene.w - 1000 * k) / 2;
    // tall screens: stand the ground on the caption and let the sky fill the top; otherwise centre it
    oy = 700 * k < scene.h ? scene.y + scene.h - 680 * k : scene.y + (scene.h - 700 * k) / 2;
    cache = null;
  }
  function reserveText(i) { // size the caption for the whole line before typing, so the picture never jumps
    const t = el('story-text');
    t.style.minHeight = ''; t.textContent = tr(PANELS[i].text);
    t.style.minHeight = t.getBoundingClientRect().height + 'px';
    t.textContent = '';
  }
  function paintCache() {
    const off = document.createElement('canvas'); off.width = cv.width; off.height = cv.height;
    const c = off.getContext('2d');
    c.setTransform(dpr * k, 0, 0, dpr * k, dpr * ox, dpr * oy);
    const rnd = seeded(7919 + idx * 104729);
    PANELS[idx].paint(c, storyPainters(c, rnd), rnd);
    cache = off;
  }
  function setText(n) {
    const full = tr(PANELS[idx].text);
    if (n === shown) return;
    shown = n;
    el('story-text').textContent = full.slice(0, n);
  }
  function showPanel(i) {
    idx = i; start = performance.now(); shown = -1; typedAt = 0; cache = null;
    el('story-kicker').textContent = `${i + 1} / ${PANELS.length}`;
    el('story-title').textContent = tr(PANELS[i].title);
    el('story-text').setAttribute('aria-label', tr(PANELS[i].text));
    el('story-next').textContent = tr(i === PANELS.length - 1 ? 'storyGo' : 'storyNext');
    reserveText(i); layout();
    setText(0);
    if (i > 0) audio.sfx.chime();
  }
  function advance() {
    const full = tr(PANELS[idx].text);
    if (shown < full.length) { setText(full.length); typedAt = (performance.now() - start) / 1000; return; } // finish the line first
    if (idx < PANELS.length - 1) showPanel(idx + 1); else finish();
  }
  function finish() {
    if (finished) return;
    finished = true;
    cancelAnimationFrame(raf);
    window.removeEventListener('resize', layout); window.removeEventListener('keydown', onKey);
    root.classList.add('hidden');
    try { localStorage.setItem(STORY_KEY, '1'); } catch (e) { /* ignore */ }
    onDone && onDone();
  }
  function onKey(e) {
    if (e.code === 'Escape') { e.preventDefault(); finish(); }
    else if (['Space', 'Enter', 'ArrowRight'].includes(e.code)) { e.preventDefault(); advance(); }
  }
  function frame(now) {
    if (finished) return;
    const e = (now - start) / 1000, full = tr(PANELS[idx].text);
    if (shown < full.length) { const n = Math.min(full.length, Math.floor(e * TYPE_RATE)); setText(n); if (n >= full.length) typedAt = e; }
    else if (e - typedAt > HOLD) { advance(); raf = requestAnimationFrame(frame); return; }
    if (!cache) paintCache();
    const p = PANELS[idx], zoom = reduce ? 1 : 1 + 0.035 * Math.min(1, e / (HOLD + full.length / TYPE_RATE));
    const fx = (ox + p.focus[0] * k) * dpr, fy = (oy + p.focus[1] * k) * dpr;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#10182f'; ctx.fillRect(0, 0, cv.width, cv.height);
    ctx.save();
    ctx.beginPath(); ctx.rect(scene.x * dpr, scene.y * dpr, scene.w * dpr, scene.h * dpr); ctx.clip();
    ctx.translate(fx, fy); ctx.scale(zoom, zoom); ctx.translate(-fx, -fy);
    ctx.drawImage(cache, 0, 0);
    ctx.save();
    ctx.transform(dpr * k, 0, 0, dpr * k, dpr * ox, dpr * oy);
    p.animate(ctx, storyPainters(ctx, () => 0.5), reduce ? 0 : e);
    ctx.restore();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    if (p.snow && !reduce) falling(ctx, W, H, e, dpr, idx === 2);
    ctx.restore();
    // the picture's edge melts into the navy page behind the caption
    const edge = 46 * dpr, g = side
      ? ctx.createLinearGradient((scene.x + scene.w) * dpr - edge, 0, (scene.x + scene.w) * dpr, 0)
      : ctx.createLinearGradient(0, (scene.y + scene.h) * dpr - edge, 0, (scene.y + scene.h) * dpr);
    g.addColorStop(0, 'rgba(16,24,47,0)'); g.addColorStop(1, 'rgba(16,24,47,1)');
    ctx.fillStyle = g;
    if (side) ctx.fillRect((scene.x + scene.w) * dpr - edge, 0, edge, cv.height); else ctx.fillRect(0, (scene.y + scene.h) * dpr - edge, cv.width, edge);
    const fade = Math.max(0, 1 - e / 0.6); // each panel fades in from the night
    if (fade > 0) { ctx.fillStyle = `rgba(16,24,47,${fade})`; ctx.fillRect(0, 0, cv.width, cv.height); }
    raf = requestAnimationFrame(frame);
  }

  root.classList.remove('hidden');
  root.onclick = (ev) => { if (!ev.target.closest('button')) advance(); };
  el('story-next').onclick = () => { audio.sfx.click(); advance(); };
  el('story-skip').onclick = () => { audio.sfx.click(); finish(); };
  window.addEventListener('resize', layout); window.addEventListener('keydown', onKey);
  layout();
  audio.resume(); audio.playMusic('story'); // Jingle Bells (Kevin MacLeod, CC BY) under the story
  showPanel(0);
  raf = requestAnimationFrame(frame);
  return { skip: finish };
}
