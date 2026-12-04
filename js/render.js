// Canvas renderer. Everything is a vector placeholder; if assets/manifest.json provides a sprite
// with the matching name (see assets/README.md), that image is drawn instead.
import { T, COLS, ROWS, W, H, TOWER, sizeOf, STOVE_RADIUS, CRACK_RADIUS } from './levels.js';
import { t } from './i18n.js';
import { sprites } from './sprites.js';

const TAU = Math.PI * 2;
const hash = (a, b, k) => { const s = Math.sin(a * 127.1 + b * 311.7 + k * 74.7) * 43758.5453; return s - Math.floor(s); };

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath(); ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
const circle = (ctx, x, y, r, fill) => { ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fillStyle = fill; ctx.fill(); };
const ell = (ctx, x, y, rx, ry, fill) => { ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, TAU); ctx.fillStyle = fill; ctx.fill(); };

function sprite(ctx, name, x, y, w, h) {
  const im = sprites.get(name);
  if (!im) return false;
  ctx.drawImage(im, x - w / 2, y - h / 2, w, h);
  return true;
}

// sky colours / accents per theme
const THEMES = {
  yard:   { sky0: '#0b1d3f', sky1: '#183a6b', ground: ['#44536f', '#4a5a77'], path: '#2e3048', pathIn: '#3c4062' },
  coal:   { sky0: '#1a1424', sky1: '#3a2a46', ground: ['#4a4a63', '#505069'], path: '#2a2630', pathIn: '#3a3340' },
  steppe: { sky0: '#10203a', sky1: '#2a3f66', ground: ['#4a5878', '#516080'], path: '#2d2d44', pathIn: '#3c3c5a' },
};

export function render(g, ctx, time) {
  const L = g.level, th = THEMES[L.theme] || THEMES.yard;
  ctx.clearRect(0, 0, W, H);
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, th.sky0); bg.addColorStop(1, th.sky1);
  ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);

  // tiles
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const cell = g.grid[r][c];
      if (cell.type === 'path') drawPathTile(ctx, c, r, th);
      else drawSnowTile(ctx, c, r, cell.type === 'snow' ? cell.depth : 0, th);
    }
  }
  // flowing chevrons along the mouse trail
  ctx.save();
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  const off = (time * 26) % 56;
  for (let d = off; d < g.pathLen - 10; d += 56) {
    const p = g.posAt(d);
    if (p.x < 4) continue;
    ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.ang);
    ctx.beginPath(); ctx.moveTo(5, 0); ctx.lineTo(-4, -5); ctx.lineTo(-4, 5); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  ctx.restore();

  drawMouseHole(ctx, g);
  for (const d of g.deco) drawDeco(ctx, d, time);
  for (const s of g.stoves) drawStove(ctx, s, time);
  drawTree(ctx, g.goal.c * T + T / 2, g.goal.r * T + T / 2, time, g.lives / L.lives);
  drawNutcracker(ctx, g, time);

  for (const tr of g.traps) drawTrap(ctx, tr, time);

  // roll tile highlight
  if (g.roll) {
    ctx.save();
    ctx.strokeStyle = 'rgba(130,200,255,0.9)'; ctx.lineWidth = 3;
    for (const q of g.roll.tiles) { rr(ctx, q.c * T + 4, q.r * T + 4, T - 8, T - 8, 10); ctx.stroke(); }
    if (g.roll.hover) {
      const h = g.roll.hover;
      ctx.setLineDash([6, 5]); ctx.strokeStyle = g.roll.mass >= 3 ? '#bfe9ff' : '#ffffff';
      rr(ctx, h.c * T + 4, h.r * T + 4, T - 8, T - 8, 10); ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = 'rgba(255,255,255,0.9)'; ctx.font = '700 13px system-ui, sans-serif'; ctx.textAlign = 'center';
      ctx.fillText(g.roll.mass >= 3 ? '❄ ICE' : '❄ DRIFT', h.c * T + T / 2, h.r * T + T / 2 + 5);
    }
    ctx.restore();
  }

  // stove heat rings (over towers is fine, drawn faint)
  // towers + mice sorted by y
  const items = [];
  for (const tw of g.towers) items.push({ y: tw.y, fn: () => drawTower(ctx, tw, time, g) });
  for (const m of g.mice) items.push({ y: m.y, fn: () => drawMouse(ctx, m, time) });
  items.sort((a, b) => a.y - b.y);
  for (const it of items) it.fn();

  for (const s of g.shots) {
    circle(ctx, s.x, s.y, 4 + s.size * 1.5, '#ffffff');
    circle(ctx, s.x - 1, s.y - 1, 2 + s.size, '#dfeaff');
  }

  // rolling ball follows the pointer inside the current tile
  if (g.roll && g.pointer) drawRollBall(ctx, g, time);

  // crack rings
  for (const r of g.rings) {
    ctx.save(); ctx.globalAlpha = Math.max(0, r.life / r.max); ctx.strokeStyle = '#ffd36b'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.arc(r.x, r.y, r.r, 0, TAU); ctx.stroke(); ctx.restore();
  }

  for (const p of g.parts) {
    ctx.globalAlpha = Math.max(0, p.life / p.max);
    circle(ctx, p.x, p.y, p.size, p.color);
  }
  ctx.globalAlpha = 1;

  drawHintArrow(ctx, g, time);

  ctx.textAlign = 'center';
  for (const f of g.floats) {
    ctx.globalAlpha = Math.min(1, f.life / (f.max * 0.5));
    ctx.font = '800 16px system-ui, sans-serif';
    ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0,0,0,0.55)'; ctx.strokeText(f.text, f.x, f.y);
    ctx.fillStyle = f.color; ctx.fillText(f.text, f.x, f.y);
  }
  ctx.globalAlpha = 1;

  drawFlakes(ctx, time);

  if (g.banner) drawBanner(ctx, g);

  // vignette
  const vg = ctx.createRadialGradient(W / 2, H / 2, H * 0.45, W / 2, H / 2, H * 0.95);
  vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,15,0.45)');
  ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
}

// ---------------------------------------------------------------- tiles
function drawSnowTile(ctx, c, r, depth, th) {
  const x = c * T, y = r * T;
  ctx.fillStyle = th.ground[(c + r) & 1]; ctx.fillRect(x, y, T, T);
  if (depth > 0) {
    ctx.fillStyle = ['', '#c9d8ee', '#e1ebf8', '#fbfdff'][depth];
    rr(ctx, x + 3, y + 3, T - 6, T - 6, 13 - depth * 2); ctx.fill();
    const n = depth * 2 + 1;
    for (let i = 0; i < n; i++) {
      const bx = x + 12 + hash(c, r, i) * (T - 24), by = y + 14 + hash(c, r, i + 9) * (T - 26);
      const br = 5 + hash(c, r, i + 3) * 4 + depth * 1.4;
      ell(ctx, bx, by + 2, br, br * 0.7, 'rgba(120,145,185,0.28)');
      ell(ctx, bx, by, br, br * 0.7, 'rgba(255,255,255,0.92)');
    }
  } else {
    for (let i = 0; i < 4; i++) circle(ctx, x + 8 + hash(c, r, i) * (T - 16), y + 8 + hash(c, r, i + 5) * (T - 16), 1.6, 'rgba(255,255,255,0.1)');
  }
  ctx.strokeStyle = 'rgba(0,0,0,0.10)'; ctx.lineWidth = 1; ctx.strokeRect(x + 0.5, y + 0.5, T - 1, T - 1);
}

function drawPathTile(ctx, c, r, th) {
  const x = c * T, y = r * T;
  ctx.fillStyle = th.path; ctx.fillRect(x, y, T, T);
  ctx.fillStyle = th.pathIn; rr(ctx, x + 4, y + 4, T - 8, T - 8, 10); ctx.fill();
  for (let i = 0; i < 3; i++) ell(ctx, x + 12 + hash(c, r, i) * (T - 24), y + 12 + hash(c, r, i + 4) * (T - 24), 2.6, 1.6, 'rgba(255,255,255,0.07)');
}

function drawMouseHole(ctx, g) {
  const y = g.segs[0].y0;
  const gr = ctx.createRadialGradient(0, y, 4, 0, y, 34);
  gr.addColorStop(0, '#000'); gr.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = gr; ctx.fillRect(0, y - 40, 50, 80);
  ctx.fillStyle = '#0a0a12'; ctx.beginPath(); ctx.ellipse(0, y, 14, 26, 0, -Math.PI / 2, Math.PI / 2); ctx.fill();
}

// ---------------------------------------------------------------- scenery
function drawTree(ctx, x, y, time, health) {
  if (sprite(ctx, 'tree', x, y - 6, T * 1.5, T * 1.7)) return;
  ctx.save(); ctx.translate(x, y + 18);
  ell(ctx, 0, 14, 22, 6, 'rgba(0,0,0,0.3)');
  ctx.fillStyle = '#6b4a2b'; ctx.fillRect(-4, 4, 8, 12);
  const cols = ['#1d6e3f', '#238449', '#2b9a54'];
  for (let i = 0; i < 3; i++) {
    const w = 26 - i * 6, top = -4 - i * 16;
    ctx.fillStyle = cols[i]; ctx.beginPath(); ctx.moveTo(0, top - 22); ctx.lineTo(w, top + 10); ctx.lineTo(-w, top + 10); ctx.closePath(); ctx.fill();
  }
  const lights = ['#ff5a5a', '#ffd36b', '#6bd5ff', '#ff9ae6'];
  for (let i = 0; i < 9; i++) {
    const a = i * 2.1, lx = Math.sin(a) * (4 + i * 2.2) * 0.9, ly = -48 + i * 7;
    ctx.globalAlpha = 0.5 + 0.5 * Math.sin(time * 4 + i * 1.7);
    circle(ctx, lx, ly, 2.6, lights[i % 4]);
  }
  ctx.globalAlpha = 1;
  // star
  ctx.fillStyle = '#ffd36b'; ctx.beginPath();
  for (let i = 0; i < 10; i++) { const rad = i % 2 ? 4 : 9; const a = -Math.PI / 2 + (i * Math.PI) / 5; ctx.lineTo(Math.cos(a) * rad, -64 + Math.sin(a) * rad); }
  ctx.closePath(); ctx.fill();
  if (health < 0.34) { ctx.fillStyle = 'rgba(255,60,60,0.25)'; ctx.fillRect(-30, -70, 60, 90); }
  ctx.restore();
}

function drawNutcracker(ctx, g, time) {
  const { x, y } = g.nutPos, ready = g.crackCd <= 0;
  if (ready) {
    ctx.save(); ctx.globalAlpha = 0.35 + 0.25 * Math.sin(time * 5);
    ctx.strokeStyle = '#ffd36b'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x, y, 30, 0, TAU); ctx.stroke(); ctx.restore();
  } else {
    ctx.save(); ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 3; ctx.beginPath();
    ctx.arc(x, y, 30, -Math.PI / 2, -Math.PI / 2 + TAU * (1 - g.crackCd / 22)); ctx.stroke(); ctx.restore();
  }
  if (sprite(ctx, 'nutcracker', x, y - 4, 44, 66)) return;
  ctx.save(); ctx.translate(x, y + 4);
  ell(ctx, 0, 24, 14, 4, 'rgba(0,0,0,0.3)');
  ctx.fillStyle = '#222'; ctx.fillRect(-9, 12, 7, 12); ctx.fillRect(2, 12, 7, 12);        // legs
  ctx.fillStyle = '#c91f37'; rr(ctx, -12, -12, 24, 28, 4); ctx.fill();                      // coat
  ctx.fillStyle = '#ffd36b'; for (let i = 0; i < 3; i++) circle(ctx, 0, -6 + i * 8, 1.8, '#ffd36b'); // buttons
  ctx.fillStyle = '#ffd36b'; ctx.fillRect(-12, 6, 24, 3);                                   // belt
  circle(ctx, 0, -20, 9, '#f2c9a0');                                                        // head
  ctx.fillStyle = '#fff'; ctx.fillRect(-7, -15, 14, 5);                                     // beard
  ctx.fillStyle = '#111'; ctx.fillRect(-8, -40, 16, 20);                                    // tall hat
  ctx.fillStyle = '#ffd36b'; ctx.fillRect(-8, -26, 16, 3);
  ctx.fillStyle = '#c91f37'; ctx.fillRect(-8, -40, 16, 3);
  circle(ctx, -3, -21, 1.3, '#111'); circle(ctx, 3, -21, 1.3, '#111');
  ctx.restore();
}

function drawStove(ctx, s, time) {
  const { x, y } = s;
  // heat radius
  ctx.save();
  const gr = ctx.createRadialGradient(x, y, 8, x, y, STOVE_RADIUS * T);
  gr.addColorStop(0, 'rgba(255,120,40,0.22)'); gr.addColorStop(1, 'rgba(255,120,40,0.03)');
  ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(x, y, STOVE_RADIUS * T, 0, TAU); ctx.fill();
  ctx.setLineDash([5, 6]); ctx.lineDashOffset = -time * 8; ctx.strokeStyle = 'rgba(255,150,70,0.45)'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.arc(x, y, STOVE_RADIUS * T, 0, TAU); ctx.stroke();
  ctx.restore();
  if (sprite(ctx, 'stove', x, y, T * 0.9, T * 0.9)) return;
  ctx.save(); ctx.translate(x, y);
  ell(ctx, 0, 24, 20, 5, 'rgba(0,0,0,0.35)');
  ctx.fillStyle = '#2c2c36'; rr(ctx, -20, -18, 40, 40, 6); ctx.fill();
  ctx.fillStyle = '#3a3a48'; ctx.fillRect(-20, -18, 40, 6);
  ctx.fillStyle = '#1c1c24'; ctx.fillRect(10, -34, 8, 18); // chimney
  const fl = 0.8 + 0.2 * Math.sin(time * 9 + x);
  ctx.fillStyle = '#ff6a2a'; rr(ctx, -12, -4, 24, 18, 4); ctx.fill();
  ctx.fillStyle = '#ffd36b'; ctx.beginPath(); ctx.ellipse(0, 8, 7 * fl, 8 * fl, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = '#1b1b1b'; circle(ctx, -6, 14, 2, '#111'); circle(ctx, 3, 15, 2, '#111'); // coal chunks
  ctx.restore();
}

function drawDeco(ctx, d, time) {
  const x = d.c * T + T / 2, y = d.r * T + T / 2;
  if (sprite(ctx, d.type, x, y, T, T)) return;
  ctx.save(); ctx.translate(x, y + 6);
  ell(ctx, 0, 22, 24, 5, 'rgba(0,0,0,0.3)');
  if (d.type === 'yurt') { // Kazakh yurt (kiiz üy)
    ctx.fillStyle = '#efe6d2'; rr(ctx, -22, -4, 44, 24, 4); ctx.fill();
    ctx.fillStyle = '#d4263f'; ctx.fillRect(-22, 4, 44, 5);
    ctx.fillStyle = '#ffd36b'; for (let i = 0; i < 6; i++) { ctx.beginPath(); ctx.moveTo(-20 + i * 7.5, 6.5); ctx.lineTo(-16.5 + i * 7.5, 4); ctx.lineTo(-13 + i * 7.5, 6.5); ctx.lineTo(-16.5 + i * 7.5, 9); ctx.fill(); }
    ctx.fillStyle = '#f7f1e3'; ctx.beginPath(); ctx.moveTo(-24, -4); ctx.quadraticCurveTo(0, -42, 24, -4); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#b9ab8c'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(0, -17, 5, 0, TAU); ctx.stroke(); // shanyrak
    ctx.fillStyle = '#5a3a22'; rr(ctx, -5, 8, 10, 12, 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.9)'; ell(ctx, 0, -20, 14, 4, 'rgba(255,255,255,0.9)'); // snow on top
  } else { // mine headframe (kopyor)
    ctx.strokeStyle = '#5b6070'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(-18, 20); ctx.lineTo(0, -28); ctx.lineTo(18, 20); ctx.stroke();
    ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-10, 4); ctx.lineTo(10, 4); ctx.moveTo(-5, -12); ctx.lineTo(5, -12); ctx.stroke();
    ctx.strokeStyle = '#8b91a5'; ctx.beginPath(); ctx.arc(0, -30, 8, 0, TAU); ctx.stroke();
    ctx.save(); ctx.translate(0, -30); ctx.rotate(time * 1.5); ctx.beginPath(); ctx.moveTo(-8, 0); ctx.lineTo(8, 0); ctx.moveTo(0, -8); ctx.lineTo(0, 8); ctx.stroke(); ctx.restore();
    ctx.fillStyle = '#3a3d4c'; ctx.fillRect(-20, 14, 40, 8);
  }
  ctx.restore();
}

function drawTrap(ctx, tr, time) {
  const x = tr.c * T + T / 2, y = tr.r * T + T / 2;
  const a = Math.min(1, tr.life / 2.5);
  ctx.save(); ctx.globalAlpha = a;
  if (tr.kind === 'ice') {
    ctx.fillStyle = 'rgba(170,225,255,0.85)'; rr(ctx, tr.c * T + 5, tr.r * T + 5, T - 10, T - 10, 12); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(x - 16, y - 8); ctx.lineTo(x - 2, y + 2); ctx.lineTo(x + 14, y - 10); ctx.moveTo(x - 6, y + 14); ctx.lineTo(x + 6, y + 4); ctx.stroke();
    ctx.globalAlpha = a * (0.4 + 0.3 * Math.sin(time * 6)); circle(ctx, x + 10, y - 14, 3, '#fff');
  } else {
    for (let i = 0; i < 4; i++) {
      const bx = x - 16 + hash(tr.c, tr.r, i) * 32, by = y - 6 + hash(tr.c, tr.r, i + 7) * 18;
      ell(ctx, bx, by, 10, 7, '#f4f8ff'); ell(ctx, bx, by + 3, 10, 3, 'rgba(120,145,185,0.4)');
    }
  }
  ctx.restore();
}

// ---------------------------------------------------------------- units
function drawTower(ctx, tw, time, g) {
  const size = sizeOf(tw.mass);
  const bandMin = [0, 0, 3, 5][size], bandLen = [0, 3, 2, 2.5][size];
  const frac = Math.max(0, Math.min(1, (tw.mass - bandMin) / bandLen));
  const sc = 0.86 + 0.14 * frac;
  const pop = tw.pop > 0 ? 1 + Math.sin((tw.pop / 0.35) * Math.PI) * 0.18 : 1;
  const recoil = tw.recoil > 0 ? 1 - Math.sin((tw.recoil / 0.14) * Math.PI) * 0.06 : 1;
  const hover = g.pointer && g.tileAt(g.pointer.x, g.pointer.y);
  if (hover && hover.c === tw.c && hover.r === tw.r && !g.roll) {
    ctx.save(); ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.setLineDash([5, 5]); ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(tw.x, tw.y, TOWER[size].range * T, 0, TAU); ctx.stroke(); ctx.restore();
  }
  if (sprite(ctx, 'snowman' + size, tw.x, tw.y - 4, T * (0.7 + size * 0.12) * sc, T * (0.9 + size * 0.2) * sc)) return;
  ctx.save();
  ctx.translate(tw.x, tw.y + 22);
  ctx.scale(sc * pop, sc * pop * recoil);
  ell(ctx, 0, 2, 20 + size * 2, 6, 'rgba(0,0,0,0.3)');
  const radii = size === 1 ? [15, 10] : size === 2 ? [19, 14, 10] : [22, 16, 11];
  let y = 0;
  const hl = tw.melting ? '#e3efff' : '#ffffff';
  for (let i = 0; i < radii.length; i++) {
    const rad = radii[i]; y -= rad * (i ? 1.45 : 1);
    const gr = ctx.createRadialGradient(-rad * 0.3, y - rad * 0.3, rad * 0.2, 0, y, rad);
    gr.addColorStop(0, hl); gr.addColorStop(1, '#bcd0ec');
    circle(ctx, 0, y, rad, gr);
  }
  const hr = radii[radii.length - 1], hy = y;
  // scarf
  ctx.fillStyle = '#d4263f'; rr(ctx, -hr * 0.9, hy + hr * 0.7, hr * 1.8, 4, 2); ctx.fill();
  // arms
  ctx.strokeStyle = '#6b4a2b'; ctx.lineWidth = 2.2; const my = hy + hr * 2.2;
  ctx.beginPath(); ctx.moveTo(-radii[Math.min(1, radii.length - 1)] * 0.9, my); ctx.lineTo(-radii[0] * 1.3, my - 8); ctx.moveTo(radii[Math.min(1, radii.length - 1)] * 0.9, my); ctx.lineTo(radii[0] * 1.3, my - 8); ctx.stroke();
  // face
  circle(ctx, -hr * 0.35, hy - 1, 1.5, '#222'); circle(ctx, hr * 0.35, hy - 1, 1.5, '#222');
  ctx.fillStyle = '#ff8a2a'; ctx.beginPath(); ctx.moveTo(0, hy + 1); ctx.lineTo(hr * 0.95, hy + 3); ctx.lineTo(0, hy + 4.5); ctx.closePath(); ctx.fill();
  // little nutcracker-style hat
  ctx.fillStyle = '#16161c'; ctx.fillRect(-hr * 0.65, hy - hr - 11, hr * 1.3, 11);
  ctx.fillStyle = '#d4263f'; ctx.fillRect(-hr * 0.65, hy - hr - 4, hr * 1.3, 3);
  ctx.fillRect(-hr * 0.9, hy - hr, hr * 1.8, 2.5);
  ctx.restore();
  // mass pips
  const n = Math.ceil(tw.mass);
  for (let i = 0; i < n; i++) circle(ctx, tw.x - (n - 1) * 3.5 + i * 7, tw.y + 29, 2.4, tw.melting ? '#8fc4ff' : '#e7f0ff');
}

function drawMouse(ctx, m, time) {
  const type = m.type;
  const s = type === 'K' ? 1.9 : type === 'x' ? 1.15 : type === 'f' ? 0.85 : 1;
  const img = sprites.get('mouse_' + type);
  if (img) { // designer sprite: drawn facing right, mirrored when walking left
    ctx.save(); ctx.translate(m.x, m.y - 6 + (m.stun > 0 ? 0 : Math.sin(time * 14 + m.wob) * 1.3));
    ctx.scale(Math.cos(m.ang) < -0.2 ? -1 : 1, 1);
    ctx.drawImage(img, -20 * s, -16 * s, 40 * s, 32 * s);
    ctx.restore();
    if (m.hp < m.maxHp) hpBar(ctx, m, s);
    return;
  }
  ctx.save();
  ctx.translate(m.x, m.y);
  const flip = Math.cos(m.ang) < -0.2 ? -1 : 1;
  const bob = m.stun > 0 ? 0 : Math.sin(time * 14 + m.wob) * 1.3;
  // aura
  if (m.def.aura) {
    ctx.save(); ctx.globalAlpha = 0.18 + 0.06 * Math.sin(time * 6);
    const gr = ctx.createRadialGradient(0, 0, 4, 0, 0, m.def.aura * T);
    gr.addColorStop(0, 'rgba(255,110,40,0.6)'); gr.addColorStop(1, 'rgba(255,110,40,0)');
    ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(0, 0, m.def.aura * T, 0, TAU); ctx.fill(); ctx.restore();
  }
  ctx.scale(flip * s, s);
  ell(ctx, 0, 11, 14, 4, 'rgba(0,0,0,0.28)');
  ctx.translate(0, bob);
  const body = { m: '#a3a9b8', f: '#c9a37a', x: '#848b9c', K: '#7a6488' }[type];
  // tail
  ctx.strokeStyle = '#e6a5a5'; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.moveTo(-12, 2); ctx.quadraticCurveTo(-22, -6 + Math.sin(time * 9 + m.wob) * 3, -26, 4); ctx.stroke();
  if (type === 'K') { ctx.fillStyle = '#b01c34'; ctx.beginPath(); ctx.moveTo(-8, -8); ctx.lineTo(-18, 12); ctx.lineTo(4, 10); ctx.closePath(); ctx.fill(); }
  // legs
  const lg = Math.sin(time * 14 + m.wob) * 3 * (m.stun > 0 ? 0 : 1);
  ell(ctx, -6 + lg, 9, 3.5, 2.5, '#d29a9a'); ell(ctx, 6 - lg, 9, 3.5, 2.5, '#d29a9a');
  ell(ctx, 0, 0, 14, 9.5, body);
  ell(ctx, 1, 3, 9, 5, 'rgba(255,255,255,0.18)');
  // head
  circle(ctx, 11, -2, 7.5, body); ell(ctx, 17.5, -0.5, 5, 3.6, body); circle(ctx, 21.5, -0.8, 1.8, '#e07a8a');
  circle(ctx, 7.5, -9, 5, body); circle(ctx, 7.5, -9, 3, '#e8a5b0');
  circle(ctx, 13.5, -4.5, 1.5, '#15151c');
  if (type === 'x') { // miner helmet + lamp
    ctx.fillStyle = '#f5c518'; ctx.beginPath(); ctx.arc(11, -6, 8, Math.PI, TAU); ctx.fill(); ctx.fillRect(2.5, -6.5, 17, 2.5);
    circle(ctx, 18, -9, 3, '#fffbe0');
    ctx.save(); ctx.globalAlpha = 0.25; circle(ctx, 18, -9, 10, '#fff2a0'); ctx.restore();
  }
  if (type === 'K') { // crown
    ctx.fillStyle = '#ffd36b'; ctx.beginPath(); ctx.moveTo(4, -9); ctx.lineTo(5, -17); ctx.lineTo(9, -12); ctx.lineTo(12, -18); ctx.lineTo(15, -12); ctx.lineTo(19, -16); ctx.lineTo(18, -8); ctx.closePath(); ctx.fill();
    circle(ctx, 12, -11, 1.5, '#d4263f');
  }
  if (type === 'f') { ctx.fillStyle = '#ff8a2a'; ctx.fillRect(4, 1, 10, 2.5); }
  if (m.hit > 0) { ctx.globalAlpha = 0.6; ell(ctx, 0, 0, 14, 9.5, '#fff'); circle(ctx, 11, -2, 7.5, '#fff'); ctx.globalAlpha = 1; }
  ctx.restore();
  if (m.slowed) { ctx.save(); ctx.globalAlpha = 0.5; ell(ctx, m.x, m.y + 11 * s, 14 * s, 4 * s, '#bfe9ff'); ctx.restore(); }
  if (m.stun > 0) {
    ctx.save(); ctx.translate(m.x, m.y - 20 * s);
    for (let i = 0; i < 3; i++) { const a = time * 5 + i * 2.1; circle(ctx, Math.cos(a) * 10, Math.sin(a) * 3, 2.4, '#ffe08a'); }
    ctx.restore();
  }
  if (m.hp < m.maxHp) hpBar(ctx, m, s);
}
function hpBar(ctx, m, s) {
  const w = 24 * Math.max(1, s * 0.9), x = m.x - w / 2, y = m.y - 22 * s;
  ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.fillRect(x - 1, y - 1, w + 2, 5);
  ctx.fillStyle = m.hp / m.maxHp > 0.5 ? '#6fe08a' : m.hp / m.maxHp > 0.25 ? '#ffd36b' : '#ff6a6a';
  ctx.fillRect(x, y, w * Math.max(0, m.hp / m.maxHp), 3);
}

function drawRollBall(ctx, g, time) {
  const R = g.roll, last = R.tiles[R.tiles.length - 1];
  const cx = last.c * T + T / 2, cy = last.r * T + T / 2;
  // ball trails the pointer but is held within one tile of the last rolled tile
  const px = Math.max(cx - T * 0.6, Math.min(cx + T * 0.6, g.pointer.x));
  const py = Math.max(cy - T * 0.6, Math.min(cy + T * 0.6, g.pointer.y));
  const rad = 9 + R.mass * 2.6;
  ell(ctx, px, py + rad * 0.85, rad, rad * 0.32, 'rgba(0,0,0,0.3)');
  const gr = ctx.createRadialGradient(px - rad * 0.3, py - rad * 0.3, rad * 0.15, px, py, rad);
  gr.addColorStop(0, '#ffffff'); gr.addColorStop(1, '#b5c9e8');
  circle(ctx, px, py, rad, gr);
  ctx.save(); ctx.beginPath(); ctx.arc(px, py, rad, 0, TAU); ctx.clip();
  ctx.strokeStyle = 'rgba(120,150,200,0.35)'; ctx.lineWidth = 1.5;
  const a = (px + py) * 0.05;
  ctx.beginPath(); ctx.arc(px, py, rad * 0.6, a, a + 2); ctx.stroke(); ctx.beginPath(); ctx.arc(px, py, rad * 0.3, a + 3, a + 5.2); ctx.stroke();
  ctx.restore();
  ctx.fillStyle = '#fff'; ctx.font = '800 13px system-ui, sans-serif'; ctx.textAlign = 'center';
  ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0,30,70,0.7)'; ctx.strokeText('×' + R.mass, px, py - rad - 6); ctx.fillText('×' + R.mass, px, py - rad - 6);
}

function drawHintArrow(ctx, g, time) {
  const h = g.hint;
  if (!h || !h.arrow || g.roll) return;
  const pts = h.arrow.map(([c, r]) => ({ x: c * T + T / 2, y: r * T + T / 2 }));
  ctx.save();
  ctx.strokeStyle = 'rgba(255,224,138,0.8)'; ctx.lineWidth = 4; ctx.setLineDash([2, 10]); ctx.lineCap = 'round';
  ctx.beginPath(); pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y))); ctx.stroke(); ctx.setLineDash([]);
  // moving finger
  const cyc = (time % 2) / 2;
  const total = pts.slice(1).reduce((a, p, i) => a + Math.hypot(p.x - pts[i].x, p.y - pts[i].y), 0);
  let d = Math.min(1, cyc * 1.3) * total, fx = pts[0].x, fy = pts[0].y;
  for (let i = 1; i < pts.length; i++) {
    const seg = Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
    if (d <= seg) { fx = pts[i - 1].x + ((pts[i].x - pts[i - 1].x) * d) / seg; fy = pts[i - 1].y + ((pts[i].y - pts[i - 1].y) * d) / seg; break; }
    d -= seg; fx = pts[i].x; fy = pts[i].y;
  }
  ctx.fillStyle = 'rgba(255,255,255,0.9)'; ctx.beginPath(); ctx.arc(fx, fy, 11, 0, TAU); ctx.fill();
  ctx.strokeStyle = '#ffd36b'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(fx, fy, 15 + Math.sin(time * 6) * 2, 0, TAU); ctx.stroke();
  ctx.restore();
}

const FLAKES = Array.from({ length: 70 }, (_, i) => ({ x: hash(i, 1, 1) * W, y: hash(i, 2, 2) * H, s: 0.6 + hash(i, 3, 3) * 1.8, v: 12 + hash(i, 4, 4) * 28, w: hash(i, 5, 5) * 6 }));
function drawFlakes(ctx, time) {
  ctx.save(); ctx.fillStyle = 'rgba(255,255,255,0.7)';
  for (const f of FLAKES) {
    const y = (f.y + time * f.v) % (H + 10), x = (f.x + Math.sin(time * 0.8 + f.w) * 14 + W) % W;
    ctx.globalAlpha = 0.25 + f.s * 0.2; ctx.beginPath(); ctx.arc(x, y, f.s, 0, TAU); ctx.fill();
  }
  ctx.restore();
}

function drawBanner(ctx, g) {
  const b = g.banner, a = Math.min(1, b.timer / 0.6, (b.max - b.timer) / 0.25 + 0.01);
  const text = b.boss ? t('boss_banner') : t('wave_banner', { n: b.n, N: g.level.waves.length });
  ctx.save(); ctx.globalAlpha = Math.max(0, Math.min(1, a));
  ctx.textAlign = 'center'; ctx.font = '900 44px "Trebuchet MS", system-ui, sans-serif';
  ctx.lineWidth = 8; ctx.strokeStyle = 'rgba(20,8,30,0.8)'; ctx.strokeText(text, W / 2, H / 2 - 120);
  ctx.fillStyle = b.boss ? '#ff6a6a' : '#ffd36b'; ctx.fillText(text, W / 2, H / 2 - 120);
  ctx.restore();
}
