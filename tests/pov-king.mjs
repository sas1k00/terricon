// Run with node --test tests/pov-king.mjs. Import the real POV module with
// no-op browser surfaces and drive its existing debug API and update loop.
import assert from 'node:assert/strict';
import test from 'node:test';

const noop = () => {};
const gradient = { addColorStop: noop };
const ctx = new Proxy({}, { get: (_, key) => key.startsWith('create') ? () => gradient : noop });
const element = () => ({
  style: {}, classList: { add: noop, remove: noop, toggle: noop },
  addEventListener: noop, setAttribute: noop, getContext: () => ctx, append: noop, appendChild: noop,
});
globalThis.window = { innerWidth: 0, innerHeight: 0, location: { search: '' }, addEventListener: noop };
globalThis.document = {
  getElementById: element, createElement: element, querySelectorAll: () => [], addEventListener: noop,
};
globalThis.requestAnimationFrame = noop;
globalThis.Path2D = class {};
await import('../pov/pov.js');
const pov = window.__pov;

// Keep the sampled plans and shot trajectories reproducible.
const random = Math.random;
test.beforeEach(() => {
  let seed = 0x8b27;
  Math.random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 0x100000000;
  };
});
test.afterEach(() => { Math.random = random; });


function setup(diff = 'normal') {
  pov.setDiff(diff);
  pov.startKingTest();
  const state = pov.S;
  return { state, king: state.mice[0] };
}
function strike(state, king, { ball = {}, radius = 1.3, avalanche = false } = {}) {
  Object.assign(ball, {
    x: king.x, z: king.z - 0.2, vx: 0, vz: 6.5, r: radius, rot: 0,
    hits: 0, age: 0, dead: false, air: avalanche, h: avalanche ? 0.005 : 0, vh: -1, used: new Set(),
  });
  state.balls = [ball];
  pov.update(0.01);
  state.balls = [];
  return ball;
}
function advance(steps) {
  for (let i = 0; i < steps; i++) pov.update(0.05);
}

for (const [diff, hp, commandHP, rageHP] of [['easy', 3, 2, 1], ['normal', 5, 3, 1], ['hard', 7, 4, 2]]) {
  test(`${diff}: durability and one-shot phases`, () => {
    const { state, king } = setup(diff);
    assert.equal(king.hp, hp);
    while (king.hp > commandHP + 1) strike(state, king);
    assert.equal(king.commandLeft, undefined);
    strike(state, king);
    assert.ok(king.commandLeft > 0);
    assert.equal(state.mice.length, 1);
    advance(20);
    const summoned = state.mice.filter(m => m.type === 'i');
    assert.equal(summoned.length, 3);
    assert.ok(summoned.every(m => m.hp === 1 && m.imm === 0));
    state.mice = [king]; // Clear the first group so any repeat summon is detectable.
    while (king.hp > rageHP + 1) strike(state, king);
    assert.equal(king.enraged, undefined);
    strike(state, king);
    assert.equal(king.enraged, true);
    assert.ok(king.rageNotice > 0);
    king.push = 0;
    const z = king.z;
    pov.update(0.05);
    const baseSpeed = { easy: 0.85, normal: 1, hard: 1.12 }[diff] * 0.55;
    assert.ok(Math.abs(z - king.z - baseSpeed * 1.4 * 0.05) < 1e-9);
    advance(40);
    assert.equal(king.rageNotice, 0);
    assert.equal(king.commandLeft, 0);
    assert.equal(state.mice.filter(m => m.type === 'i').length, 0);
  });
}

test('direct hits and ramp landings share ball identity and preserve knockback', () => {
  const { state, king } = setup('hard');
  assert.equal(strike(state, king, { radius: 0.5 }).dead, true);
  assert.equal(king.hp, 7);
  const z = king.z;
  const ball = strike(state, king);
  assert.equal(king.hp, 6);
  assert.ok(king.z > z && Math.abs(king.push - 1.36) < 1e-9);
  strike(state, king, { avalanche: true });
  assert.equal(king.hp, 5);
  assert.ok(Math.abs(king.push - 0.96) < 1e-9);
  strike(state, king, { ball, avalanche: true });
  assert.equal(king.hp, 5);
  strike(state, king, { ball });
  assert.equal(king.hp, 5);
});

test('the King destroys walls and pays the original three-life penalty on a leak', () => {
  const { state, king } = setup();
  assert.ok(pov.placePiece('wall', 0, 20));
  king.z = 21.11;
  advance(2);
  assert.equal(state.pieces.length, 0);
  king.z = 0.51;
  advance(1);
  assert.equal(state.lives, 2); // normal: 5 lives - 3 for the King
  assert.ok(!state.mice.includes(king));
});

test('defeating the King awards the kill and cancels a pending summon', () => {
  const { state, king } = setup('easy');
  for (let i = 0; i < 3; i++) strike(state, king);
  assert.equal(king.hp, 0);
  assert.ok(!state.mice.includes(king));
  assert.equal(state.score, 300);
  assert.equal(state.kills, 1);
  assert.equal(state.lives, 7); // easy: all 7 lives intact
  assert.equal(state.mode, 'play');
  advance(40);
  assert.equal(state.mice.length, 0);
});

test('randomized plans cover every act and the four mixed formations', () => {
  const combinations = ['st', 'bzz', 'ghh', 'dj'].sort();
  const orders = new Set();
  for (let i = 0; i < 60; i++) {
    const plan = pov.makePlan();
    const unlock = new Map(plan.unlock.map(([type, at]) => [type, at]));
    assert.deepEqual([...unlock.keys()].sort(), [...'mthzsgjdb'].sort());
    assert.equal(unlock.get('m'), 0);
    for (const type of 'thz') assert.ok(unlock.get(type) >= 17 && unlock.get(type) < 49);
    for (const type of 'sgjdb') assert.ok(unlock.get(type) >= 76 && unlock.get(type) < 119);
    assert.deepEqual(plan.packs.map(pack => [...pack.mice].sort().join('')).filter(Boolean).sort(), combinations);
    assert.ok(plan.packs.every(pack => pack.mice.every(type => unlock.get(type) < pack.at)));
    assert.deepEqual(plan.packs.map(pack => Math.floor(pack.at / 70)), [0, 1, 2, 2, 2]);
    assert.ok(plan.kingAt >= 150 && plan.kingAt <= 154);
    assert.equal(new Set(plan.escorts).size, 2);
    orders.add(plan.unlock.map(([type]) => type).join(''));
  }
  assert.ok(orders.size > 1);
});

for (const diff of ['easy', 'normal', 'hard']) {
  test(`${diff}: full spawn schedules, build freezes and weather separation`, () => {
    pov.setDiff(diff);
    for (let run = 0; run < 4; run++) {
      pov.startActTest(1);
      const state = pov.S;
      const builds = [], weather = new Set();
      let bossAt;
      for (let tick = 0; state.mode === 'play' && tick < 4300; tick++) {
        const before = new Set(state.mice);
        state.lives = 1000; // Observe the full plan without simulating a player.
        pov.update(0.05);
        if (state.build) {
          builds.push(Math.round(state.t));
          const time = state.t;
          pov.update(0.05);
          assert.equal(state.t, time);
          pov.endBuild();
        }
        const newMice = state.mice.filter(m => !before.has(m));
        if (state.ev) weather.add(state.ev.type);
        if (newMice.some(m => m.type === 'k')) assert.equal(state.ev.type, 'ice');
        assert.ok(state.mice.filter(m => m.type === 't').length <= 1);
        if (newMice.some(m => m.type === 'K')) {
          bossAt = state.t;
          assert.equal(state.ev, null);
          assert.deepEqual(newMice.map(m => m.type), ['K', ...state.plan.escorts]);
        }
        if (bossAt && state.t < bossAt + 8.95) assert.equal(state.ev, null);
      }
      assert.deepEqual(builds, [0, 70, 140]);
      assert.ok(weather.size >= 2);
      assert.ok(bossAt >= 150 && 210 - bossAt >= 55.9);
      assert.ok(state.plan.packs.every(pack => pack.done));
      assert.equal(state.bell, true);
      assert.equal(state.mode, 'end');
    }
  });

  test(`${diff}: a clear lane allows defeat before midnight at latest arrival`, () => {
    pov.setDiff(diff);
    assert.ok(pov.startActTest(3));
    const state = pov.S;
    state.plan.kingAt = 154;
    pov.update(0.05);
    assert.equal(state.t, 140);
    pov.endBuild();
    let launched = 0;
    for (let tick = 0; state.mode === 'play' && tick < 1450; tick++) {
      // Isolate the boss but keep its normal timing, ball physics and snow economy.
      state.mice = state.mice.filter(m => m.type === 'K');
      const king = state.mice[0];
      if (king && king.z < 25) {
        state.aim = { x: king.x, z: king.z };
        if (!state.pack && state.supply >= 5.99 && !state.balls.length) pov.startPack();
        if (state.pack?.r >= 1.29) { pov.launch(); launched++; }
      }
      pov.update(0.05);
      if (state.kingSpawned && !state.mice.some(m => m.type === 'K')) break;
    }
    assert.ok(launched >= ({ easy: 3, normal: 5, hard: 7 })[diff]);
    assert.ok(state.score >= 300, `King survived until ${state.t} after ${launched} shots`);
    assert.ok(state.t < 210);
  });
}

test('act shortcuts start at the matching construction phase', () => {
  for (const act of [1, 2, 3]) {
    assert.ok(pov.startActTest(act));
    pov.update(0.05);
    assert.equal(Math.round(pov.S.t), (act - 1) * 70);
    assert.ok(pov.S.build);
    assert.equal(pov.S.mice.length, 0);
    pov.endBuild();
    assert.equal(pov.S.wave, act);
  }
});

test('coal and ice reduce pack filler and leave a recovery gap', () => {
  for (const event of ['coal', 'ice']) {
    pov.setDiff('normal');
    pov.startActTest(2);
    pov.update(0.05);
    pov.endBuild();
    const state = pov.S;
    const pack = state.plan.packs.find(p => p.mice.includes('t'));
    state.t = pack.at - 0.01;
    state.forced = new Set(state.plan.unlock.map(([type]) => type));
    state.spawnT = 0;
    pov.startEvent(event);
    pov.update(0.05);
    assert.equal(state.mice.length, pack.n - 1);
    assert.deepEqual(state.mice.slice(0, 2).map(m => m.type), ['t', 's']);
    assert.equal(state.spawnT, pack.recovery);
  }
});

test('midnight still awards survival with a living King on the slope', () => {
  const { state, king } = setup('hard');
  state.t = 209.99;
  pov.update(0.05);
  assert.equal(state.bell, true);
  assert.equal(state.mode, 'end');
  assert.equal(state.mice[0], king);
  assert.equal(state.lives, 3); // hard: all 3 lives intact
});

test('all twelve storybook figures draw, including equipment loss states', async () => {
  const { drawStoryMouse, drawStoryThimble } = await import('../pov/mouse-art.js');
  let fills = 0;
  const painter = new Proxy({}, {
    get: (_, key) => key.startsWith('create') ? () => gradient
      : key === 'fill' ? () => { fills++; } : noop,
  });
  const count = (type, state) => {
    fills = 0;
    drawStoryMouse(painter, type, 32, 2, state);
    return fills;
  };
  for (const type of 'mthzsgijdbkK') {
    assert.ok(count(type, { hp: 5, armor: 1, pole: true }) > 10, `missing illustration for ${type}`);
  }
  assert.ok(count('h', { armor: 1 }) > count('h', { armor: 0 }));
  assert.ok(count('j', { pole: true }) > count('j', { pole: false }));
  assert.ok(count('g', { flying: false }) > count('g', { flying: true }));
  assert.ok(count('K', { enraged: true, commandLeft: 0.5 }) > 10);
  fills = 0;
  drawStoryThimble(painter, 0, 0, 32);
  assert.ok(fills > 10);
});

test('construction artwork stays within the projected footprint at every wear level', async () => {
  const { paintPiece, wallDamageStage } = await import('../pov/piece-art.js');
  assert.deepEqual([4, 3.9, 3, 2, 1].map(hp => wallDamageStage(hp, 4)), [0, 0, 1, 2, 3]);
  const project = (u, v, h = 0) => {
    assert.ok(u >= 0 && u <= 1 && v >= 0 && v <= 1);
    assert.ok(h >= 0 && h <= 0.75);
    return { x: u * 40, y: 25 - v * 10 - h * 20 };
  };
  ctx.globalAlpha = 1;
  for (const damage of [0, 1, 2, 3]) paintPiece(ctx, 'wall', project, { damage });
  for (const remaining of [1, .45, .05, 0]) paintPiece(ctx, 'ice', project, { remaining });
  paintPiece(ctx, 'ramp', project);
  for (const kind of ['wall', 'ramp', 'ice']) {
    paintPiece(ctx, kind, project, { ghost: true });
    paintPiece(ctx, kind, project, { ghost: true, invalid: true });
  }
});

test('wall impact and collapse emit cosmetic chunks and depleted ice still expires', () => {
  const { state } = setup();
  assert.ok(pov.placePiece('wall', 0, 4));
  assert.ok(pov.placePiece('ice', -3, 5));
  const [wall, ice] = state.pieces;
  assert.equal(wall.hp, 4);
  assert.equal(ice.life, 60);
  const smallBall = () => {
    state.balls = [{ x: 0, z: 3.6, vx: 0, vz: 6.5, r: .5, rot: 0, age: 0, hits: 0, used: new Set() }];
    pov.update(.01);
    state.balls = [];
  };
  smallBall();
  assert.equal(wall.hp, 2);
  assert.equal(state.parts.filter(part => part.snowChunk).length, 7);
  smallBall();
  assert.equal(wall.hp, 0);
  assert.ok(!state.pieces.includes(wall));
  assert.equal(state.parts.filter(part => part.snowChunk).length, 27);
  ice.life = .01;
  pov.update(.02);
  assert.ok(!state.pieces.includes(ice));
});
