// Story-scene art for the opening cutscene. Figures use the same primitives, units and palette as
// mouse-art.js (character-height units, origin at the feet); places use the storybook painters from
// scenery.js. Palette and materials follow ART_DIRECTION.md.
import { paint, line, ellipse, shade, turn } from './mouse-art.js';

const CREAM = '#f7ead5';
const GOLD = ['#fff0ab', '#e8a64c', '#9c512c'];

// The wooden Nutcracker: crimson coat, navy trousers, tall shako, honey-wood face, cream beard.
// `snowball` raises his right paw with a snowball; `alive` adds the glint of a toy that just woke up.
export function drawStoryNutcracker(c, s, t, { snowball = false, alive = false } = {}) {
  c.save(); c.scale(s, s); c.lineCap = 'round'; c.lineJoin = 'round';
  c.translate(0, -Math.sin(t * 1.6) * 0.006);
  const coat = shade(c, -.24, -.9, .24, -.36, '#e0675f', '#b92d3b', '#682a3d');
  const sleeve = shade(c, -.32, -.86, .34, -.45, '#d9584f', '#a5293a', '#5e2638');
  const navy = shade(c, -.16, -.47, .16, -.1, '#5a7bb0', '#33507f', '#1e2f4f');
  const gold = shade(c, -.2, -.95, .2, -.4, ...GOLD);
  const wood = shade(c, -.13, -1.13, .13, -.89, '#f5cfa4', '#d9a273', '#a8704f');
  const beard = shade(c, -.11, -.95, .11, -.77, '#fff4e2', '#efdcc2', '#c9b29b');
  const hat = shade(c, -.14, -1.41, .14, -1.11, '#4a4760', '#2b2838', '#17151f');

  // legs and boots
  for (const side of [-1, 1]) {
    c.save(); c.scale(side, 1);
    paint(c, '#1e2f4f', 'M.032 -.475 L.158 -.475 L.152 -.118 L.036 -.118Z');
    paint(c, navy, 'M.04 -.47 L.15 -.47 L.145 -.12 L.044 -.12Z');
    line(c, '#d8a75a', .014, 'M.137 -.455 L.132 -.14');
    const boot = shade(c, .02, -.15, .2, .02, '#59566c', '#2d2b43', '#1a1a2b');
    paint(c, boot, 'M.03 -.15 L.156 -.15 Q.166 -.06 .196 -.028 Q.205 .012 .158 .016 L.03 .016Z');
    line(c, '#8f8aa580', .012, 'M.05 -.13 Q.06 -.06 .07 -.01');
    c.restore();
  }
  // coat tails, torso, folds and moon-lit edge
  paint(c, '#682a3d', 'M-.21 -.63 Q-.235 -.47 -.258 -.355 Q-.12 -.322 0 -.345 Q.12 -.322 .258 -.355 Q.235 -.47 .21 -.63Z');
  paint(c, coat, 'M-.205 -.62 Q-.226 -.47 -.247 -.366 Q-.12 -.337 0 -.357 Q.12 -.337 .247 -.366 Q.226 -.47 .205 -.62Z');
  paint(c, coat, 'M-.2 -.862 Q-.236 -.75 -.216 -.6 Q-.21 -.5 -.19 -.43 L.19 -.43 Q.21 -.5 .216 -.6 Q.236 -.75 .2 -.862 Q.1 -.902 0 -.897 Q-.1 -.902 -.2 -.862Z');
  paint(c, '#682a3d70', 'M.118 -.85 Q.19 -.66 .168 -.45 L.19 -.43 Q.21 -.5 .216 -.6 Q.236 -.75 .2 -.862Z');
  paint(c, '#f0907e55', 'M-.19 -.84 Q-.222 -.72 -.205 -.56 L-.19 -.56 Q-.2 -.7 -.172 -.83Z');
  // belt, buckle and gold frogging
  paint(c, '#2b2838', 'M-.207 -.535 Q0 -.508 .207 -.535 L.2 -.47 Q0 -.45 -.2 -.47Z');
  paint(c, gold, 'M-.042 -.528 L.042 -.528 L.04 -.468 L-.04 -.468Z');
  paint(c, '#2b2838', 'M-.022 -.512 L.022 -.512 L.021 -.484 L-.021 -.484Z');
  for (const y of [-.805, -.735, -.665, -.595]) {
    line(c, gold, .016, `M-.105 ${y} Q-.055 ${y + .018} -.02 ${y} M.02 ${y} Q.055 ${y + .018} .105 ${y}`);
    ellipse(c, '#ffe3a1', 0, y + .004, .017, .016);
  }
  // left arm hangs; the right one lifts a snowball (or hangs too)
  paint(c, sleeve, 'M-.2 -.852 Q-.292 -.78 -.292 -.62 Q-.292 -.52 -.272 -.472 L-.212 -.482 Q-.222 -.6 -.2 -.7Z');
  line(c, gold, .026, 'M-.288 -.505 L-.214 -.51');
  ellipse(c, CREAM, -.245, -.455, .042, .038);
  if (snowball) {
    paint(c, sleeve, 'M.2 -.852 Q.302 -.81 .335 -.71 Q.358 -.632 .33 -.586 L.272 -.605 Q.272 -.676 .21 -.72Z');
    line(c, gold, .026, 'M.334 -.62 L.27 -.615');
    const snow = c.createRadialGradient(.335, -.695, .01, .345, -.67, .085);
    snow.addColorStop(0, '#ffffff'); snow.addColorStop(.6, '#e5eff7'); snow.addColorStop(1, '#a8bed8');
    ellipse(c, snow, .345, -.672, .078, .076);
    ellipse(c, '#a8bed880', .358, -.645, .05, .022, -.3);
    ellipse(c, CREAM, .31, -.6, .042, .038);
  } else {
    c.save(); c.scale(-1, 1);
    paint(c, sleeve, 'M-.2 -.852 Q-.292 -.78 -.292 -.62 Q-.292 -.52 -.272 -.472 L-.212 -.482 Q-.222 -.6 -.2 -.7Z');
    line(c, gold, .026, 'M-.288 -.505 L-.214 -.51');
    ellipse(c, CREAM, -.245, -.455, .042, .038);
    c.restore();
  }
  // epaulettes with fringe
  for (const side of [-1, 1]) {
    ellipse(c, gold, side * .205, -.856, .07, .034, side * .2);
    for (let i = -2; i <= 2; i++) line(c, '#e8a64c', .01, `M${side * .205 + i * .022} -.84 l${side * .004} .045`);
  }
  // collar, wooden face, white hair, eyes, cheeks, nose, moustache, jaw and beard
  paint(c, gold, 'M-.1 -.897 Q0 -.877 .1 -.897 L.09 -.928 Q0 -.912 -.09 -.928Z');
  paint(c, wood, 'M-.126 -1.132 Q-.136 -1.0 -.12 -.932 Q-.1 -.897 0 -.892 Q.1 -.897 .12 -.932 Q.136 -1.0 .126 -1.132Z');
  line(c, '#a8704f40', .008, 'M-.07 -1.12 Q-.08 -1.04 -.07 -.99 M.08 -1.11 Q.09 -1.05 .08 -1.0');
  for (const side of [-1, 1]) {
    c.save(); c.scale(side, 1);
    paint(c, CREAM, 'M.124 -1.122 Q.168 -1.05 .152 -.968 Q.13 -.99 .12 -1.082Z');
    ellipse(c, '#fcf2db', .045, -1.056, .027, .021);
    ellipse(c, '#261e2a', .048, -1.054, .015, .016);
    ellipse(c, '#fff4de', .043, -1.062, .006, .006);
    line(c, '#3b2630', .012, 'M.018 -1.09 Q.045 -1.1 .075 -1.086');
    ellipse(c, '#e88a7a80', .078, -1.0, .028, .018);
    c.restore();
  }
  if (alive) {
    for (const side of [-1, 1]) {
      const glint = c.createRadialGradient(side * .045, -1.056, .004, side * .045, -1.056, .07);
      glint.addColorStop(0, `rgba(255,224,150,${0.35 + 0.25 * Math.sin(t * 4)})`); glint.addColorStop(1, 'rgba(255,224,150,0)');
      ellipse(c, glint, side * .045, -1.056, .07, .07);
    }
  }
  ellipse(c, '#c8584f', 0, -1.014, .018, .026);
  ellipse(c, '#f09a8a', -.005, -1.024, .006, .008);
  paint(c, '#3b2630', 'M-.062 -.958 L.062 -.958 L.056 -.934 L-.056 -.934Z');
  line(c, CREAM, .008, 'M-.05 -.951 L.05 -.951');
  paint(c, beard, 'M-.112 -.94 Q-.132 -.86 -.072 -.8 Q0 -.758 .072 -.8 Q.132 -.86 .112 -.94 Q.07 -.925 .058 -.934 L-.058 -.934 Q-.07 -.925 -.112 -.94Z');
  line(c, '#c9b29b90', .008, 'M-.05 -.9 Q-.04 -.84 -.02 -.8 M.05 -.9 Q.04 -.84 .02 -.8');
  paint(c, CREAM, 'M0 -.985 Q-.05 -1.0 -.092 -.975 Q-.112 -.953 -.085 -.948 Q-.05 -.97 0 -.964 Q.05 -.97 .085 -.948 Q.112 -.953 .092 -.975 Q.05 -1.0 0 -.985Z');
  // tall shako with gold bands, star and plume
  paint(c, '#17151f', 'M-.152 -1.118 L-.134 -1.405 Q0 -1.436 .134 -1.405 L.152 -1.118 Q0 -1.096 -.152 -1.118Z');
  paint(c, hat, 'M-.142 -1.124 L-.126 -1.396 Q0 -1.424 .126 -1.396 L.142 -1.124 Q0 -1.104 -.142 -1.124Z');
  paint(c, '#ffffff14', 'M-.11 -1.13 L-.098 -1.38 Q-.07 -1.39 -.06 -1.386 L-.072 -1.128Z');
  line(c, gold, .022, 'M-.142 -1.15 Q0 -1.128 .142 -1.15');
  line(c, gold, .016, 'M-.128 -1.386 Q0 -1.41 .128 -1.386');
  const star = Array.from({ length: 10 }, (_, i) => {
    const a = i * Math.PI / 5 - Math.PI / 2, r = i % 2 ? .022 : .048;
    return `${(Math.cos(a) * r).toFixed(3)} ${(-1.27 + Math.sin(a) * r).toFixed(3)}`;
  });
  paint(c, gold, `M${star.join(' L')}Z`);
  paint(c, '#17151f', 'M-.158 -1.12 Q0 -1.078 .158 -1.12 L.136 -1.098 Q0 -1.068 -.136 -1.098Z');
  c.save(); turn(c, 0, -1.42, Math.sin(t * 2.3) * .06);
  paint(c, CREAM, 'M-.032 -1.418 Q-.066 -1.52 .0 -1.565 Q.064 -1.52 .032 -1.418Z');
  paint(c, '#b92d3b', 'M-.018 -1.422 Q-.034 -1.49 .0 -1.515 Q.033 -1.49 .018 -1.422Z');
  c.restore();
  c.restore();
}

// A terricon: a coal spoil heap under a snow mantle with dark gullies. Composition units.
export function paintTerricon(c, P, cx, baseY, halfW, h, near = true) {
  const top = baseY - h, l = cx - halfW, r = cx + halfW;
  const body = new Path2D(`M${l} ${baseY} C${l + halfW * .36} ${baseY - h * .3} ${cx - halfW * .24} ${top + h * .07} ${cx - halfW * .08} ${top + h * .016}
    Q${cx} ${top - h * .012} ${cx + halfW * .09} ${top + h * .022} C${cx + halfW * .26} ${top + h * .09} ${r - halfW * .33} ${baseY - h * .31} ${r} ${baseY}Z`);
  if (!near) {
    c.fillStyle = '#2f405b'; c.fill(body);
    c.save(); c.clip(body);
    c.fillStyle = '#7f97b0'; c.fill(new Path2D(`M${l - 20} ${top - 20} H${r + 20} V${top + h * .32}
      Q${cx + halfW * .4} ${top + h * .26} ${cx + halfW * .2} ${top + h * .36} Q${cx} ${top + h * .3} ${cx - halfW * .15} ${top + h * .4}
      Q${cx - halfW * .4} ${top + h * .3} ${l - 20} ${top + h * .36}Z`));
    c.restore();
    return;
  }
  c.fillStyle = P.wash(top, baseY, '#3a3946', '#24232e', '#15151e'); c.fill(body);
  c.save(); c.clip(body);
  // coal texture: a few lumps catching the moonlight, and snow dusting low on the heap
  for (let i = 0; i < 26; i++) {
    const u = ((i * 0.618) % 1), v = ((i * 0.377) % 1), px = l + u * halfW * 2, py = top + h * (.62 + .36 * v);
    P.dot(px, py, 1.2 + 2.2 * ((i * 0.53) % 1), '#4a4858');
    P.dot(px - 0.8, py - 0.8, 0.8, '#96a4ad55');
  }
  for (let i = 0; i < 7; i++) P.drift(l + halfW * (.25 + .22 * i), baseY - h * (.04 + .05 * (i % 3)), halfW * .1, h * .025, '#a8bed86a');
  // the snow mantle drapes down in soft rounded lobes, with longer tongues in the gullies between ridges
  const pts = Array.from({ length: 15 }, (_, i) => {
    const u = i / 14, x = l + u * halfW * 2;
    return [x, top + h * (.47 + .06 * Math.sin(i * 1.9 + 0.7))];
  });
  let mantle = `M${l - 40} ${top - 40} H${r + 40} V${pts[pts.length - 1][1]} L${pts[pts.length - 1][0]} ${pts[pts.length - 1][1]}`;
  for (let i = pts.length - 1; i > 0; i--) {
    const [x0, y0] = pts[i], [x1, y1] = pts[i - 1];
    const lobe = [3, 6, 10, 12].includes(i) ? h * .2 : h * .07;
    mantle += ` Q${(x0 + x1) / 2} ${Math.max(y0, y1) + lobe} ${x1} ${y1}`;
  }
  mantle += ` L${l - 40} ${pts[0][1]}Z`;
  c.fillStyle = P.wash(top, baseY, '#e5eff7', '#bfd0e2', '#8ea6c0'); c.fill(new Path2D(mantle));
  // coal showing through in tapered, curving gullies
  for (const k of [-.52, -.18, .2, .48]) {
    const gx = cx + k * halfW * .9, len = h * (.26 + .08 * Math.abs(k));
    P.ink('#24232e8c', `M${gx - halfW * .006} ${top + h * .2} C${gx - halfW * .03} ${top + h * .3} ${gx + k * halfW * .05} ${top + h * .2 + len * .7} ${gx + k * halfW * .1} ${top + h * .2 + len}
      C${gx + k * halfW * .04 + halfW * .02} ${top + h * .2 + len * .6} ${gx + halfW * .012} ${top + h * .3} ${gx + halfW * .006} ${top + h * .2}Z`);
  }
  // moonlight on the left flank, shadow on the right
  c.fillStyle = P.wash(top, baseY, '#ffffff38', '#ffffff00');
  c.fill(new Path2D(`M${l} ${baseY} C${l + halfW * .36} ${baseY - h * .3} ${cx - halfW * .24} ${top + h * .07} ${cx - halfW * .08} ${top + h * .016}
    L${cx - halfW * .1} ${top + h * .09} C${cx - halfW * .3} ${top + h * .2} ${l + halfW * .42} ${baseY - h * .3} ${l + halfW * .12} ${baseY}Z`));
  c.fillStyle = P.wash(top, baseY, '#10182f00', '#10182f5c');
  c.fill(new Path2D(`M${cx + halfW * .05} ${top - 10} L${r + 40} ${top - 10} L${r + 40} ${baseY + 10} L${cx + halfW * .15} ${baseY + 10}Z`));
  c.restore();
}

// A mine headframe: steel lattice, hoist wheel, a timber shed with a warm window. Composition units.
export function paintHeadframe(c, P, x, baseY, h) {
  const steel = '#3d4657', lit = '#96a4ad';
  const legs = [[x - h * .2, baseY, x - h * .05, baseY - h], [x + h * .2, baseY, x + h * .05, baseY - h]];
  c.lineCap = 'round';
  for (const [w, col] of [[h * .03, steel], [h * .012, lit]]) {
    c.strokeStyle = col; c.lineWidth = w;
    for (const [a, b, d, e] of legs) { c.beginPath(); c.moveTo(a, b); c.lineTo(d, e); c.stroke(); }
    c.beginPath(); c.moveTo(x + h * .2, baseY); c.lineTo(x + h * .48, baseY); c.lineTo(x + h * .06, baseY - h * .82); c.stroke();
  }
  c.strokeStyle = steel; c.lineWidth = h * .012;
  for (let i = 0; i < 5; i++) {
    const y0 = baseY - h * i / 5, y1 = baseY - h * (i + 1) / 5, w0 = .2 - .15 * i / 5, w1 = .2 - .15 * (i + 1) / 5;
    c.beginPath(); c.moveTo(x - h * w0, y0); c.lineTo(x + h * w1, y1); c.moveTo(x + h * w0, y0); c.lineTo(x - h * w1, y1);
    c.moveTo(x - h * w1, y1); c.lineTo(x + h * w1, y1); c.stroke();
  }
  // hoist wheel
  const wy = baseY - h * 1.04, wr = h * .12;
  c.lineWidth = h * .02; c.strokeStyle = steel; c.beginPath(); c.arc(x, wy, wr, 0, Math.PI * 2); c.stroke();
  c.lineWidth = h * .008; c.strokeStyle = lit; c.beginPath(); c.arc(x, wy, wr * .92, 0, Math.PI * 2); c.stroke();
  for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; c.beginPath(); c.moveTo(x, wy); c.lineTo(x + Math.cos(a) * wr, wy + Math.sin(a) * wr); c.stroke(); }
  c.strokeStyle = '#2a2f3d'; c.lineWidth = h * .006; c.beginPath(); c.moveTo(x + wr, wy); c.lineTo(x + h * .55, baseY - h * .3); c.stroke();
  // warm lamp and a gold star on top
  P.glow(x, wy - wr * 1.6, h * .22, '#ffd08055');
  const star = Array.from({ length: 10 }, (_, i) => { const a = i * Math.PI / 5 - Math.PI / 2, r = (i % 2 ? .03 : .065) * h; return [x + Math.cos(a) * r, wy - wr * 1.6 + Math.sin(a) * r]; });
  P.shape('#ffd080', star);
  // timber shed at the foot, snow on the roof, one lit window
  const sx = x + h * .3, sw = h * .42, sh = h * .24;
  P.shadow(sx + sw / 2, baseY, sw * .7, h * .05, '#20384e85');
  c.fillStyle = P.wash(baseY - sh, baseY, '#79503e', '#523338'); c.fillRect(sx, baseY - sh, sw, sh);
  for (let i = 1; i < 6; i++) { c.fillStyle = '#351e2a55'; c.fillRect(sx + sw * i / 6, baseY - sh, h * .006, sh); }
  P.ink(P.wash(baseY - sh * 1.5, baseY - sh, '#dce8f3', '#8da8c5'), `M${sx - h * .03} ${baseY - sh} L${sx + sw * .5} ${baseY - sh * 1.55} L${sx + sw + h * .03} ${baseY - sh}Z`);
  P.glow(sx + sw * .3, baseY - sh * .55, h * .14, '#ffc26564');
  c.fillStyle = P.wash(baseY - sh * .75, baseY - sh * .35, '#ffe1a0', '#ffad56'); c.fillRect(sx + sw * .2, baseY - sh * .75, sw * .2, sh * .4);
  c.fillStyle = '#a4613b'; c.fillRect(sx + sw * .295, baseY - sh * .75, h * .006, sh * .4);
}

// The inside of an old shaft: timber frames receding into the dark, rails, hanging lamps. Composition units.
export function paintMineTunnel(c, P) {
  const vx = 500, vy = 330;
  c.fillStyle = P.wash(-200, 900, '#24222c', '#18171f', '#0c0c12'); c.fillRect(-2000, -2000, 5000, 5000);
  const frames = Array.from({ length: 7 }, (_, i) => 1 / (1 + .55 * i)).reverse();
  const box = s => ({ l: vx - 390 * s, r: vx + 390 * s, t: vy - 280 * s, b: vy + 330 * s, s });
  // depth glow at the far end (the lamps deep in the shaft)
  P.glow(vx, vy + 10, 160, '#ffb4600f');
  let prev = null;
  for (const s of frames) {
    const f = box(s);
    if (prev) { // rock between this frame and the deeper one: walls, ceiling and floor
      const rock = P.wash(f.t, f.b, '#2e2b36', '#211f29', '#17161e');
      P.shape(rock, [[f.l, f.t], [prev.l, prev.t], [prev.l, prev.b], [f.l, f.b]]);
      P.shape(rock, [[f.r, f.t], [prev.r, prev.t], [prev.r, prev.b], [f.r, f.b]]);
      P.shape('#1a1820', [[f.l, f.t], [f.r, f.t], [prev.r, prev.t], [prev.l, prev.t]]);
      P.shape(P.wash(prev.b, f.b, '#2a2630', '#3a3440'), [[f.l, f.b], [f.r, f.b], [prev.r, prev.b], [prev.l, prev.b]]);
      for (let k = 0; k < 4; k++) { // a few coal seams glinting faintly in the walls
        const u = (k * 37 % 11) / 11, side = k % 2 ? f.l : f.r, px = side + (side === f.l ? 1 : -1) * (14 + u * 30) * s;
        const py = f.t + (f.b - f.t) * (.25 + .5 * ((k * 53 % 17) / 17));
        P.ink('#121119', `M${px - 9 * s} ${py} Q${px} ${py - 3 * s} ${px + 9 * s} ${py + 1 * s} Q${px} ${py + 3 * s} ${px - 9 * s} ${py}Z`);
        P.dot(px - 2 * s, py - 1 * s, 0.9 * s, '#96a4ad38');
      }
    } else {
      P.shape('#0a0a0f', [[f.l, f.t], [f.r, f.t], [f.r, f.b], [f.l, f.b]]);
    }
    prev = f;
  }
  // floor in front of the nearest frame, for tall screens
  { const f = box(frames[frames.length - 1]); P.shape(P.wash(f.b, 900, '#3a3440', '#2a2630'), [[f.l - 400, f.b], [f.r + 400, f.b], [f.r + 900, 1200], [f.l - 900, 1200]]); }
  // rails and sleepers
  for (let i = 0; i < 9; i++) {
    const s = 1 / (1 + .55 * (i * .7)), y = vy + 330 * s, w = 160 * s;
    c.fillStyle = P.wash(y - 6 * s, y + 6 * s, '#8a6146', '#4e3326'); c.fillRect(vx - w, y - 5 * s, w * 2, 11 * s);
  }
  for (const side of [-1, 1]) {
    c.strokeStyle = '#2b2f3c'; c.lineWidth = 9; c.beginPath(); c.moveTo(vx + side * 150, 800); c.lineTo(vx + side * 115 * frames[0], vy + 330 * frames[0]); c.stroke();
    c.strokeStyle = '#96a4ad'; c.lineWidth = 3; c.beginPath(); c.moveTo(vx + side * 150 - side * 2, 796); c.lineTo(vx + side * 115 * frames[0], vy + 330 * frames[0] - 2); c.stroke();
  }
  // timber frames, near ones last so they overlap the far ones
  for (const s of frames) {
    const f = box(s), post = 34 * s, beam = 30 * s;
    for (const px of [f.l, f.r - post]) {
      const grain = c.createLinearGradient(px, 0, px + post, 0); // honey highlight on the lit edge, dark underside
      grain.addColorStop(0, '#d39b69'); grain.addColorStop(.35, '#8a5a3c'); grain.addColorStop(1, '#4b2f25');
      c.fillStyle = grain;
      c.fillRect(px, f.t, post, f.b - f.t);
      c.fillStyle = '#2c1a1688'; c.fillRect(px, f.t + beam, post, 6 * s);
      c.strokeStyle = '#f0c18a3a'; c.lineWidth = Math.max(.6, 1.5 * s);
      c.beginPath(); c.moveTo(px + post * .3, f.t + beam + 10 * s); c.lineTo(px + post * .32, f.b - 8 * s); c.stroke();
    }
    c.fillStyle = P.wash(f.t, f.t + beam, '#d39b69', '#8a5a3c', '#4b2f25'); c.fillRect(f.l - 8 * s, f.t, f.r - f.l + 16 * s, beam);
    c.strokeStyle = '#f0c18a40'; c.lineWidth = Math.max(.6, 1.6 * s);
    c.beginPath(); c.moveTo(f.l, f.t + beam * .4); c.lineTo(f.r, f.t + beam * .45); c.stroke();
  }
  // two hanging miner lamps
  for (const [s, dx] of [[frames[frames.length - 1], -150], [frames[frames.length - 3], 120]]) {
    const f = box(s), lx = vx + dx * s, ly = f.t + 30 * s;
    c.strokeStyle = '#3d4657'; c.lineWidth = 2 * s; c.beginPath(); c.moveTo(lx, f.t + 28 * s); c.lineTo(lx, ly + 34 * s); c.stroke();
    P.glow(lx, ly + 60 * s, 170 * s, '#ffc37845');
    c.save(); c.translate(lx, ly + 80 * s); c.scale(55 * s, 55 * s);
    P.ink('#333345', 'M-.19 -.94 Q0 -1.12 .19 -.94 L.113 -.66 H-.105Z');
    P.ink('#ffd080', 'M-.13 -.923 H.13 L.075 -.71 H-.069Z');
    P.ink('#fff0ba', 'M-.076 -.92 H-.014 V-.724 H-.052Z');
    c.restore();
  }
}
