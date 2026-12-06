// Storybook painters shared by the village backdrop and the story cutscene. They draw into canvas `c`
// in pixel coordinates; `random` is a seeded generator so the same scene always paints the same way.
export function storyPainters(c, random) {
  const wash = (top, bottom, ...colors) => {
    const g = c.createLinearGradient(0, top, 0, bottom);
    colors.forEach((color, i) => g.addColorStop(i / (colors.length - 1), color));
    return g;
  };
  const shape = (color, points) => {
    c.beginPath();
    points.forEach(([a, b], i) => i ? c.lineTo(a, b) : c.moveTo(a, b));
    c.closePath();
    c.fillStyle = color;
    c.fill();
  };
  const ink = (color, path) => {
    c.fillStyle = color;
    c.fill(new Path2D(path));
  };
  const dot = (a, b, radius, color) => {
    c.beginPath(); c.arc(a, b, radius, 0, Math.PI * 2);
    c.fillStyle = color; c.fill();
  };
  const glow = (a, b, r, color) => {
    const g = c.createRadialGradient(a, b, 0, a, b, r);
    g.addColorStop(0, color); g.addColorStop(1, 'transparent');
    c.fillStyle = g; c.fillRect(a - r, b - r, r * 2, r * 2);
  };
  const shadow = (a, b, w, h, color) => {
    c.save(); c.translate(a, b); c.scale(w, h);
    glow(0, 0, 1, color);
    c.restore();
  };

  function tree(a, b, h, depth, festive = false, breadth = 1) {
    c.save(); c.translate(a, b); c.scale(h * breadth, h);
    const far = depth === 0;
    const lean = (random() - 0.5) * 0.19;
    c.fillStyle = far ? '#314e64' : '#4c4147';
    c.fillRect(-0.025, -0.27, 0.05, 0.27);
    const foliage = far ? '#38536a' : wash(-1, 0, '#426e65', '#234d40', '#142e37');
    const tiers = 6 + Math.floor(random() * 3);
    for (let i = tiers - 1; i >= 0; i--) {
      const t = i / (tiers - 1), base = -0.74 + t * 0.65;
      const stem = lean * -base;
      const l = stem - (0.065 + t * 0.28) * (0.68 + random() * 0.49);
      const r = stem + (0.065 + t * 0.28) * (0.75 + random() * 0.46);
      ink(foliage, `M${stem} ${base - 0.26} Q${stem - 0.02} ${base - 0.12} ${l} ${base - 0.03}
        Q${l - 0.065} ${base + 0.045} ${l + 0.045} ${base + 0.045}
        Q${stem - 0.10} ${base + 0.035} ${stem - 0.045} ${base + 0.005}
        Q${stem - 0.06} ${base + 0.079} ${stem + 0.07} ${base + 0.038}
        Q${r + 0.04} ${base + 0.079} ${r} ${base + 0.005}
        Q${stem + 0.07} ${base - 0.10} ${stem} ${base - 0.26}Z`);
      if (random() > (far ? 0.84 : 0.18)) {
        const tip = random() < 0.62 ? l : r;
        ink(far ? '#708aa0' : wash(base - 0.15, base + 0.04, '#dce9f2', '#779ab1'),
          `M${stem} ${base - 0.20} Q${stem} ${base - 0.12} ${tip} ${base - 0.02}
          Q${tip} ${base + 0.04} ${tip * 0.8 + stem * 0.2} ${base + 0.012}
          Q${stem} ${base - 0.01} ${stem} ${base - 0.20}Z`);
      }
      if (festive && i > 0) {
        const cable = new Path2D(`M${l * 0.78} ${base - 0.017} Q${stem} ${base + 0.07} ${r * 0.82} ${base - 0.035}`);
        c.strokeStyle = '#a97a48'; c.lineWidth = 0.009; c.stroke(cable);
        for (let j = 1; j < 6; j++) {
          const u = j / 6, px = l * 0.78 * (1 - u) + r * 0.82 * u;
          const py = base - 0.02 + 0.043 * Math.sin(u * Math.PI);
          glow(px, py, 0.052, '#ffd08062');
          dot(px, py, 0.011, j % 3 ? '#ffd080' : '#e76462');
        }
        dot(stem + (random() - 0.5) * t * 0.22, base - 0.09, 0.021, '#b92d3b');
      }
    }
    if (festive) {
      const points = Array.from({ length: 10 }, (_, i) => {
        const a = i * Math.PI / 5 - Math.PI / 2, r = i % 2 ? 0.026 : 0.057;
        return [lean * 0.74 + Math.cos(a) * r, -1.01 + Math.sin(a) * r];
      });
      glow(lean * 0.74, -1.01, 0.15, '#ffd08058');
      shape('#ffe2a1', points);
    }
    c.restore();
  }

  function drift(a, b, w, h, color) {
    c.save(); c.translate(a, b); c.scale(w, h);
    ink(color, 'M-1 0 C-.7 .03 -.59 -.58 -.24 -.48 C.01 -.44 .19 -.69 .45 -.43 Q.73 -.18 1 0 C.65 -.10 .42 .22 .06 .19 Q-.54 .04 -1 0Z');
    ink('#e5eff743', 'M-1 0 C-.7 .03 -.59 -.58 -.24 -.48 C.01 -.44 .19 -.69 .45 -.43 Q.58 -.34 .69 -.23 C.27 -.41 .18 -.33 -.04 -.32 Q-.45 -.37 -.63 -.13Z');
    c.restore();
  }

  function cottage(a, b, s, wood, mirror = false, glowX = a, glowY = b) {
    shadow(a, b, s * 0.93, s * 0.17, '#20384e85');
    c.save(); c.translate(a, b); c.scale(mirror ? -s : s, s);
    shape('#463539', [[-0.58, -0.05], [-0.58, -0.55], [-0.22, -0.63], [-0.22, 0]]);
    ink(wash(-0.56, 0, wood, '#523338'), 'M-.22 0 V-.54 L.16 -.89 .55 -.54 V-.03 Q.16 .01 -.22 0Z');
    for (let i = 0; i < 13; i++) {
      const px = -0.2 + i * 0.058;
      c.fillStyle = i % 3 ? '#351e2a55' : '#ffa66c27';
      c.fillRect(px, -0.51 - (0.34 - Math.abs(px - 0.16) * 0.87), 0.012, 0.83 - Math.abs(px - 0.16) * 0.87);
    }
    ink('#43353e', 'M-.58 -.11 L-.22 -.086 .55 -.105 V-.026 Q.14 .022 -.22 0 L-.58 -.05Z');
    for (let i = 0; i < 8; i++) c.fillStyle = '#a0796855', c.fillRect(-0.2 + i * 0.095, -0.062 + (i % 2) * 0.022, 0.052, 0.012);
    ink('#67413e', 'M-.46 -.64 L-.44 -.98 -.32 -.99 -.31 -.69Z');
    ink('#cbdae9', 'M-.46 -.97 Q-.49 -1.04 -.41 -1.04 L-.33 -1.04 Q-.28 -1.03 -.31 -.98Z');
    shadow(-0.45, -1.10, 0.17, 0.07, '#becddd50');
    shadow(-0.56, -1.18, 0.23, 0.06, '#becddd2a');

    ink('#49343c', 'M-.67 -.54 L-.29 -.92 .18 -.94 .64 -.51 .56 -.46 .16 -.83 -.22 -.48Z');
    ink(wash(-0.99, -0.53, '#dce8f3', '#8da8c5', '#b9cfe3'),
      'M-.67 -.56 Q-.58 -.65 -.33 -.94 Q-.28 -.99 -.2 -.982 L.14 -.989 Q.2 -.99 .24 -.94 L.64 -.56 Q.67 -.48 .59 -.50 L.17 -.884 Q.12 -.90 .08 -.84 L-.22 -.54 Q-.25 -.50 -.33 -.521 Q-.40 -.49 -.48 -.53 Q-.58 -.50 -.67 -.54Z');
    ink('#e5eff7', 'M-.233 -.567 Q-.12 -.724 .06 -.894 Q.14 -.973 .21 -.91 Q.37 -.747 .6 -.544 Q.39 -.69 .17 -.879 Q.12 -.90 .08 -.84Z');
    for (let i = 0; i < 7; i++) {
      const px = -0.58 + i * 0.054;
      const h = 0.029 + random() * 0.066;
      shape('#c5d9ea', [[px, -0.54], [px + 0.023, -0.54], [px + 0.01, -0.54 + h]]);
    }

    function windowPane(px, py, w, h) {
      glow(px + w / 2, py + h / 2, 0.195, '#ffc26564');
      c.fillStyle = '#35292f'; c.fillRect(px - 0.017, py - 0.017, w + 0.034, h + 0.034);
      c.fillStyle = wash(py, py + h, '#ffe1a0', '#ffad56'); c.fillRect(px, py, w, h);
      c.fillStyle = '#a4613b'; c.fillRect(px + w / 2 - 0.008, py, 0.016, h); c.fillRect(px, py + h / 2, w, 0.012);
      c.fillStyle = '#d7dce4'; c.fillRect(px - 0.02, py + h + 0.011, w + 0.04, 0.014);
    }
    windowPane(-0.47, -0.41, 0.11, 0.14);
    windowPane(-0.139, -0.39, 0.14, 0.17);
    windowPane(0.33, -0.39, 0.14, 0.17);
    windowPane(0.109, -0.69, 0.10, 0.112);
    ink('#71383d', 'M.086 -.075 V-.277 C.09 -.389 .241 -.387 .244 -.277 V-.075Z');
    dot(0.215, -0.183, 0.013, '#ffd080');
    c.strokeStyle = '#2e6249'; c.lineWidth = 0.021;
    c.beginPath(); c.arc(0.166, -0.267, 0.044, 0, Math.PI * 2); c.stroke();
    dot(0.166, -0.226, 0.016, '#c54c4d');
    c.stroke(new Path2D('M-.238 -.495 Q.16 -.384 .557 -.499'));
    for (let i = 0; i < 10; i++) {
      const u = i / 9, px = -0.235 + 0.79 * u, py = -0.494 + Math.sin(Math.PI * u) * 0.054;
      glow(px, py, 0.056, '#ffc97576');
      dot(px, py, 0.014, i % 4 === 2 ? '#ee8f83' : '#ffd080');
    }
    c.restore();
    shadow(glowX, glowY, s * 0.64, s * 0.11, '#ffc38566');
  }

  function lantern(a, b, s) {
    shadow(a, b, s * 0.85, s * 0.17, '#ffd08063');
    c.save(); c.translate(a, b); c.scale(s, s);
    c.fillStyle = '#394054'; c.fillRect(-0.033, -0.74, 0.066, 0.76);
    glow(0, -0.81, 0.48, '#ffc37870');
    ink('#333345', 'M-.19 -.94 Q0 -1.12 .19 -.94 L.113 -.66 H-.105Z');
    ink('#ffd080', 'M-.13 -.923 H.13 L.075 -.71 H-.069Z');
    ink('#fff0ba', 'M-.076 -.92 H-.014 V-.724 H-.052Z');
    ink('#c7dbe9', 'M-.193 -.94 Q0 -1.135 .19 -.94 Q0 -1.005 -.193 -.94Z');
    c.restore();
  }

  return { wash, shape, ink, dot, glow, shadow, tree, drift, cottage, lantern };
}

// Original Canvas artwork. Coordinates describe a 1000 × 700 composition,
// with the village basin anchored to the far end of the playable slope.
export function paintAlpineScenery(canvas, width, height, dpr, roadEnd, pad) {
  canvas.width = Math.round((width + 2 * pad) * dpr);
  canvas.height = Math.round((height + 2 * pad) * dpr);
  const c = canvas.getContext('2d', { alpha: false });
  c.setTransform(dpr, 0, 0, dpr, pad * dpr, pad * dpr);
  c.fillStyle = '#10182f';
  c.fillRect(-pad, -pad, width + 2 * pad, height + 2 * pad);
  if (!width || !height) return;

  let seed = 38109;
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const x = n => n * width / 1000;
  const y = n => n < 330 ? n * roadEnd / 330 : roadEnd + (n - 330) * (height - roadEnd) / 370;
  const unit = Math.min(height / 700, width / 830);
  const P = storyPainters(c, random);
  const { wash, shape, ink, dot, glow, shadow, tree, drift } = P;
  const cottage = (a, b, size, wood, mirror = false) =>
    P.cottage(x(a), y(b), size * unit, wood, mirror, x(a + (mirror ? -7 : 7)), y(b + 7));
  const lantern = (a, b, h) => P.lantern(x(a), y(b), unit * h);

  c.fillStyle = wash(0, roadEnd, '#10182f', '#1b2d4c', '#4e6982');
  c.fillRect(-pad, -pad, width + 2 * pad, roadEnd + pad + 2);
  glow(x(735), y(76), 120 * unit, '#b4c6de28');
  for (let i = 0; i < 155; i++) {
    dot(x(random() * 1000), y(random() * 205), (0.35 + random()) * unit,
      i % 9 === 0 ? '#f4e4c6bb' : '#d6e6fc54');
  }
  const mx = x(741), my = y(68), mr = 21 * unit;
  glow(mx, my, mr * 2.8, '#ffebba37');
  dot(mx, my, mr, wash(my - mr, my + mr, '#fff3cf', '#ebd9ad', '#d2cfbc'));
  c.save();
  c.beginPath(); c.arc(mx, my, mr, 0, Math.PI * 2); c.clip();
  shadow(mx - mr * 0.25, my + mr * 0.2, mr * 0.44, mr * 0.27, '#b2a59354');
  shadow(mx + mr * 0.47, my - mr * 0.33, mr * 0.34, mr * 0.22, '#aaab9e59');
  c.restore();

  const landscape = (color, path) => {
    c.save();
    c.scale(width / 1000, roadEnd / 330);
    ink(color, path);
    c.restore();
  };

  // Asymmetric summits and long broken snow gullies share the ridge contours.
  landscape('#435774', 'M-70 226 10 175 38 162 79 132 101 135 132 104 150 111 183 146 210 153 263 183 301 164 337 127 354 116 375 122 399 109 420 119 438 142 483 158 529 196 573 163 602 151 656 103 675 107 699 124 722 151 755 160 801 185 844 165 905 118 930 120 954 106 1008 148 1080 148 V334 H-70Z');
  landscape('#647994', 'M38 162 79 132 101 135 132 104 150 111 183 146 210 153 263 183 197 160 173 166 151 137 159 158 141 151 127 123 111 143 91 144 67 153Z M301 164 337 127 354 116 375 122 399 109 420 119 438 142 483 158 433 152 406 132 415 152 397 143 383 124 362 140 364 128 345 140Z M602 151 656 103 675 107 699 124 722 151 755 160 709 151 674 124 682 144 665 135 649 118 626 144 618 140Z M844 165 905 118 930 120 954 106 1008 148 960 129 947 145 945 121 925 136 907 130Z');
  landscape('#293a55', 'M-65 221 11 186 42 179 83 145 104 151 128 172 158 183 193 219 226 209 269 182 285 187 309 168 334 179 354 203 385 214 433 250 478 238 512 212 559 208 597 186 630 193 662 169 687 177 706 195 749 208 776 230 813 204 850 194 889 152 911 160 939 188 971 193 1032 229 1080 217 V441 H-65Z');
  landscape('#8199b3', 'M11 186 42 179 83 145 104 151 128 172 158 183 193 219 155 199 138 196 121 178 125 195 112 188 94 162 83 157 67 177 55 173 43 186Z M226 209 269 182 285 187 309 168 334 179 354 203 385 214 350 209 325 191 320 204 304 182 282 200 279 192 263 197Z M559 208 597 186 630 193 662 169 687 177 706 195 749 208 707 203 681 188 688 203 672 194 658 180 628 206 634 193 608 202 595 196Z M813 204 850 194 889 152 911 160 939 188 971 193 932 197 909 174 915 199 899 183 889 164 874 188 870 179 854 196Z');
  landscape('#3d5370', 'M83 157 95 169 105 195 148 220 167 241 112 221 83 207 59 211 74 192Z M304 182 325 211 357 229 367 246 328 237 291 227 268 231Z M658 181 670 201 697 217 723 242 676 227 655 229 634 247 606 239Z M889 168 906 196 930 213 952 220 973 249 918 226 892 225 859 238Z');
  landscape(wash(y(200), y(335), '#809fb500', '#819cb573'), 'M-60 200 H1060 V340 H-60Z');


  landscape('#3c566d', 'M-60 239 Q60 217 135 226 T273 263 Q389 291 489 270 Q587 255 644 236 T798 228 Q918 244 1060 207 V424 H-60Z');
  for (let i = 0; i < 145; i++) {
    const a = i * 7 + random() * 6;
    const b = 232 + 42 * Math.sin(a * Math.PI / 1000) + 9 * Math.sin(a / 47) + random() * 9;
    tree(x(a), y(b), (12 + random() * 28) * unit, 0, false, 0.64 + random() * 0.48);
  }

  // One continuous snowfield. The roads and their rocks are composited above it.
  c.fillStyle = wash(y(250), height, '#587792', '#8aa7c4', '#6c8cac', '#375673');
  c.fill(new Path2D(`M${-pad} ${y(255)} Q${x(85)} ${y(235)} ${x(190)} ${y(270)}
    T${x(455)} ${y(301)} Q${x(650)} ${y(271)} ${x(758)} ${y(262)}
    T${width + pad} ${y(240)} V${height + pad} H${-pad}Z`));
  for (let i = 0; i < 68; i++) {
    const a = random() * 1060 - 30, b = 262 + random() * 460;
    drift(x(a), y(b), x(12 + random() * 112), unit * (5 + (b - 250) * random() * 0.15),
      i % 4 ? '#a8bed857' : '#2f537547');
  }
  for (let i = 0; i < 1000; i++) {
    const a = random() * width, b = y(309 + random() * 401);
    c.fillStyle = i % 3 ? '#e5eff71e' : '#25486720';
    c.fillRect(a, b, (1 + random() * 3) * unit, unit * 0.7);
  }


  for (const [a, b, h] of [[21, 302, 72], [69, 293, 47], [132, 289, 68], [177, 294, 40],
    [253, 314, 64], [334, 314, 32], [657, 305, 43], [735, 303, 55], [863, 282, 63],
    [906, 281, 57], [970, 296, 84], [997, 312, 59]]) tree(x(a), y(b), h * unit, 1);
  cottage(179, 303, 60, '#79503e', true);
  cottage(814, 297, 65, '#70452e');
  cottage(101, 335, 98, '#8e5240');
  cottage(221, 345, 84, '#834237', true);
  cottage(917, 325, 89, '#70452e', true);
  cottage(786, 353, 105, '#87433a');
  tree(x(304), y(371), 105 * unit, 1, true, 0.9);
  tree(x(685), y(361), 75 * unit, 1, false, 0.92);
  tree(x(947), y(401), 106 * unit, 1, true);

  for (const [a, b, h] of [[246, 359, 25], [130, 366, 34], [350, 343, 18],
    [663, 344, 24], [832, 373, 34], [886, 354, 23], [85, 436, 41], [917, 461, 44]]) lantern(a, b, h);

  // Sparse foreground framing leaves the center clear even as the road widens.
  for (const [a, b, h, breadth] of [[17, 431, 163, 0.96], [114, 442, 95, 0.82],
    [991, 457, 184, 0.98], [864, 446, 68, 0.82], [52, 540, 139, 0.79],
    [962, 581, 157, 0.91], [-19, 635, 219, 1.12], [1011, 656, 223, 1.08]]) {
    shadow(x(a), y(b), h * unit * 0.47, h * unit * 0.09, '#20385391');
    tree(x(a), y(b), h * unit, 1, false, breadth);
    drift(x(a), y(b + 8), h * unit * 0.51, h * unit * 0.12, '#789bb7ae');
  }
}
