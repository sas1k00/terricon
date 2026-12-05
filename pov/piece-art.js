// Coordinates are fractions of the original footprint. Height is in world units.
const WALL_HEIGHT = 0.75;
const RAMP_HEIGHT = 0.55;

function painter(c, project) {
  function shape(points, fill, stroke, radius = 0) {
    const p = points.map(([x, z, h]) => project(x, z, h));
    c.beginPath();
    if (radius) {
      for (let i = 0; i < p.length; i++) {
        const a = p[(i + p.length - 1) % p.length], b = p[i], d = p[(i + 1) % p.length];
        const x = b.x + (a.x - b.x) * radius, y = b.y + (a.y - b.y) * radius;
        if (i) c.lineTo(x, y); else c.moveTo(x, y);
        c.quadraticCurveTo(b.x, b.y, b.x + (d.x - b.x) * radius, b.y + (d.y - b.y) * radius);
      }
    } else p.forEach(({ x, y }, i) => i ? c.lineTo(x, y) : c.moveTo(x, y));
    if (fill || radius) c.closePath();
    if (fill) { c.fillStyle = fill; c.fill(); }
    if (stroke) { c.strokeStyle = stroke; c.stroke(); }
  }
  function gradient(from, to, colors) {
    const a = project(...from), b = project(...to);
    const g = c.createLinearGradient(a.x, a.y, b.x, b.y);
    colors.forEach((color, i) => g.addColorStop(i / (colors.length - 1), color));
    return g;
  }
  return { shape, gradient };
}
const rect = (left, right, near, far, h = 0) => [[left, near, h], [right, near, h], [right, far, h], [left, far, h]];
const wallRows = [[0, .32, .68, 1], [0, .23, .54, .79, 1], [0, .34, .66, 1]];
const cracks = [
  [[.46, .75], [.50, .65], [.45, .59], [.54, .48], [.53, .40]],
  [[.48, .61], [.37, .59], [.34, .53]],
  [[.54, .48], [.65, .43], [.73, .47], [.77, .39]],
  [[.53, .40], [.47, .29], [.56, .21], [.50, .06]],
  [[.48, .29], [.35, .26], [.31, .18], [.23, .15]],
  [[.55, .24], [.68, .27], [.75, .18], [.88, .13], [.92, .04]],
];

export function wallDamageStage(hp, max) {
  return Math.max(0, Math.min(3, Math.ceil(max ?? 4) - Math.ceil(hp ?? max ?? 4)));
}

function wall(c, art, damage) {
  const { shape, gradient } = art;
  shape([[0, 0], [1, 0], [1, .86], [.76, 1], [.2, .96], [0, .72]], '#3b5c7752', null, .17);
  const front = gradient([0, 0, WALL_HEIGHT], [0, 0, 0], ['#c3d7e6', '#91aec8', '#597e9f']);
  const bevel = gradient([0, 0, WALL_HEIGHT], [0, 0, .06], ['#fbfcf6', '#d8e8f2', '#99b8d0']);
  const side = gradient([0, 1, WALL_HEIGHT], [0, 0, 0], ['#b7cfe2', '#7499b8']);
  const frost = gradient([0, 1, WALL_HEIGHT], [0, 0, .55], ['#b4d0e3', '#ecf5f9', '#fcfcf5']);
  for (const [row, breaks] of wallRows.entries()) {
    for (let i = 0; i < breaks.length - 1; i++) {
      if ((damage >= 3 && row === 2 && i === 0) || (damage >= 2 && row === 2 && i === 2)) continue;
      const a = breaks[i] + .004, b = breaks[i + 1] - .004;
      const lo = row * .25, hi = lo + .247 - ((i + row) % 3) * .009;
      const chip = damage >= 2 && row === 2 && i === 1;
      const notch = damage >= 3 && row === 1 && (i === 0 || i === 3);
      const face = [
        [a, 0, lo + .025], [b - .015, 0, lo], [b, 0, lo + .045],
        [b, 0, hi - (notch ? .12 : .035)], [b - (notch ? .07 : .018), 0, hi],
        [a + (chip ? .075 : .023), 0, hi], [a + (chip ? .032 : 0), 0, hi - (chip ? .10 : .036)],
      ];
      shape(rect(a + (chip ? .07 : 0), b, 0, 1, hi), frost, null, .11);
      shape([[b, 0, lo], [b, 1, lo], [b, 1, hi], [b, 0, hi]], side, null, .1);
      shape(face, front, null, .10);
      shape([[a + .017, .002, hi - .054], [a + (chip ? .075 : .025), .002, hi - .012], [b - (notch ? .068 : .024), .002, hi - .012],
        [b - .032, .002, hi - (notch ? .11 : .069)], [a + (b - a) * .5, .002, hi - .065]], bevel, null, .18);
    }
  }
  const cap = damage >= 3 ? [.36, .62] : damage >= 2 ? [.03, .64] : [.02, .98];
  const [l, r] = cap;
  shape([[l, .03, .724], [l + .028, .46, .749], [l + (r - l) * .37, .93, .742], [r - .026, .88, .749],
    [r, .37, .733], [r - .02, 0, .709], [l + (r - l) * .53, 0, .681], [l + .028, 0, .708]], frost, null, .24);
  c.lineWidth = damage >= 2 ? 1.4 : 1;
  for (const branch of cracks.slice(0, [0, 2, 4, 6][damage])) {
    shape(branch.map(([u, h]) => [u, 0, h - .013]), null, '#e3f1f599');
    shape(branch.map(([u, h]) => [u, 0, h]), null, '#456580');
  }
  if (damage >= 2) {
    shape([[.82, .08, .01], [.93, .19, .09], [.99, .1, .05], [.93, 0, .008]], bevel, null, .12);
    if (damage >= 3) shape([[.014, .09, .02], [.12, .19, .13], [.2, .07, .06], [.16, 0, .004]], bevel, null, .12);
  }
}

function ramp(c, art) {
  const { shape, gradient } = art;
  const surface = (u, v, lift = 0) => [u, v, RAMP_HEIGHT * v + lift];
  const boards = (l, r, n, f, lift = 0) => [surface(l, n, lift), surface(r, n, lift), surface(r, f, lift), surface(l, f, lift)];
  const timber = gradient([0, 0, 0], [0, 1, RAMP_HEIGHT], ['#704635', '#a96e49', '#d39b69']);
  const red = gradient([0, 0, 0], [0, 1, RAMP_HEIGHT], ['#722c3c', '#b7474b', '#d97766']);
  const metal = gradient([0, .12, 0], [0, .92, RAMP_HEIGHT], ['#46556b', '#96a4ad', '#cdd6d5']);
  shape(rect(0, 1, 0, 1), '#354b615e', null, .09);
  for (const edge of [0, 1]) {
    shape([[edge, .27, 0], [edge, 1, 0], [edge, 1, .55], [edge, .86, .46], [edge, .83, .075], [edge, .42, .085]], '#67463e', null, .06);
    shape([[edge, .43, .025], [edge, .52, .025], [edge, .91, .36], [edge, .86, .42]], '#ac795b', null, .09);
  }
  shape([surface(0, 0), surface(1, 0), surface(1, 1), surface(0, 1)], '#674236', null, .05);
  for (let i = 0; i < 4; i++) {
    const l = .085 + i * .208;
    shape(boards(l, l + .204, 0, 1), timber, null, .035);
    c.lineWidth = .85;
    shape([surface(l + .045, .06), surface(l + .06, .36), surface(l + .04, .61), surface(l + .052, .95)], null, '#e9ae7980');
    shape([surface(l + .15, .21), surface(l + .144, .53), surface(l + .165, .8)], null, '#66403372');
  }
  for (const l of [0, .92]) {
    shape(boards(l, l + .08, 0, 1), red, null, .08);
    c.lineWidth = 1;
    shape([surface(l + .024, .03), surface(l + .024, .96)], null, '#ffab8f9c');
    for (const v of [.07, .89]) {
      shape(boards(l === 0 ? 0 : .885, l === 0 ? .115 : 1, v, v + .07), metal, null, .18);
      shape(boards(l + .04, l + .066, v + .024, v + .045), '#f9ead1', null, .16);
    }
  }
  for (const v of [.28, .56]) {
    shape([surface(.30, v), surface(.5, v + .16), surface(.70, v), surface(.65, v - .04),
      surface(.5, v + .077), surface(.35, v - .04)], '#ffe2adcb', null, .06);
  }
  shape([surface(.02, .73), surface(.06, .91), surface(.21, 1), surface(.40, .98), surface(.29, .92),
    surface(.17, .94), surface(.10, .78)], '#edf5fae8', null, .24);
  shape([surface(.69, .97), surface(.85, .91), surface(.94, .73), surface(.98, .91), surface(.95, 1)], '#c3dceb', null, .19);
}

const iceFractures = [
  [[.05,.15],[.30,.23],[.40,.38],[.75,.41],[.96,.51]],
  [[.40,.38],[.38,.55],[.18,.65],[.04,.65]],
  [[.38,.55],[.61,.66],[.60,.80],[.88,.90],[.96,.96]],
  [[.61,.66],[.81,.64],[.95,.70]], [[.60,.80],[.39,.90],[.31,.98]],
  [[.30,.23],[.54,.18],[.69,.19],[.92,.06]],
];
function ice(c, art, remaining, time) {
  const { shape, gradient } = art;
  const glass = gradient([0, 0], [1, 1], ['#52a8d1c8', '#a7e6f7bc', '#458dbcd9']);
  const rim = gradient([0, 0], [0, 1], ['#c5fbfeeb', '#6cbbdfce', '#eefdfb']);
  const melt = 1 - remaining;
  shape(rect(0, 1, 0, 1), '#397ca66b', null, .12);
  shape(rect(.025, .975, .018, .99), rim, null, .12);
  shape(rect(.076, .924, .039, .97), glass, null, .13);
  shape([[.08,.048],[.54,.18],[.4,.38],[.08,.27]], '#caeff457', null, .13);
  shape([[.40,.38],[.75,.41],[.91,.52],[.81,.64],[.61,.66],[.38,.55]], '#377eae4f', null, .11);
  shape([[.08,.68],[.38,.55],[.61,.66],[.6,.80],[.39,.90],[.09,.82]], '#effbff49', null, .1);
  c.lineWidth = 1;
  for (const fracture of iceFractures) shape(fracture, null, melt > .55 ? '#e9fbfbb8' : '#def9ff86');
  shape([[.11,.58],[.24,.55],[.80,.92],[.85,.963],[.70,.95]], '#f0ffff56', null, .15);
  if (melt > .36) {
    shape([[.06,.06],[.22,.08],[.16,.26],[.25,.38],[.12,.56],[.075,.39]], '#236d9e65', null, .23);
    shape([[.92,.32],[.74,.47],[.84,.56],[.77,.74],[.93,.84]], '#2d75a867', null, .22);
  }
  c.save();
  c.globalAlpha *= (.55 + .45 * Math.cos(time * 2.4)) * remaining;
  for (const [u, v] of [[.23,.31],[.76,.76],[.43,.91]]) {
    shape([[u-.065,v],[u-.014,v-.012],[u,v-.057],[u+.015,v-.01],[u+.07,v],
      [u+.014,v+.01],[u,v+.04],[u-.014,v+.01]], '#ffffff');
  }
  c.restore();
}

export function paintPiece(c, kind, project, { damage = 0, remaining = 1, time = 0, ghost = false, invalid = false } = {}) {
  const art = painter(c, project);
  c.save();
  c.lineJoin = 'round'; c.lineCap = 'round';
  c.globalAlpha *= ghost ? .64 : kind === 'ice' ? .30 + .70 * Math.min(1, remaining * 5) : 1;
  if (kind === 'wall') wall(c, art, damage);
  else if (kind === 'ramp') ramp(c, art);
  else ice(c, art, remaining, time);
  c.restore();
  if (ghost) {
    c.save();
    c.lineWidth = 1.5;
    art.shape(rect(0, 1, 0, 1), invalid ? '#ff527a45' : null, invalid ? '#ff6e82' : '#e3f9ff');
    c.restore();
  }
}
