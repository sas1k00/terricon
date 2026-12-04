// Level data + balance constants. Everything tweakable lives here.
export const T = 64;            // tile size in logical px
export const COLS = 11;
export const ROWS = 7;
export const W = T * COLS;
export const H = T * ROWS;
export const MAX_MASS = 7;      // max snow units in one snowball / snowman

// Mouse types. speed = tiles/second.
export const MICE = {
  m: { name: 'mouse', hp: 4,   speed: 1.1, leak: 1,  score: 10 },
  f: { name: 'scout', hp: 3,   speed: 1.9, leak: 1,  score: 15 },
  // Karaganda miner mouse: coal helmet, radiates heat that melts snowmen
  x: { name: 'miner', hp: 14,  speed: 0.8, leak: 2,  score: 40,  aura: 1.4, melt: 0.12 },
  K: { name: 'king',  hp: 65,  speed: 0.5, leak: 6,  score: 500, aura: 1.8, melt: 0.12, summon: 6 },
};

// Snowman stats by size (size derives from mass, see sizeOf)
export const TOWER = [
  null,
  { range: 2.2, dmg: 0.8, cd: 1.0, splash: 0 },
  { range: 2.8, dmg: 2,   cd: 0.8, splash: 0 },
  { range: 3.4, dmg: 4,   cd: 0.8, splash: 0.8 },
];
export const sizeOf = (mass) => (mass >= 5 ? 3 : mass >= 3 ? 2 : 1);

export const STOVE_RADIUS = 2.0;   // tiles
export const STOVE_MELT = 0.1;     // snow units / second
export const CRACK_RADIUS = 3.4;   // tiles
export const CRACK_COOLDOWN = 22;  // seconds

// Map notes: path is a list of waypoints [col,row]; mice enter from the left edge.
// Wave format: [ [mouseType, count, gapSeconds], ... ]  (groups run one after another)
export const LEVELS = [
  {
    id: 1,
    nameKey: 'lvl1', storyKey: 'story1', theme: 'yard', music: 'jingle',
    path: [[0, 1], [3, 1], [3, 4], [7, 4], [7, 1], [10, 1]],
    stoves: [],
    nutcracker: [10, 2],
    deco: [{ type: 'yurt', c: 9, r: 5 }],
    startSnow: 2, snowInterval: 1.4, ambientMelt: 0,
    lives: 10, firstWaveDelay: 7, waitForFirstTower: true, waveGap: 22,
    waves: [
      [['m', 4, 1.8]],
      [['m', 6, 1.5]],
      [['m', 5, 1.4], ['f', 3, 1.0]],
      [['m', 8, 1.2], ['f', 4, 0.9]],
      [['m', 6, 1.2], ['f', 4, 0.8], ['x', 1, 1]],
    ],
    hints: [
      { on: 'start',     key: 'hint_roll',    until: 'rollStart', arrow: [[4, 2], [5, 2], [6, 2]] },
      { on: 'rollStart', key: 'hint_release', until: 'towerBuilt' },
      { on: 'towerBuilt', key: 'hint_wait',   duration: 9 },
      { on: 'wave:2',    key: 'hint_bigger',  duration: 10 },
      { on: 'wave:3',    key: 'hint_trap',    until: 'trapBuilt', duration: 14, arrow: [[5, 2], [5, 3], [5, 4]] },
      { on: 'wave:4',    key: 'hint_repack',  until: 'repack', duration: 12 },
      { on: 'wave:5',    key: 'hint_crack',   until: 'crack', duration: 12 },
    ],
  },
  {
    id: 2,
    nameKey: 'lvl2', storyKey: 'story2', theme: 'coal', music: 'jingle2',
    path: [[0, 5], [2, 5], [2, 1], [5, 1], [5, 5], [8, 5], [8, 2], [10, 2]],
    stoves: [[3, 3], [7, 3]],
    nutcracker: [10, 3],
    deco: [{ type: 'headframe', c: 0, r: 2 }, { type: 'yurt', c: 10, r: 5 }],
    startSnow: 2, snowInterval: 1.5, ambientMelt: 0,
    lives: 10, firstWaveDelay: 22, waitForFirstTower: false, waveGap: 20,
    waves: [
      [['m', 8, 1.3]],
      [['f', 8, 0.9], ['m', 6, 1.3]],
      [['m', 10, 1.0], ['x', 3, 2.5]],
      [['f', 10, 0.6], ['m', 10, 0.9]],
      [['x', 5, 2.0], ['m', 10, 0.9]],
      [['m', 12, 0.8], ['f', 12, 0.55], ['x', 5, 1.8]],
    ],
    hints: [
      { on: 'start',   key: 'hint_stove', duration: 11 },
      { on: 'spawn:x', key: 'hint_miner', duration: 9 },
    ],
  },
  {
    id: 3,
    nameKey: 'lvl3', storyKey: 'story3', theme: 'steppe', music: 'boss',
    path: [[0, 3], [3, 3], [3, 1], [6, 1], [6, 5], [9, 5], [9, 3], [10, 3]],
    stoves: [[4, 3], [7, 3], [8, 1]],
    nutcracker: [10, 4],
    deco: [{ type: 'yurt', c: 1, r: 5 }, { type: 'headframe', c: 1, r: 1 }],
    startSnow: 2, snowInterval: 1.6, ambientMelt: 0.015,
    lives: 10, firstWaveDelay: 26, waitForFirstTower: false, waveGap: 20,
    waves: [
      [['m', 6, 1.3], ['f', 2, 1.0]],
      [['x', 2, 2.5], ['m', 6, 1.2]],
      [['f', 8, 0.8], ['m', 8, 1.1]],
      [['x', 4, 2.0], ['m', 10, 0.9]],
      [['m', 10, 0.8], ['f', 10, 0.6], ['x', 3, 2.5]],
      [['x', 4, 1.8], ['f', 12, 0.5], ['m', 6, 1]],
      [['K', 1, 1], ['m', 10, 0.8], ['x', 3, 2.2]],
    ],
    hints: [
      { on: 'start',   key: 'hint_cold', duration: 8 },
      { on: 'spawn:K', key: 'hint_king', duration: 11 },
    ],
  },
];
