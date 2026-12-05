const FAR_SNOW = '#aebfd4';

// The pass sits entirely in the scenery layer. Its mouth meets the last
// playable row, then bends and fades into the snowy basin behind it.
export function paintRoadPass(ctx, project, half, length) {
  const left = project(-half, length), right = project(half, length);
  const center = (left.x + right.x) / 2;
  const reach = Math.min(left.y * .36, left.s * 6.8);
  ctx.save();
  ctx.translate(center, left.y);
  ctx.scale((right.x - left.x) / 2, reach);
  const wash = stops => {
    const g = ctx.createLinearGradient(0, -1, 0, 0);
    for (const [offset, color] of stops) g.addColorStop(offset, color);
    return g;
  };
  const fill = (color, path) => {
    ctx.fillStyle = color;
    ctx.fill(new Path2D(path));
  };

  fill(wash([[0, '#a8bed800'], [.55, '#a8bed855'], [1, '#8ba8c400']]),
    'M-1.68 0 C-1.38 -.17 -1.38 -.40 -.84 -.52 Q-.54 -.68 -.36 -.93 Q-.14 -.84 -.31 -.63 C-.47 -.38 -.63 -.13 -.89 0Z');
  fill(wash([[0, '#a8bed800'], [.64, '#b6cce454'], [1, '#8ba8c400']]),
    'M.28 -.96 Q.54 -.81 .55 -.59 C.69 -.53 1.08 -.53 1.24 -.29 Q1.42 -.15 1.64 0 H.84 C.63 -.25 .55 -.47 .49 -.50 Q.37 -.72 .28 -.96Z');

  fill(wash([[0, '#b5c9dc00'], [.34, '#b5c9dc29'], [.67, '#a7bcd2c8'], [.98, FAR_SNOW], [1, FAR_SNOW]]),
    'M-1 .015 C-.91 -.24 -.72 -.35 -.55 -.46 C-.32 -.61 -.11 -.75 -.12 -1 Q.07 -.98 .15 -.94 C.27 -.75 .27 -.64 .45 -.55 C.72 -.43 .89 -.25 1 .015Z');
  fill(wash([[0, '#e2edf600'], [.5, '#cddfee26'], [1, '#cddfee00']]),
    'M-.74 -.16 C-.45 -.29 -.39 -.38 -.09 -.42 Q.30 -.49 .44 -.53 C.33 -.43 .24 -.40 -.13 -.34 Q-.50 -.25 -.74 -.16Z');
  // A broad, faint wash softens the distant bend without a visible fog edge.
  ctx.save();
  ctx.translate(.08, -.77);
  ctx.scale(1.38, .25);
  const mist = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
  mist.addColorStop(0, '#d6e6f230');
  mist.addColorStop(.48, '#d6e6f215');
  mist.addColorStop(1, '#d6e6f200');
  ctx.fillStyle = mist;
  ctx.fillRect(-1, -1, 2, 2);
  ctx.restore();
  ctx.restore();
}

// All positions use the existing slope projection. These decorations have no colliders.
export function paintRoadside(ctx, project, half, length) {
  const fill = (color, commands) => {
    ctx.fillStyle = color;
    ctx.fill(new Path2D(commands));
  };
  const gradient = (x0, y0, x1, y1, light, dark) => {
    const g = ctx.createLinearGradient(x0, y0, x1, y1);
    g.addColorStop(0, light); g.addColorStop(1, dark);
    return g;
  };
  const site = (side, z, offset = 0.92) => project(side * (half + offset), z);
  const roofSnow = 'M-.23 -.78 Q-.31 -.82 -.24 -.91 Q-.11 -.99 .10 -.95 Q.25 -.93 .27 -.84 Q.27 -.77 .21 -.79 Q.14 -.84 .06 -.78 Q-.01 -.72 -.08 -.78 Q-.13 -.82 -.23 -.78Z';

  function bank(p, side, variation) {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.scale(side * p.s * variation, p.s);
    fill('#29496765', 'M-.49 .13 Q-.23 -.13 .33 -.13 Q.84 -.15 1.19 .07 Q1.50 .27 .79 .30 Q.01 .35 -.49 .13Z');
    fill(gradient(0, -.34, 0, .22, '#dfebf4', '#7594b4'),
      'M-.51 .06 Q-.43 -.09 -.24 -.09 Q-.12 -.12 .00 -.27 Q.19 -.44 .49 -.28 Q.63 -.17 .77 -.18 Q1.02 -.21 1.19 .03 Q1.30 .21 .96 .22 Q.62 .12 .39 .24 Q.26 .31 -.02 .21 Q-.50 .24 -.51 .06Z');
    fill('#edf5fa91', 'M-.43 .01 Q-.36 -.08 -.2 -.085 Q-.08 -.15 .01 -.27 Q.17 -.38 .31 -.31 Q.45 -.28 .55 -.20 Q.24 -.26 .08 -.12 Q-.03 -.01 -.20 -.024Z');
    ctx.restore();
  }

  function rail(from, to, level) {
    const x = t => from.x + (to.x - from.x) * t;
    const y = t => from.y - level * from.s + (to.y - from.y - level * (to.s - from.s)) * t;
    const sag = Math.min(from.s, to.s) * .09;
    const thick = .12;
    fill(gradient(from.x, y(0), from.x, y(0) + from.s * .18, '#9a684a', '#593e3b'),
      `M${x(0)} ${y(0)} Q${x(.5)} ${y(.5) + sag} ${x(1)} ${y(1)}
      L${x(1)} ${y(1) + to.s * thick} Q${x(.5)} ${y(.5) + sag + (from.s + to.s) * thick / 2}
      ${x(0)} ${y(0) + from.s * thick}Z`);
    fill('#c9ddec',
      `M${x(0)} ${y(0)} Q${x(.23)} ${y(.23) - .06 * from.s} ${x(.50)} ${y(.50) + sag * .38}
      Q${x(.78)} ${y(.78) + sag * .38} ${x(1)} ${y(1) - .035 * to.s}
      L${x(1)} ${y(1) + .02 * to.s} Q${x(.50)} ${y(.50) + sag + .04 * to.s} ${x(0)} ${y(0) + .035 * from.s}Z`);
  }

  function lanternPost() {
    const glow = ctx.createRadialGradient(.52, -.85, .04, .52, -.85, .54);
    glow.addColorStop(0, '#ffd08094'); glow.addColorStop(.45, '#f4ab5750'); glow.addColorStop(1, '#ffd08000');
    ctx.fillStyle = glow; ctx.fillRect(-.02, -1.39, 1.08, 1.08);

    // Tapered upright, stepped crossbeam, and a curved knee brace.
    fill(gradient(-.23, 0, .23, 0, '#a16b46', '#5a3834'),
      'M-.21 .015 Q-.18 -.25 -.186 -.54 L-.204 -1.36 -.115 -1.44 .097 -1.43 .17 -1.34 Q.104 -.76 .184 -.11 L.19 .041 .075 .086 -.12 .064Z');
    fill('#ca8a54', 'M-.184 -1.35 -.119 -1.38 Q-.107 -.91 -.12 -.66 Q-.141 -.44 -.128 -.12 L-.172 -.018 Q-.175 -.31 -.16 -.64Z');
    fill('#513432', 'M.098 -1.409 .17 -1.34 Q.104 -.76 .184 -.11 L.19 .041 .075 .086 Q.097 -.18 .071 -.56 Q.053 -.88 .098 -1.409Z');
    fill('#663c32', 'M-.087 -1.28 Q-.029 -1.01 -.079 -.77 Q-.123 -.51 -.064 -.23 Q-.067 -.16 -.073 -.115 Q-.134 -.31 -.102 -.60 Q-.057 -.92 -.087 -1.28Z');
    fill('#e1a56b94', 'M.014 -.77 Q.072 -.62 .016 -.54 Q-.049 -.57 .014 -.77Z M.011 -.716 Q-.021 -.617 .012 -.587 Q.04 -.632 .011 -.716Z');
    fill('#ce915966', 'M.021 -.50 Q-.011 -.33 .026 -.14 L.005 -.06 Q-.038 -.31 .021 -.50Z');
    fill(gradient(0, -1.17, .38, -.58, '#ad7248', '#634036'),
      'M.069 -.635 Q.174 -.748 .189 -.840 Q.256 -1.009 .421 -1.079 L.503 -1.061 .463 -1.003 Q.341 -.954 .294 -.836 Q.222 -.676 .108 -.592Z');
    fill('#daa16a', 'M.092 -.676 Q.214 -.850 .219 -.874 Q.302 -1.019 .43 -1.061 Q.314 -.992 .257 -.867 Q.18 -.724 .092 -.676Z');
    fill(gradient(0, -1.24, 0, -1.057, '#be8150', '#724535'),
      'M-.244 -1.231 -.183 -1.264 Q.155 -1.244 .603 -1.260 L.647 -1.206 .625 -1.101 Q.192 -1.116 -.231 -1.082Z');
    fill('#dba36a', 'M-.237 -1.218 Q.166 -1.232 .603 -1.249 L.635 -1.211 Q.170 -1.221 -.235 -1.184Z');
    fill('#633b30a8', 'M.158 -1.155 Q.244 -1.168 .361 -1.16 T.621 -1.178 L.62 -1.165 Q.487 -1.143 .352 -1.151 T.158 -1.148Z');
    fill('#8c593e', 'M.589 -1.244 .647 -1.206 .625 -1.101 .578 -1.111Z');

    const metal = gradient(0, -1.26, .09, -1.056, '#9caab0', '#465365');
    fill(metal, 'M-.081 -1.238 .059 -1.255 .103 -1.22 .102 -1.085 .068 -1.049 -.081 -1.054 -.105 -1.092 -.105 -1.21Z');
    fill('#c3cacf', 'M-.079 -1.227 .061 -1.241 .085 -1.217 -.078 -1.201Z');
    fill('#35404d', 'M-.02 -1.19 .015 -1.166 -.011 -1.134 -.043 -1.158Z');
    fill('#d0d5d6', 'M-.02 -1.183 .001 -1.165 -.014 -1.151 -.035 -1.162Z');
    fill('#6f7a87', 'M.12 -.716 .191 -.751 .218 -.722 .17 -.654 .122 -.655Z');
    fill('#aeb8bf', 'M.147 -.704 .177 -.723 .187 -.711 .158 -.69Z');
    fill('#505867', 'M.471 -1.245 .552 -1.247 .563 -1.119 .537 -1.092 .535 -1.028 .487 -1.024 .486 -1.093 .462 -1.12Z');
    fill('#a2adb6', 'M.478 -1.236 .5 -1.238 .503 -1.12 .482 -1.123Z');

    fill('#38343c', 'M.49 -1.061 .53 -1.061 .553 -1.002 .710 -.946 .669 -.895 .634 -.719 .654 -.690 .616 -.657 .413 -.657 .388 -.689 .408 -.716 .368 -.897 .327 -.946 .47 -1.002Z');
    fill(gradient(.393, -.929, .64, -.714, '#fff0b4', '#e99140'),
      'M.396 -.924 .64 -.922 .604 -.716 .436 -.716Z');
    fill('#fff4c6b8', 'M.423 -.906 .481 -.904 .49 -.736 .45 -.736Z');
    fill('#926039', 'M.539 -.926 .558 -.925 .555 -.711 .536 -.711Z');
    fill('#cca16d', 'M.397 -.699 .644 -.699 .628 -.676 .407 -.676Z');
    fill('#737d88', 'M.347 -.949 Q.444 -.970 .496 -1.018 H.533 Q.594 -.969 .688 -.947Z');
    fill('#dce8f1', 'M.333 -.949 Q.403 -.987 .467 -.995 Q.505 -1.033 .54 -1.004 Q.576 -.99 .609 -.981 L.679 -.95 Q.574 -.965 .518 -.957 Q.441 -.974 .333 -.949Z');

    fill(gradient(0, -1.50, 0, -1.33, '#f0f6fa', '#a8bed8'),
      'M-.219 -1.376 Q-.264 -1.398 -.188 -1.467 Q-.065 -1.521 .07 -1.484 Q.144 -1.478 .191 -1.414 Q.198 -1.349 .155 -1.352 Q.116 -1.387 .072 -1.365 Q.014 -1.323 -.042 -1.371 Q-.123 -1.395 -.219 -1.376Z');
    fill('#dbe9f3', 'M.104 -1.246 Q.206 -1.286 .297 -1.261 Q.351 -1.25 .422 -1.26 L.44 -1.235 Q.325 -1.215 .269 -1.233 Q.159 -1.217 .104 -1.246Z');
  }

  function post(p, side, lantern, ribbon) {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.scale(side * p.s, p.s);
    if (lantern) {
      lanternPost();
      ctx.restore();
      return;
    }
    fill(gradient(-.20, 0, .21, 0, '#9b6949', '#644139'),
      'M-.18 .02 L-.20 -.81 -.10 -.89 .13 -.88 .20 -.79 .18 .02 .09 .08 -.09 .07Z');
    fill('#4e3639', 'M.13 -.87 .20 -.79 .18 .02 .09 .08 .10 -.74Z');
    fill('#d59e665c', 'M-.17 -.78 -.123 -.81 Q-.10 -.55 -.131 -.34 Q-.15 -.13 -.121 .031 L-.163 .014Z');
    fill('#53373585', 'M-.05 -.74 Q.025 -.45 -.041 -.29 Q-.08 -.17 -.067 .022 Q-.116 -.16 -.069 -.33 Q-.02 -.48 -.05 -.74Z');
    fill('#bc8b5b83', 'M.048 -.52 Q.101 -.42 .052 -.35 Q.001 -.36 .048 -.52Z M.049 -.467 Q.023 -.409 .05 -.389 Q.076 -.417 .049 -.467Z');
    if (ribbon) {
      fill('#8f3140', 'M-.19 -.58 Q0 -.55 .17 -.61 L.17 -.51 Q0 -.44 -.19 -.49Z M.01 -.51 Q.12 -.46 .25 -.34 L.13 -.36 .11 -.27 -.032 -.48Z');
      fill('#cb5a60', 'M-.19 -.575 Q-.017 -.55 .16 -.602 L.158 -.56 Q-.049 -.518 -.19 -.544Z');
    }
    fill(gradient(0, -.96, 0, -.73, '#f0f5f9', '#a8bed8'), roofSnow);
    fill('#f5f9fc9e', 'M-.23 -.861 Q-.21 -.94 -.065 -.944 Q.081 -.965 .162 -.922 Q.064 -.918 -.003 -.89 Q-.071 -.857 -.23 -.861Z');
    ctx.restore();
  }

  for (const side of [-1, 1]) {
    const depths = [1.6, 3.1, 6.1, 8.2, 11.6, 14.4, 17.2, 20.3, 22.5, 25.2]
      .map((z, i) => z + (side === 1 && i % 3 !== 1 ? .64 : 0));
    for (let i = depths.length - 1; i >= 0; i--) {
      const z = depths[i];
      bank(site(side, z, .64), side, .82 + (i * 3 % 7) * .09);
      if (i > 0) bank(site(side, (z + depths[i - 1]) / 2, .77), side, .72 + (i % 3) * .08);
    }
    for (const i of side < 0 ? [0, 2, 5, 7] : [0, 3, 5, 8]) {
      const a = site(side, depths[i]), b = site(side, depths[i + 1]);
      rail(a, b, .48);
      if (i < 5) rail(a, b, .23);
    }
    for (let i = depths.length - 1; i >= 0; i--) {
      const p = site(side, depths[i]);
      post(p, side, i === 2 || i === 6 || i === 9, i === 1 || i === 7);
    }
  }
}

export function createRoadArt({ project, half, length, nx, nz, width, height, dpr, hash }) {
  const near = project(half, 0), far = project(half, length);
  const pad = 24;
  const top = Math.floor(far.y) - 1;
  const base = document.createElement('canvas');
  base.width = Math.round((width + 2 * pad) * dpr);
  base.height = Math.ceil((height - top + pad) * dpr);
  const c = base.getContext('2d');
  c.setTransform(dpr, 0, 0, dpr, pad * dpr, -top * dpr);
  const fill = (color, path) => { c.fillStyle = color; c.fill(path); };
  const p = (x, z) => project(x, z);
  const point = q => `${q.x} ${q.y}`;

  const apron = c.createLinearGradient(0, near.y, 0, height + 20);
  apron.addColorStop(0, '#dfe8f5'); apron.addColorStop(1, '#b9c8e0');
  fill(apron, new Path2D(`M${p(-half * 1.6, 0).x - 40} ${near.y} H${p(half * 1.6, 0).x + 40}
    L${width + 30} ${height + 30} H-30Z`));

  const edges = Array.from({ length: nz + 1 }, (_, j) => {
    const z = j * length / nz;
    return { left: p(-half, z), right: p(half, z) };
  });
  const road = new Path2D();
  edges.forEach(({ left }, i) => i ? road.lineTo(left.x, left.y) : road.moveTo(left.x, left.y));
  for (const { right } of [...edges].reverse()) road.lineTo(right.x, right.y);
  road.closePath();
  c.save();
  c.clip(road);
  const snow = c.createLinearGradient(0, far.y, 0, near.y);
  snow.addColorStop(0, FAR_SNOW); snow.addColorStop(.5, '#d2e0ed'); snow.addColorStop(1, '#e5eff7');
  fill(snow, road);

  for (const side of [-1, 1]) {
    const shoulder = new Path2D();
    const lip = new Path2D();
    for (const [i, { left, right }] of edges.entries()) {
      const outside = side < 0 ? left : right;
      if (i === 0) shoulder.moveTo(outside.x, outside.y);
      else shoulder.lineTo(outside.x, outside.y);
      const z = i * length / nz;
      const rim = p(side * (half - .15 - hash(i, side) * .12), z);
      if (i === 0) lip.moveTo(rim.x, rim.y);
      else lip.lineTo(rim.x, rim.y);
    }
    for (let j = nz; j >= 0; j--) {
      const z = j * length / nz;
      const inner = p(side * (half - .58 - .19 * Math.sin(j * .69 + side)), z);
      shoulder.lineTo(inner.x, inner.y);
    }
    shoulder.closePath();
    fill('#6688ab33', shoulder);
    c.lineWidth = 1.5; c.strokeStyle = '#f2f8fc8c'; c.stroke(lip);
  }

  // Wind-shaped crests cross tile lines. Their soft lee shadows are static.
  for (let i = 0; i < 226; i++) {
    const z = .28 + hash(i, 111) * (length - .45);
    const x = (hash(i, 112) - .5) * half * 2;
    const w = .20 + hash(i, 113) * .95;
    const d = .09 + hash(i, 114) * .28;
    const a = p(x - w, z), b = p(x + w, z + .10);
    const peak = p(x - w * .24, z + d * 2.2), crest = p(x + w * .48, z + d);
    const toe = p(x + w * .10, z - d);
    const shade = c.createLinearGradient(0, peak.y, 0, toe.y);
    shade.addColorStop(0, '#90afcd00'); shade.addColorStop(.5, '#7698ba45'); shade.addColorStop(1, '#91abc500');
    fill(shade, new Path2D(`M${point(a)} Q${point(peak)} ${point(crest)} T${point(b)}
      Q${point(toe)} ${point(a)}Z`));
    c.strokeStyle = '#f6fbff57'; c.lineWidth = Math.max(.35, a.s * .022);
    c.stroke(new Path2D(`M${point(a)} Q${point(peak)} ${point(crest)}`));
  }
  for (let i = 0; i < 1350; i++) {
    const q = p((hash(i, 132) * 2 - 1) * half, hash(i, 139) * length);
    c.fillStyle = i % 3 ? '#f6fbff58' : '#7e9cba31';
    c.fillRect(q.x, q.y, .045 * q.s, .023 * q.s);
  }
  c.restore();

  // Rasterize only the depletion layer at a small fixed resolution. Precompute
  // where each pixel samples the projected tile grid. The grid itself stays intact.
  const overlay = document.createElement('canvas');
  const ow = overlay.width = 256, oh = overlay.height = 144;
  const oc = overlay.getContext('2d');
  const image = oc.createImageData(ow, oh);
  const pixels = image.data;
  const ids = new Int16Array(ow * oh * 4);
  const weights = new Float32Array(ids.length);
  const visible = [];
  const previous = new Uint8Array(nx * nz).fill(255);
  const quantized = new Uint8Array(nx * nz);
  const left = p(-half, 0).x, span = near.x - left, depth = near.y - far.y;
  const mix = (a, b, t) => a + (b - a) * t;
  const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
  const ease = t => t * t * (3 - 2 * t);
  let row = nz - 1;
  for (let y = 0; y < oh; y++) {
    const py = far.y + (y + .5) * depth / oh;
    while (row > 0 && py > edges[row].left.y) row--;
    const t = (edges[row].left.y - py) / (edges[row].left.y - edges[row + 1].left.y);
    const l = mix(edges[row].left.x, edges[row + 1].left.x, t);
    const r = mix(edges[row].right.x, edges[row + 1].right.x, t);
    for (let x = 0; x < ow; x++) {
      const px = left + (x + .5) * span / ow;
      if (px < l || px > r) continue;
      const k = (y * ow + x) * 4;
      const gx = clamp((px - l) / (r - l) * nx - .5 + .12 * Math.sin(y * .37), 0, nx - 1);
      const gz = clamp(row + t - .5 + .10 * Math.sin(x * .22), 0, nz - 1);
      const i = Math.floor(gx), j = Math.floor(gz);
      const a = ease(gx - i), b = ease(gz - j);
      const next = Math.min(nx - 1, i + 1), farther = Math.min(nz - 1, j + 1) * nx;
      ids.set([j * nx + i, j * nx + next, farther + i, farther + next], k);
      weights.set([(1 - a) * (1 - b), a * (1 - b), (1 - a) * b, a * b], k);
      const grit = hash(x, y) * 15 + 5 * Math.sin(y * .83 + x * .23);
      const haze = (1 - y / oh) * 35;
      pixels[k] = 38 + grit + haze;
      pixels[k + 1] = 40 + grit + haze;
      pixels[k + 2] = 49 + grit + haze * 1.35;
      visible.push(k);
    }
  }

  return {
    draw(ctx, levels) {
      ctx.drawImage(base, -pad, top, width + 2 * pad, height - top + pad);
      let changed = false;
      for (let i = 0; i < levels.length; i++) {
        const loss = clamp(1 - levels[i], 0, 1);
        quantized[i] = Math.round(100 * loss);
        if (quantized[i] !== previous[i]) changed = true;
      }
      if (changed) {
        previous.set(quantized);
        for (const k of visible) {
          const loss = (quantized[ids[k]] * weights[k] + quantized[ids[k + 1]] * weights[k + 1]
            + quantized[ids[k + 2]] * weights[k + 2] + quantized[ids[k + 3]] * weights[k + 3]) / 100;
          const t = clamp((loss - .20) / .80, 0, 1);
          pixels[k + 3] = Math.round(247 * ease(t));
        }
        oc.putImageData(image, 0, 0);
      }
      ctx.save();
      ctx.clip(road);
      ctx.drawImage(overlay, left, far.y, span, depth);
      ctx.restore();
    }
  };
}
