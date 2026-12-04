// Game logic only (no DOM, no drawing). Coordinates are logical px; tiles are T x T.
import {
  T, COLS, ROWS, MAX_MASS, MICE, TOWER, sizeOf, LEVELS,
  STOVE_RADIUS, STOVE_MELT, CRACK_RADIUS, CRACK_COOLDOWN,
} from './levels.js';

const NB = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const rnd = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export class Game {
  constructor() {
    this.emit = () => {};
    this.state = 'menu';       // menu | playing | ending | ended | paused
    this.levelIndex = 0;
    this.carry = 0;
    this.time = 0;
    this.nextId = 1;
    this.pointer = null;
    this.loadLevel(0, 0);
  }

  get score() { return this.carry + this.levelScore; }
  get level() { return LEVELS[this.levelIndex]; }

  // ------------------------------------------------------------ setup
  loadLevel(i, carry) {
    const L = LEVELS[i];
    this.levelIndex = i;
    this.carry = carry || 0;
    this.levelScore = 0;
    this.time = 0;
    this.grid = [];
    for (let r = 0; r < ROWS; r++) {
      const row = [];
      for (let c = 0; c < COLS; c++) row.push({ type: 'snow', depth: L.startSnow });
      this.grid.push(row);
    }
    // path
    const wp = L.path;
    const pts = [{ x: -T / 2, y: wp[0][1] * T + T / 2 }];
    for (const [c, r] of wp) pts.push({ x: c * T + T / 2, y: r * T + T / 2 });
    this.segs = [];
    let acc = 0;
    for (let k = 0; k < pts.length - 1; k++) {
      const a = pts[k], b = pts[k + 1];
      const len = Math.hypot(b.x - a.x, b.y - a.y);
      this.segs.push({ x0: a.x, y0: a.y, x1: b.x, y1: b.y, len, start: acc, ang: Math.atan2(b.y - a.y, b.x - a.x) });
      acc += len;
    }
    this.pathLen = acc;
    this.grid[wp[0][1]][wp[0][0]] = { type: 'path', depth: 0 };
    for (let k = 0; k < wp.length - 1; k++) {
      const [c0, r0] = wp[k], [c1, r1] = wp[k + 1];
      for (let c = Math.min(c0, c1); c <= Math.max(c0, c1); c++)
        for (let r = Math.min(r0, r1); r <= Math.max(r0, r1); r++) this.grid[r][c] = { type: 'path', depth: 0 };
    }
    this.goal = { c: wp[wp.length - 1][0], r: wp[wp.length - 1][1] };
    this.stoves = L.stoves.map(([c, r]) => {
      this.grid[r][c] = { type: 'stove', depth: 0 };
      return { c, r, x: c * T + T / 2, y: r * T + T / 2 };
    });
    const [nc, nr] = L.nutcracker;
    this.grid[nr][nc] = { type: 'nut', depth: 0 };
    this.nutPos = { c: nc, r: nr, x: nc * T + T / 2, y: nr * T + T / 2 };
    this.deco = L.deco.map((d) => { this.grid[d.r][d.c] = { type: 'block', depth: 0 }; return { ...d }; });

    this.towers = []; this.traps = []; this.mice = []; this.shots = [];
    this.parts = []; this.floats = []; this.rings = [];
    this.roll = null; this.press = null;
    this.lives = L.lives;
    this.waveIdx = 0;
    this.countdown = L.firstWaveDelay;
    this.countdownActive = !L.waitForFirstTower;
    this.spawnQ = [];
    this.snowTimer = 0;
    this.crackCd = 8;
    this.hint = null; this.hintsDone = new Set();
    this.banner = null;
    this.result = null; this.endTimer = 0;
    this.state = 'menu';
  }

  begin() { this.state = 'playing'; this.fire('start'); }

  fire(name, data) {
    this.emit(name, data);
    if (name === 'towerBuilt') this.countdownActive = true; // tutorial level waits for the first snowman
    if (this.hint && this.hint.until === name) this.hint = null;
    const key = data !== undefined ? name + ':' + data : name;
    for (const h of this.level.hints || []) {
      if ((h.on === name || h.on === key) && !this.hintsDone.has(h)) {
        this.hintsDone.add(h);
        this.hint = { key: h.key, until: h.until || null, timer: h.duration != null ? h.duration : null, arrow: h.arrow || null };
      }
    }
  }

  // ------------------------------------------------------------ helpers
  posAt(d) {
    d = clamp(d, 0, this.pathLen);
    for (const s of this.segs) {
      if (d <= s.start + s.len) {
        const k = (d - s.start) / s.len;
        return { x: s.x0 + (s.x1 - s.x0) * k, y: s.y0 + (s.y1 - s.y0) * k, ang: s.ang };
      }
    }
    const s = this.segs[this.segs.length - 1];
    return { x: s.x1, y: s.y1, ang: s.ang };
  }
  tileAt(x, y) {
    const c = Math.floor(x / T), r = Math.floor(y / T);
    return c >= 0 && c < COLS && r >= 0 && r < ROWS ? { c, r } : null;
  }
  towerAt(c, r) { return this.towers.find((w) => w.c === c && w.r === r) || null; }
  trapAt(c, r) { return this.traps.find((w) => w.c === c && w.r === r) || null; }
  canRoll(c, r) {
    const g = this.grid[r][c];
    return g.type === 'snow' && g.depth >= 1 && !this.towerAt(c, r);
  }
  addScore(n, x, y) {
    this.levelScore += n;
    if (x !== undefined) this.floats.push({ x, y, text: '+' + n, life: 0.9, max: 0.9, color: '#ffe08a' });
  }
  puff(x, y, n, color = '#ffffff', speed = 60, life = 0.5) {
    for (let i = 0; i < n; i++) {
      const a = rnd(0, Math.PI * 2), s = rnd(speed * 0.3, speed);
      this.parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 15, g: 90, life: rnd(life * 0.6, life), max: life, color, size: rnd(1.5, 3.5) });
    }
  }

  // ------------------------------------------------------------ input (logical coords)
  pointerDown(x, y) {
    this.pointer = { x, y };
    if (this.state !== 'playing') return;
    const t = this.tileAt(x, y);
    if (!t) return;
    const g = this.grid[t.r][t.c];
    if (g.type === 'nut') { if (!this.crack()) this.emit('deny'); return; }
    if (this.towerAt(t.c, t.r)) { this.press = { c: t.c, r: t.r }; return; }
    if (this.canRoll(t.c, t.r)) {
      g.depth--;
      this.roll = { tiles: [{ c: t.c, r: t.r }], mass: 1, hover: null, lastPt: { x, y } };
      this.fire('rollStart');
    } else if (g.type === 'snow') {
      this.emit('deny');
      this.floats.push({ x: t.c * T + T / 2, y: t.r * T + 10, text: '❄ 0', life: 0.8, max: 0.8, color: '#9fb4d6' });
    }
  }

  pointerMove(x, y) {
    this.pointer = { x, y };
    if (!this.roll || this.state !== 'playing') return;
    const prev = this.roll.lastPt;
    const dist = Math.hypot(x - prev.x, y - prev.y);
    const n = Math.max(1, Math.ceil(dist / (T / 4)));
    for (let i = 1; i <= n; i++) {
      const px = prev.x + ((x - prev.x) * i) / n, py = prev.y + ((y - prev.y) * i) / n;
      this.rollStep(this.tileAt(px, py));
      if (!this.roll) return;
    }
    this.roll.lastPt = { x, y };
  }

  rollStep(t) {
    const R = this.roll;
    if (!t) { R.hover = null; return; }
    const last = R.tiles[R.tiles.length - 1];
    if (t.c === last.c && t.r === last.r) { R.hover = null; return; }
    if (R.tiles.length >= 2) {
      const prev = R.tiles[R.tiles.length - 2];
      if (t.c === prev.c && t.r === prev.r) { // rolled back: give the snow back
        this.grid[last.r][last.c].depth++;
        R.tiles.pop(); R.mass--; R.hover = null;
        return;
      }
    }
    const adj = Math.abs(t.c - last.c) + Math.abs(t.r - last.r) === 1;
    if (!adj) { R.hover = null; return; }
    const g = this.grid[t.r][t.c];
    if (g.type === 'snow' && this.canRoll(t.c, t.r) && !R.tiles.some((q) => q.c === t.c && q.r === t.r)) {
      if (R.mass >= MAX_MASS) { R.hover = null; return; }
      g.depth--; R.tiles.push({ c: t.c, r: t.r }); R.mass++; R.hover = null;
      this.emit('rollStep', R.mass);
    } else if (g.type === 'path' && !this.trapAt(t.c, t.r)) {
      R.hover = { c: t.c, r: t.r };
    } else R.hover = null;
  }

  pointerUp(x, y) {
    this.pointer = { x, y };
    if (this.press) {
      const t = this.tileAt(x, y);
      if (t && t.c === this.press.c && t.r === this.press.r) this.repack(t.c, t.r);
      this.press = null;
      return;
    }
    const R = this.roll;
    if (!R) return;
    this.roll = null;
    if (this.state !== 'playing') { this.refund(R); return; }
    const last = R.tiles[R.tiles.length - 1];
    if (R.hover) this.placeTrap(R.hover.c, R.hover.r, R.mass);
    else this.placeTower(last.c, last.r, R.mass);
  }

  cancel() {
    if (this.roll) { this.refund(this.roll); this.roll = null; }
    this.press = null;
  }
  refund(R) { for (const q of R.tiles) this.grid[q.r][q.c].depth++; }

  placeTower(c, r, mass) {
    this.grid[r][c].depth = 0;
    const tw = { c, r, x: c * T + T / 2, y: r * T + T / 2, mass, cool: 0.4, recoil: 0, pop: 0.35, dripT: 0, melting: false, id: this.nextId++ };
    this.towers.push(tw);
    this.puff(tw.x, tw.y + 8, 10, '#ffffff', 70);
    this.fire('towerBuilt', mass);
  }

  placeTrap(c, r, mass) {
    const kind = mass >= 3 ? 'ice' : 'drift';
    const life = mass * 5 + 5;
    this.traps.push({ c, r, kind, mass, life, max: life, id: this.nextId++ });
    this.puff(c * T + T / 2, r * T + T / 2, 12, kind === 'ice' ? '#bfe9ff' : '#ffffff', 70);
    this.fire('trapBuilt', kind);
  }

  repack(c, r) {
    const tw = this.towerAt(c, r);
    if (!tw) return;
    if (tw.mass >= MAX_MASS) { this.floats.push({ x: tw.x, y: tw.y - 36, text: 'MAX', life: 0.8, max: 0.8, color: '#ffe08a' }); this.emit('deny'); return; }
    let best = null;
    for (const [dc, dr] of NB) {
      const cc = c + dc, rr = r + dr;
      if (cc < 0 || rr < 0 || cc >= COLS || rr >= ROWS) continue;
      if (this.canRoll(cc, rr) && (!best || this.grid[rr][cc].depth > this.grid[best.r][best.c].depth)) best = { c: cc, r: rr };
    }
    if (!best) { this.floats.push({ x: tw.x, y: tw.y - 36, text: '❄ 0', life: 0.8, max: 0.8, color: '#9fb4d6' }); this.emit('deny'); return; }
    this.grid[best.r][best.c].depth--;
    tw.mass = Math.min(MAX_MASS, tw.mass + 1);
    tw.pop = 0.3;
    this.puff(tw.x, tw.y, 8, '#ffffff', 50);
    this.fire('repack');
  }

  crack() {
    if (this.state !== 'playing' || this.crackCd > 0) return false;
    const n = this.nutPos;
    for (const m of this.mice) {
      if (m.alive && Math.hypot(m.x - n.x, m.y - n.y) <= CRACK_RADIUS * T) {
        this.damage(m, 6);
        m.stun = Math.max(m.stun, 1.5);
      }
    }
    this.rings.push({ x: n.x, y: n.y, r: 10, life: 0.55, max: 0.55 });
    this.puff(n.x, n.y, 18, '#ffd36b', 160, 0.6);
    this.crackCd = CRACK_COOLDOWN;
    this.fire('crack');
    return true;
  }

  sendWave() {
    if (this.state !== 'playing' || this.countdown === null) return false;
    this.addScore(Math.ceil(Math.max(0, this.countdown)) * 2);
    this.countdownActive = true;
    this.startWave();
    return true;
  }

  // ------------------------------------------------------------ waves
  startWave() {
    const L = this.level, spec = L.waves[this.waveIdx];
    let t0 = this.time + 0.3, boss = false;
    for (const [type, n, gap] of spec) {
      if (type === 'K') boss = true;
      for (let i = 0; i < n; i++) this.spawnQ.push({ t: t0 + i * gap, type });
      t0 += n * gap + 1.2;
    }
    this.spawnQ.sort((a, b) => a.t - b.t);
    this.waveIdx++;
    this.banner = { n: this.waveIdx, boss, timer: 2.4, max: 2.4 };
    this.countdown = this.waveIdx < L.waves.length ? L.waveGap : null;
    this.fire('wave', this.waveIdx);
    if (boss) this.emit('boss');
  }

  spawn(type, dist = 0) {
    const def = MICE[type];
    const p = this.posAt(dist);
    const m = {
      id: this.nextId++, type, def, hp: def.hp, maxHp: def.hp, dist, x: p.x, y: p.y, ang: p.ang,
      alive: true, stun: 0, slowed: false, slipped: new Set(), hit: 0, wob: Math.random() * 6.28,
      summonT: def.summon || 0,
    };
    this.mice.push(m);
    this.fire('spawn', type);
    return m;
  }

  damage(m, d) {
    if (!m.alive) return;
    m.hp -= m.stun > 0 ? d * 1.5 : d;
    m.hit = 0.12;
    if (m.hp <= 0) this.kill(m);
  }

  kill(m) {
    m.alive = false;
    this.addScore(m.def.score, m.x, m.y - 14);
    this.puff(m.x, m.y, m.type === 'K' ? 40 : 9, m.type === 'K' ? '#ffd36b' : '#c9ced9', m.type === 'K' ? 190 : 80, 0.6);
    this.emit('kill', m.type);
  }

  // ------------------------------------------------------------ update
  update(dt) {
    if (this.state !== 'playing' && this.state !== 'ending') return;
    const L = this.level;
    this.time += dt;
    if (this.hint && this.hint.timer !== null) { this.hint.timer -= dt; if (this.hint.timer <= 0) this.hint = null; }
    if (this.banner) { this.banner.timer -= dt; if (this.banner.timer <= 0) this.banner = null; }
    this.crackCd = Math.max(0, this.crackCd - dt);

    if (this.state === 'playing') {
      if (this.countdown !== null && this.countdownActive) {
        this.countdown -= dt;
        if (this.countdown <= 0) this.startWave();
      }
      while (this.spawnQ.length && this.spawnQ[0].t <= this.time) this.spawn(this.spawnQ.shift().type);
    }

    // snowfall
    this.snowTimer += dt;
    if (this.snowTimer >= L.snowInterval) {
      this.snowTimer = 0;
      const cand = [];
      for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++)
        if (this.grid[r][c].type === 'snow' && this.grid[r][c].depth < 3 && !this.towerAt(c, r)) cand.push([c, r]);
      if (cand.length) {
        const [c, r] = cand[Math.floor(Math.random() * cand.length)];
        this.grid[r][c].depth++;
        this.puff(c * T + T / 2, r * T + T / 2, 4, '#ffffff', 25, 0.5);
      }
    }

    this.updateMice(dt);
    this.updateTraps(dt);
    this.updateTowers(dt);
    this.updateShots(dt);
    this.updateFx(dt);

    this.mice = this.mice.filter((m) => m.alive);

    if (this.state === 'playing') {
      if (this.lives <= 0) this.finish(false);
      else if (this.waveIdx >= L.waves.length && !this.spawnQ.length && !this.mice.length) this.finish(true);
    } else if (this.state === 'ending') {
      this.endTimer -= dt;
      if (this.endTimer <= 0) { this.state = 'ended'; this.fire('ended', this.result); }
    }
  }

  finish(win) {
    this.state = 'ending';
    this.endTimer = win ? 1.4 : 1.2;
    let bonus = 0;
    if (win) { bonus = 200 + this.lives * 20; this.levelScore += bonus; }
    this.result = { win, bonus, levelScore: this.levelScore, total: this.score, lives: this.lives, last: this.levelIndex >= LEVELS.length - 1 };
    this.emit(win ? 'win' : 'lose');
  }

  updateMice(dt) {
    for (const m of this.mice) {
      if (!m.alive) continue;
      if (m.hit > 0) m.hit -= dt;
      let slow = 1;
      const tl = this.tileAt(m.x, m.y);
      const trap = tl ? this.trapAt(tl.c, tl.r) : null;
      if (trap) {
        if (trap.kind === 'drift') slow = 0.5;
        else if (!m.slipped.has(trap.id)) { m.slipped.add(trap.id); m.stun = Math.max(m.stun, 1.4); this.emit('slip'); this.puff(m.x, m.y, 6, '#bfe9ff', 60); }
      }
      m.slowed = slow < 1;
      if (m.stun > 0) m.stun -= dt;
      else m.dist += m.def.speed * T * slow * dt;
      const p = this.posAt(m.dist);
      m.x = p.x; m.y = p.y; m.ang = p.ang;
      if (m.def.summon) {
        m.summonT -= dt;
        if (m.summonT <= 0) { m.summonT = m.def.summon; this.spawn('m', Math.max(0, m.dist - 24)); this.spawn('m', Math.max(0, m.dist - 56)); }
      }
      if (m.dist >= this.pathLen - 1) {
        m.alive = false;
        this.lives = Math.max(0, this.lives - m.def.leak);
        this.emit('leak');
        this.floats.push({ x: this.nutPos.x - 20, y: this.nutPos.y - 30, text: '-' + Math.min(m.def.leak, 10), life: 1, max: 1, color: '#ff7a7a' });
        this.puff(m.x, m.y, 10, '#ff9a9a', 90);
      }
    }
  }

  updateTraps(dt) {
    for (const tr of this.traps) tr.life -= dt;
    const gone = this.traps.filter((tr) => tr.life <= 0);
    for (const tr of gone) this.puff(tr.c * T + T / 2, tr.r * T + T / 2, 6, '#9fc3ff', 40);
    if (gone.length) this.traps = this.traps.filter((tr) => tr.life > 0);
  }

  updateTowers(dt) {
    const L = this.level;
    for (const tw of this.towers) {
      if (tw.pop > 0) tw.pop -= dt;
      if (tw.recoil > 0) tw.recoil -= dt;
      // melting
      let melt = L.ambientMelt || 0;
      for (const s of this.stoves) if (Math.hypot(tw.x - s.x, tw.y - s.y) <= STOVE_RADIUS * T) melt += STOVE_MELT;
      for (const m of this.mice) {
        if (m.alive && m.def.aura && Math.hypot(tw.x - m.x, tw.y - m.y) <= m.def.aura * T) melt += m.def.melt;
      }
      tw.melting = melt > 0.05;
      if (melt > 0) {
        tw.mass -= melt * dt;
        tw.dripT -= dt;
        if (tw.dripT <= 0 && tw.melting) {
          tw.dripT = 0.22;
          this.parts.push({ x: tw.x + rnd(-10, 10), y: tw.y + rnd(0, 10), vx: 0, vy: 20, g: 120, life: 0.5, max: 0.5, color: '#8fc4ff', size: 2.2 });
        }
      }
      if (tw.mass <= 0) { tw.dead = true; this.puff(tw.x, tw.y + 6, 14, '#a8c8f5', 70, 0.7); this.emit('melt'); continue; }
      // shooting
      tw.cool -= dt;
      if (tw.cool <= 0) {
        const st = TOWER[sizeOf(tw.mass)];
        let best = null, bd = -1;
        for (const m of this.mice) {
          if (!m.alive) continue;
          // target the front-most mouse; the Mouse King is always the priority target
          const pr = m.dist + (m.type === 'K' ? 1e5 : 0);
          if (Math.hypot(m.x - tw.x, m.y - tw.y) <= st.range * T && pr > bd) { best = m; bd = pr; }
        }
        if (best) {
          tw.cool = st.cd; tw.recoil = 0.14;
          this.shots.push({ x: tw.x, y: tw.y - 14, target: best, tx: best.x, ty: best.y, dmg: st.dmg, splash: st.splash, size: sizeOf(tw.mass) });
          this.emit('throw');
        }
      }
    }
    if (this.towers.some((w) => w.dead)) this.towers = this.towers.filter((w) => !w.dead);
  }

  updateShots(dt) {
    const sp = 520 * dt;
    for (const s of this.shots) {
      if (s.target.alive) { s.tx = s.target.x; s.ty = s.target.y; }
      const dx = s.tx - s.x, dy = s.ty - s.y, d = Math.hypot(dx, dy);
      if (d <= sp + 6) {
        s.done = true;
        this.puff(s.tx, s.ty, 4 + s.size * 2, '#ffffff', 60, 0.35);
        if (s.target.alive) this.damage(s.target, s.dmg);
        if (s.splash) {
          for (const m of this.mice) {
            if (m.alive && m !== s.target && Math.hypot(m.x - s.tx, m.y - s.ty) <= s.splash * T) this.damage(m, s.dmg * 0.6);
          }
        }
        this.emit('hit');
      } else { s.x += (dx / d) * sp; s.y += (dy / d) * sp; }
    }
    if (this.shots.some((s) => s.done)) this.shots = this.shots.filter((s) => !s.done);
  }

  updateFx(dt) {
    for (const p of this.parts) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += p.g * dt; p.life -= dt; }
    if (this.parts.length) this.parts = this.parts.filter((p) => p.life > 0);
    for (const f of this.floats) { f.y -= 28 * dt; f.life -= dt; }
    if (this.floats.length) this.floats = this.floats.filter((f) => f.life > 0);
    for (const r of this.rings) { r.life -= dt; r.r += (CRACK_RADIUS * T - 10) * (dt / r.max); }
    if (this.rings.length) this.rings = this.rings.filter((r) => r.life > 0);
  }
}
