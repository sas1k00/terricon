// Headless simulation: validates level data and plays every level with bots of different skill
// to check the game is winnable but not trivial.
//   node tests/sim.mjs --check            quick sanity run (used by `npm test`)
//   node tests/sim.mjs 3 20 smart         level 3, 20 runs, "smart" bot
import { Game } from '../js/game.js';
import { LEVELS, T, COLS, ROWS, TOWER, sizeOf, STOVE_RADIUS, MAX_MASS } from '../js/levels.js';

const NB = [[1, 0], [-1, 0], [0, 1], [0, -1]];

function validate() {
  const errs = [];
  LEVELS.forEach((L, i) => {
    const g = new Game(); g.loadLevel(i, 0);
    const at = (c, r) => g.grid[r][c].type;
    for (const [c, r] of L.path) if (c < 0 || r < 0 || c >= COLS || r >= ROWS) errs.push(`L${i + 1}: waypoint out of bounds ${c},${r}`);
    for (const [c, r] of L.stoves) if (at(c, r) !== 'stove') errs.push(`L${i + 1}: stove on non-free tile ${c},${r}`);
    const [nc, nr] = L.nutcracker;
    if (at(nc, nr) !== 'nut') errs.push(`L${i + 1}: nutcracker tile overwritten`);
    for (const d of L.deco) if (at(d.c, d.r) !== 'block') errs.push(`L${i + 1}: deco on non-free tile ${d.c},${d.r}`);
    // every stove/deco/nutcracker must not sit on the path: count tiles
    let snow = 0; g.grid.forEach((row) => row.forEach((x) => { if (x.type === 'snow') snow++; }));
    if (snow < 30) errs.push(`L${i + 1}: only ${snow} buildable tiles`);
    if (!(g.pathLen > 0)) errs.push(`L${i + 1}: empty path`);
  });
  return errs;
}

function coverage(g, c, r, size) {
  const x = c * T + T / 2, y = r * T + T / 2, range = TOWER[size].range * T;
  let n = 0;
  for (let d = 0; d < g.pathLen; d += 8) { const p = g.posAt(d); if (p.x > 0 && Math.hypot(p.x - x, p.y - y) <= range) n++; }
  return n;
}

function findRoute(g, end, len) {
  // simple path of `len` rollable tiles ending at `end` (returned start -> end)
  const ok = (c, r) => c >= 0 && r >= 0 && c < COLS && r < ROWS && g.canRoll(c, r);
  if (!ok(end.c, end.r)) return null;
  const used = new Set([end.c + ',' + end.r]);
  const chain = [end];
  function dfs() {
    if (chain.length === len) return true;
    const last = chain[chain.length - 1];
    const opts = NB.map(([dc, dr]) => ({ c: last.c + dc, r: last.r + dr })).filter((p) => ok(p.c, p.r) && !used.has(p.c + ',' + p.r));
    opts.sort(() => Math.random() - 0.5);
    for (const p of opts) { used.add(p.c + ',' + p.r); chain.push(p); if (dfs()) return true; chain.pop(); used.delete(p.c + ',' + p.r); }
    return false;
  }
  return dfs() ? chain.slice().reverse() : null;
}

function doRoll(g, route) {
  const px = (q) => [q.c * T + T / 2, q.r * T + T / 2];
  g.pointerDown(...px(route[0]));
  for (let i = 1; i < route.length; i++) g.pointerMove(...px(route[i]));
  g.pointerUp(...px(route[route.length - 1]));
}

const SKILLS = {
  // places 3-5 mass snowmen on good spots, avoids stoves, repacks, uses crack
  smart:  { mass: 4, avoidStoves: true,  repack: true,  crack: true,  every: 2.6 },
  // average player: smaller balls, doesn't think about stoves, no repack
  casual: { mass: 3, avoidStoves: true,  repack: false, crack: true,  every: 4.0 },
  // an attentive but unhurried person: reads the intro, builds a snowman every ~5 s
  human:  { mass: 3, avoidStoves: true,  repack: false, crack: true,  every: 5.0, start: 8, sloppy: 16 },
  // ignores the heat rings entirely
  naive:  { mass: 2, avoidStoves: false, repack: false, crack: true,  every: 4.0 },
  // button masher: single-snow snowmen at random spots
  bad:    { mass: 1, avoidStoves: false, repack: false, crack: false, every: 6.0, random: true },
};

export function playLevel(idx, skillName, trace) {
  const sk = SKILLS[skillName];
  const g = new Game(); g.loadLevel(idx, 0); g.begin();
  const dt = 0.05;
  let nextAct = sk.start || 1, nextRepack = 5, steps = 0;
  while (g.state !== 'ended' && g.time < 700 && steps++ < 20000) {
    g.update(dt);
    if (trace) trace(g);
    if (g.state !== 'playing') continue;
    if (g.time >= nextAct) {
      nextAct = g.time + sk.every;
      const cands = [];
      for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
        if (!g.canRoll(c, r)) continue;
        if (sk.avoidStoves && g.stoves.some((s) => Math.hypot(s.x - (c * T + T / 2), s.y - (r * T + T / 2)) <= (STOVE_RADIUS + 0.2) * T)) continue;
        cands.push({ c, r, score: sk.random ? Math.random() : coverage(g, c, r, sizeOf(sk.mass)) + Math.random() * 3 });
      }
      cands.sort((a, b) => b.score - a.score);
      const pool = cands.slice(0, sk.sloppy || 6).sort(() => Math.random() - 0.5);
      for (const cand of pool) {
        let route = null;
        for (let m = sk.mass; m >= 1 && !route; m--) route = findRoute(g, cand, m);
        if (route) { doRoll(g, route); break; }
      }
    }
    if (sk.repack && g.time >= nextRepack) {
      nextRepack = g.time + 3;
      const w = g.towers.filter((t) => t.mass < MAX_MASS).sort((a, b) => a.mass - b.mass)[0];
      if (w) { g.pointerDown(w.x, w.y); g.pointerUp(w.x, w.y); }
    }
    if (sk.crack && g.crackCd <= 0 && g.mice.some((m) => Math.hypot(m.x - g.nutPos.x, m.y - g.nutPos.y) < 3 * T)) g.crack();
  }
  return { win: !!(g.result && g.result.win), wave: g.waveIdx, lives: g.lives, towers: g.towers.length, score: g.levelScore, time: Math.round(g.time) };
}

import { pathToFileURL } from 'node:url';
const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
const args = isMain ? process.argv.slice(2) : [];
if (!isMain) { /* imported as a module */ } else if (args.includes('--check')) {
  const errs = validate();
  if (errs.length) { console.error('LEVEL DATA ERRORS:\n' + errs.join('\n')); process.exit(1); }
  console.log('level data OK');
  let bad = 0;
  for (let i = 0; i < LEVELS.length; i++) {
    const runs = [0, 1, 2].map(() => playLevel(i, 'smart'));
    const wins = runs.filter((r) => r.win).length;
    console.log(`L${i + 1} smart bot: ${wins}/3 wins`, JSON.stringify(runs[0]));
    if (wins < 2) bad++; // the game must be beatable
  }
  // regression: roll/undo/refund keeps the snow count consistent
  const g = new Game(); g.loadLevel(0, 0); g.begin();
  const total = () => g.grid.flat().reduce((a, x) => a + x.depth, 0);
  const before = total();
  g.pointerDown(4.5 * T, 2.5 * T); g.pointerMove(5.5 * T, 2.5 * T); g.pointerMove(6.5 * T, 2.5 * T); g.pointerMove(5.5 * T, 2.5 * T);
  if (g.roll.mass !== 2) { console.error('undo-roll broken', g.roll.mass); process.exit(1); }
  g.cancel();
  if (total() !== before) { console.error('cancel did not refund snow', before, total()); process.exit(1); }
  console.log('roll/undo/cancel OK');
  process.exit(bad ? 1 : 0);
} else {
  const idx = parseInt(args[0] || '1', 10) - 1, runs = parseInt(args[1] || '10', 10), skill = args[2] || 'smart';
  const res = [];
  for (let i = 0; i < runs; i++) res.push(playLevel(idx, skill));
  const wins = res.filter((r) => r.win).length;
  const avg = (k) => (res.reduce((a, r) => a + r[k], 0) / runs).toFixed(1);
  console.log(`L${idx + 1} ${skill}: ${wins}/${runs} wins, avg lives ${avg('lives')}, avg towers ${avg('towers')}, avg score ${avg('score')}, avg time ${avg('time')}s | died on wave: ${res.filter((r) => !r.win).map((r) => r.wave).join(',') || '-'}`);
}
