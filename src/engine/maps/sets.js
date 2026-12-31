// Set pieces: things you would recognise, each built with a Brush at column x on floor row f.
//   const { w, off, s } = SETS.windmill(brush, x, f)
// w is how wide it is, off how much of that is to the left of x, and s where people can stand in it, as
// [column, row]. A few take more: how wide, how high, or how many.
const R = (g, ...a) => g.rect(...a),
  L = (g, c, r, w) => g.led(c, r, w);
const rail = (g, a, ra, b, rb, sag = 0) => g.form('rail', a, ra, b, rb, sag);
const onRail = (a, ra, b, rb, sag, k) => [
  Math.round(a + (b - a) * k - 0.5),
  Math.floor(ra + (rb - ra) * k + sag * 4 * k * (1 - k) + 0.01) - 1,
];
export const SETS = {
  // Branches to climb, and a crown to stand in.
  tree(g, x, f, h = 16) {
    const t = x + 7,
      s = [[x + 2, f]];
    g.deco('bark', t - 0.7, f - h + 2, 2, h - 1);
    let side = 0;
    for (let r = f - 4; r > f - h + 1; r -= 4) {
      const a = side % 2 ? t + 1 : t - 7,
        b = a + 6;
      rail(g, a, r, b, r - (side % 2 ? 0.8 : -0.8), 0.2);
      s.push([a + 2, r - 2]);
      side++;
    }
    g.deco('leaves', t - 8, f - h - 7, 17, 10);
    rail(g, t - 5, f - h, t + 7, f - h, -1.1);
    s.push([t, f - h - 3]);
    return { w: 16, s };
  },
  // Rooms with a pitched roof on top. Doors at the ground, windows to come in by above.
  house(g, x, f, w = 18, n = 2, sign) {
    const s = [],
      top = f + 1 - n * 6;
    g.deco('wall', x, top, w, n * 6);
    for (let i = 0; i < n; i++) {
      const y = f - i * 6;
      R(g, x, y - 5, 1, 2);
      R(g, x + w - 1, y - 5, 1, 2);
      if (i) R(g, x, y, 1, 1).rect(x + w - 1, y, 1, 1);
      if (i < n - 1) {
        L(g, x + 1, y - 5, w - 2);
      }
      s.push([x + 4 + i * 2, y], [x + w - 6, y]);
      g.deco('window', x + w / 2 - 1, y - 4, 2, 2.4);
    }
    R(g, x, top - 1, w, 1);
    R(g, x + 3, top - 1, 3, 1, '=');
    const p = w / 2;
    g.form('ramp', x - 1, top - 1, x + p, top - 1 - p * 0.45, top - 1).form(
      'ramp',
      x + p,
      top - 1 - p * 0.45,
      x + w + 1,
      top - 1,
      top - 1,
    );
    g.t[top - 1][x + 3] = g.t[top - 1][x + 4] = g.t[top - 1][x + 5] = '#';
    g.deco('roof', x, top - 1 - p * 0.45, w, p * 0.45);
    s.push([Math.round(x + p), Math.floor(top - 2 - p * 0.45)]);
    L(g, x - 5, f - 4, 4);
    L(g, x + w + 1, f - 4, 4);
    if (n > 1) {
      L(g, x - 5, f - 9, 4);
      L(g, x + w + 1, f - 9, 4);
    }
    g.deco('awning', x - 5, f - 4, 4, 0.7).deco('awning', x + w + 1, f - 4, 4, 0.7);
    if (sign) g.deco('sign', x + w / 2 - 4, top - 0.4, 8, 1.5, sign);
    return { w: w + 10, off: 5, s };
  },
  ship(g, x, f, w = 50) {
    const s = [],
      d = f - 5;
    R(g, x + 7, d + 1, w - 14, 5);
    g.form('ramp', x, f + 1, x + 7, d + 1, f + 1).form('ramp', x + w - 7, d + 1, x + w, f + 1, f + 1);
    g.deco('hull', x + 7, d + 1, w - 14, 5);
    R(g, x + 8, d - 5, 1, 1).led(x + 8, d - 4, 10);
    g.deco('wall', x + 9, d - 4, 9, 5).deco('window', x + 12, d - 3, 2, 2);
    s.push([x + 11, d], [x + 12, d - 5]);
    for (const [m, h] of [
      [x + 22, 16],
      [x + 34, 13],
    ]) {
      g.deco('pole', m, d - h, 0.6, h + 1);
      for (let k = 0, y = d - 4; y > d - h + 1; y -= 4.4, k++) {
        rail(g, m - 5 + k * 0.5, Math.round(y), m + 6 - k * 0.5, Math.round(y), 0.35);
        s.push([m - 2, Math.round(y) - 1]);
        if (k < 2) g.deco('sail', m - 4 + k * 0.5, Math.round(y) + 0.6, 9.5 - k, 3.3);
      }
      L(g, m - 2, d - h, 5);
      s.push([m, d - h - 1]);
      g.deco('flag', m + 0.2, d - h - 3, 3, 1.2);
    }
    s.push([x + 20, d], [x + 29, d], [x + 40, d]);
    g.set(x + 38, d, '#');
    g.deco('barrel', x + 38, d - 0.4, 1, 1.4);
    g.deco('sea', x - 2, f - 1.2, w + 4, 2.6);
    return { w, s };
  },
  // Wagons with a way through and a way over.
  train(g, x, f, n = 3) {
    const s = [],
      W = 19;
    for (let i = 0; i < n; i++) {
      const a = x + i * (W + 4);
      R(g, a, f - 1, W, 2)
        .rect(a, f - 9, W, 1)
        .rect(a, f - 8, 1, 3)
        .rect(a + W - 1, f - 8, 1, 3);
      g.deco('wall', a, f - 8, W, 7)
        .deco('window', a + 5, f - 7, 2.4, 2.4)
        .deco('window', a + 11, f - 7, 2.4, 2.4);
      for (const q of [2, 6, 11, 15]) g.deco('wheel', a + q, f - 0.7, 2, 2);
      s.push([a + 4, f - 2], [a + 13, f - 2], [a + 6, f - 10], [a + 15, f - 10]);
      L(g, a + W, f - 4, 4);
      g.set(a + W + 1, f, 'x').set(a + W + 2, f, 'x');
      if (i === 1) R(g, a + 7, f - 11, 4, 2);
    }
    const e = x + n * (W + 4);
    R(g, e, f - 1, 17, 2)
      .rect(e, f - 9, 7, 1)
      .rect(e + 6, f - 5, 11, 4)
      .rect(e + 13, f - 8, 2, 3);
    g.deco('wall', e, f - 8, 6, 7).deco('smoke', e + 14, f - 8.4, 1, 1);
    for (const q of [1, 6, 10, 14]) g.deco('wheel', e + q, f - 0.7, 2, 2);
    s.push([e + 3, f - 2], [e + 3, f - 10], [e + 9, f - 6]);
    return { w: n * (W + 4) + 18, s };
  },
  windmill(g, x, f) {
    const s = [],
      h = 20;
    R(g, x + 4, f - h, 1, h - 4)
      .rect(x + 13, f - h, 1, h - 4)
      .rect(x + 4, f - h, 10, 1);
    g.deco('wall', x + 4, f - h, 10, h + 1)
      .deco('window', x + 8, f - 14, 2, 2.4)
      .deco('window', x + 8, f - 8, 2, 2.4);
    for (let r = f - 4, k = 0; r > f - h + 3; r -= 4, k++) {
      L(g, k % 2 ? x + 5 : x + 8, r, 5);
      s.push([k % 2 ? x + 7 : x + 10, r - 1]);
    }
    L(g, x, f - 4, 4);
    L(g, x, f - 9, 4);
    L(g, x, f - 14, 4);
    L(g, x + 14, f - 7, 3);
    g.set(x + 13, f - 12, '.')
      .set(x + 13, f - 13, '.')
      .set(x + 13, f - 14, '.')
      .set(x + 4, f - 17, '.')
      .set(x + 4, f - 16, '.')
      .set(x + 4, f - 18, '.');
    g.track('wheel', x + 24, f - 13, x + 31, f - 13);
    s.push([x + 8, f - h - 1], [x + 20, f]);
    return { w: 34, s };
  },
  bridge(g, x, f, w = 40, what = 'x') {
    const s = [];
    R(g, x, f - 7, 6, 8).rect(x + w - 6, f - 7, 6, 8);
    L(g, x - 4, f - 3, 4);
    L(g, x + w, f - 3, 4);
    rail(g, x + 6, f - 6, x + w - 6, f - 6, 2);
    g.deco('pole', x + 4, f - 16, 0.7, 10).deco('pole', x + w - 5, f - 16, 0.7, 10);
    if (what === 'l') g.deco('lava', x + 6, f - 1.4, w - 12, 3);
    if (what === 's') g.deco('sea', x + 6, f - 1.4, w - 12, 3);
    for (let c = x + 7; c < x + w - 7; c += 2) g.set(c, f, 'x');
    s.push(
      [x + 2, f - 8],
      [x + w - 3, f - 8],
      onRail(x + 6, f - 6, x + w - 6, f - 6, 2, 0.3),
      onRail(x + 6, f - 6, x + w - 6, f - 6, 2, 0.65),
    );
    L(g, x + w / 2 - 4, f - 14, 8);
    L(g, x + w / 2 - 12, f - 11, 5);
    L(g, x + w / 2 + 7, f - 11, 5);
    s.push([Math.round(x + w / 2), f - 15]);
    return { w: w + 4, off: 4, s };
  },
  pagoda(g, x, f, n = 4) {
    const s = [
        [x + 8, f],
        [x + 20, f],
      ],
      W = 28;
    for (let i = 0; i < n; i++) {
      const w = W - i * 5,
        a = x + (W - w) / 2,
        y = f - 4 - i * 5;
      rail(g, a, y, a + w, y, 1.1);
      g.deco('wall', a + 3.5, y + 0.6, w - 7, 4.4);
      if (i) g.deco('window', a + w / 2 - 1, y + 1.6, 2, 2.2);
      s.push([Math.round(a + w * 0.3), y - 1], [Math.round(a + w * 0.7), y - 1]);
    }
    g.deco('pole', x + W / 2 - 0.3, f - 4 - n * 5, 0.6, 5);
    return { w: W, s };
  },
  castle(g, x, f) {
    const s = [];
    R(g, x, f - 15, 7, 16)
      .rect(x + 29, f - 15, 7, 16)
      .rect(x + 7, f - 9, 22, 10)
      .rect(x + 13, f - 4, 10, 5, '.');
    for (const a of [x, x + 29]) for (const q of [0, 3, 6]) g.rect(a + q, f - 16, 1, 1);
    for (const q of [9, 13, 17, 21, 25]) g.rect(x + q, f - 10, 1, 1);
    R(g, x, f - 4, 7, 5, '.').rect(x + 29, f - 4, 7, 5, '.');
    R(g, x + 7, f - 4, 6, 5, '.').rect(x + 23, f - 4, 6, 5, '.');
    for (const a of [x - 4, x + 36]) for (const r of [f - 4, f - 8, f - 12]) L(g, a, r, 4);
    g.deco('flag', x + 3, f - 20, 4, 1.6, '#3f5fa0').deco('flag', x + 32, f - 20, 4, 1.6);
    g.deco('wall', x, f - 4, 36, 5);
    s.push(
      [x + 4, f - 16],
      [x + 32, f - 16],
      [x + 11, f - 10],
      [x + 19, f - 10],
      [x + 24, f - 10],
      [x + 9, f],
      [x + 18, f],
      [x + 27, f],
    );
    return { w: 44, off: 4, s };
  },
  cave(g, x, f, w = 36) {
    const s = [],
      top = f - 15,
      l = x < 10 ? x - 1 : 3;
    R(g, x - l, 1, w + l + (x + w + 9 > g.cols ? 9 : 3), top - 1);
    g.form('arch', x, top + 4, w, 4, top - 1);
    R(g, x + Math.round(w * 0.3), f - 3, 4, 4).rect(x + Math.round(w * 0.64), f - 5, 4, 6);
    for (const [k, l] of [
      [0.16, 5],
      [0.46, 6],
      [0.8, 5],
    ]) {
      const c = x + Math.round(w * k);
      g.rect(c, top, 2, l - 2).rect(c, top + l - 2, 1, 2);
    }
    L(g, x + 3, f - 5, 6);
    L(g, x + Math.round(w * 0.46), f - 8, 6);
    L(g, x + w - 8, f - 6, 6);
    s.push(
      [x + 5, f - 6],
      [x + Math.round(w * 0.3) + 1, f - 4],
      [x + Math.round(w * 0.46) + 3, f - 9],
      [x + Math.round(w * 0.64) + 1, f - 6],
      [x + w - 5, f - 7],
      [x + Math.round(w * 0.5), f],
      [x + w - 3, f],
    );
    return { w, s };
  },
  // Something very big that died here.
  bones(g, x, f, w = 44) {
    const s = [
      [x + 4, f],
      [x + w - 6, f],
    ];
    for (let i = 0; i < 5; i++)
      g.deco('rib', x + 6 + i * 6.6, f - 10 + Math.abs(i - 2) * 0.9, 5.6, 11 - Math.abs(i - 2) * 0.9);
    rail(g, x + 4, f - 7, x + 34, f - 7, -3.2);
    g.deco('skull', x + 34, f - 7, 10, 8);
    L(g, x + 35, f - 7, 7);
    L(g, x, f - 4, 5);
    for (const k of [0.2, 0.5, 0.8]) s.push(onRail(x + 4, f - 7, x + 34, f - 7, -3.2, k));
    for (const [a, r] of [
      [8, f - 4],
      [20, f - 4],
      [27, f - 3],
    ]) {
      L(g, x + a, r, 4);
      s.push([x + a + 1, r - 1]);
    }
    s.push([x + 38, f - 8]);
    return { w, s };
  },
  ferris(g, x, f) {
    const s = [
      [x + 4, f],
      [x + 24, f],
    ];
    g.track('wheel', x + 15, f - 15, x + 26, f - 15);
    L(g, x - 2, f - 4, 5);
    L(g, x - 2, f - 9, 5);
    L(g, x + 26, f - 6, 5);
    L(g, x + 10, f - 30, 11);
    R(g, x + 12, f - 1, 7, 2);
    s.push([x, f - 10], [x + 28, f - 7], [x + 15, f - 31], [x + 15, f - 2]);
    return { w: 32, s };
  },
  clock(g, x, f, h = 26) {
    const s = [[x + 9, f]];
    R(g, x, f - h, 1, h - 4)
      .rect(x + 19, f - h, 1, h - 4)
      .rect(x, f - h, 7, 1)
      .rect(x + 13, f - h, 7, 1);
    g.deco('wall', x, f - h, 20, h + 1).deco('dial', x + 5.5, f - h - 10, 9, 9);
    let k = 0;
    for (let r = f - 5; r > f - h + 4; r -= 6, k++) {
      const a = k % 2 ? x + 13.5 : x + 6;
      g.form('disc', a, r, 2.6, k % 2 ? -0.7 : 0.7).deco('cog', a - 4, r - 4, 8, 8);
      L(g, k % 2 ? x + 1 : x + 13, r - 2, 6);
      s.push([k % 2 ? x + 3 : x + 15, r - 3]);
    }
    L(g, x + 6, f - h, 8);
    s.push([x + 2, f - h - 1], [x + 17, f - h - 1]);
    for (let r = f - 4; r > f - h; r -= 5) {
      L(g, x - 5, r, 4);
      L(g, x + 21, r, 4);
    }
    return { w: 28, off: 5, s };
  },
  mushrooms(g, x, f) {
    const s = [[x + 15, f]];
    for (const [a, h, w] of [
      [0, 5, 11],
      [12, 10, 12],
      [25, 7, 12],
      [5, 15, 10],
      [22, 17, 12],
    ]) {
      g.deco('mushroom', x + a, f - h - 0.2, w, h + 1.2);
      rail(g, x + a, f - h + 1, x + a + w, f - h + 1, -1.1);
      s.push([Math.round(x + a + w / 2), f - h - 2]);
    }
    return { w: 38, s };
  },
  tent(g, x, f) {
    const s = [],
      w = 40;
    g.deco('tentroof', x - 1, f - 26, w + 2, 13);
    g.deco('pole', x + 1, f - 13, 0.7, 14)
      .deco('pole', x + w - 2, f - 13, 0.7, 14)
      .deco('pole', x + w / 2 - 0.3, f - 26, 0.7, 27);
    rail(g, x - 1, f - 13, x + w / 2, f - 24, 0.8);
    rail(g, x + w / 2, f - 24, x + w + 1, f - 13, 0.8);
    R(g, x, f - 1, 8, 2)
      .rect(x, f - 3, 4, 2)
      .rect(x + w - 8, f - 1, 8, 2)
      .rect(x + w - 4, f - 3, 4, 2);
    L(g, x + 13, f - 5, 14);
    L(g, x + 5, f - 9, 6);
    L(g, x + w - 11, f - 9, 6);
    for (const c of [x + 15, x + 25]) {
      g.led(c - 3, f - 14, 6);
    }
    s.push(
      [x + 5, f - 2],
      [x + w - 6, f - 2],
      [x + 16, f - 6],
      [x + 24, f - 6],
      [x + 7, f - 10],
      [x + w - 8, f - 10],
      [x + 20, f],
      [x + 10, f - 19],
      [x + 30, f - 19],
    );
    return { w: w + 2, off: 1, s };
  },
  // Hot underneath. The stones do not stay.
  lava(g, x, f, w = 34) {
    const s = [];
    R(g, x, f - 4, 5, 5).rect(x + w - 5, f - 4, 5, 5);
    g.deco('lava', x + 5, f - 1.6, w - 10, 3.2);
    for (let c = x + 6; c < x + w - 6; c += 2) g.set(c, f, 'x');
    let k = 0;
    for (let c = x + 7; c < x + w - 9; c += 6, k++) {
      if (k % 2) g.form('disc', c + 1.5, f - 6 - (k % 3), 1.8, 0.5);
      else g.led(c, f - 5 - (k % 3), 3, 'c');
    }
    L(g, x + w / 2 - 4, f - 11, 8);
    s.push([x + 2, f - 5], [x + w - 3, f - 5], [Math.round(x + w / 2), f - 12]);
    return { w, s };
  },
  pond(g, x, f, w) {
    const q = SETS.lava(g, x, f, w);
    for (const d of g.decor) if (d[0] === 'lava') d[0] = 'sea';
    return q;
  },
  beanstalk(g, x, f, h = 30) {
    const s = [[x + 2, f]];
    g.deco('bark', x + 6.4, f - h, 1.2, h + 1);
    let k = 0;
    for (let r = f - 4; r > f - h; r -= 4, k++) {
      const a = k % 2 ? x + 7 : x + 1;
      rail(g, a, r, a + 6, r - (k % 2 ? 0.7 : -0.7), 0.4);
      g.deco('leaves', a + (k % 2 ? 1 : 0), r - 0.6, 5, 1.8);
      if (k % 2) s.push([a + 2, r - 2]);
      else s.push([a + 3, r - 1]);
    }
    g.deco('leaves', x - 2, f - h - 5, 18, 7);
    rail(g, x, f - h, x + 14, f - h, -1);
    s.push([x + 6, f - h - 3]);
    return { w: 16, s };
  },
  clouds(g, x, f, w = 42) {
    const s = [];
    for (const [a, h, l] of [
      [1, 4, 9],
      [12, 8, 9],
      [24, 5, 9],
      [33, 10, 8],
      [4, 14, 9],
      [17, 16, 10],
      [30, 18, 9],
    ]) {
      if (a + l > w) continue;
      rail(g, x + a, f - h, x + a + l, f - h, -0.8);
      s.push([Math.round(x + a + l / 2), f - h - 2]);
    }
    return { w, s };
  },
  station(g, x, f) {
    const s = [];
    for (const [a, r, w, h] of [
      [1, f - 6, 15, 7],
      [21, f - 12, 16, 7],
      [42, f - 6, 14, 7],
    ]) {
      R(g, x + a, r, w, 1).rect(x + a, r + h - 1, w, 1);
      g.deco('wall', x + a, r, w, h)
        .deco('porthole', x + a + 3, r + 1.7, 2, 2)
        .deco('porthole', x + a + w - 5, r + 1.7, 2, 2);
      s.push([x + a + 3, r + h - 2], [x + a + w - 4, r + h - 2], [(x + a + w / 2) | 0, r - 1]);
      if (r < f - 8) g.deco('jet', x + a + 2, r + h, 2, 3).deco('jet', x + a + w - 4, r + h, 2, 3);
    }
    L(g, x + 17, f - 5, 3);
    L(g, x + 17, f - 9, 3);
    L(g, x + 38, f - 5, 3);
    L(g, x + 38, f - 9, 3);
    g.form('disc', x + 29, f - 18, 2.2, 0.4);
    return { w: 57, s: s.map(([c, r]) => [c | 0, r]) };
  },
  library(g, x, f) {
    const s = [[x + 2, f]];
    let k = 0;
    for (let a = x + 4; a < x + 38; a += 9, k++) {
      const h = [8, 13, 10, 15][k % 4];
      R(g, a, f + 1 - h, 4, h - 4);
      R(g, a, f - 3, 4, 4, '.');
      g.deco('wall', a, f - 3, 4, 4);
      s.push([a + 1, f - h], [a + 6, f]);
      L(g, a + 4, f - 4, 5);
      if (h > 9) L(g, a + 4, f - 9, 5);
      s.push([a + 6, f - 5]);
    }
    for (const c of [x + 11, x + 29]) {
      g.led(c - 3, f - 15, 6);
    }
    return { w: 42, s };
  },
  market(g, x, f, n = 3) {
    const s = [];
    for (let i = 0; i < n; i++) {
      const a = x + 1 + i * 13;
      g.deco('awning', a, f - 4.2, 9, 0.9)
        .deco('pole', a, f - 4, 0.4, 5)
        .deco('pole', a + 8.6, f - 4, 0.4, 5);
      L(g, a, f - 4, 9);
      g.set(a + 10, f, '#')
        .set(a + 11, f, '#')
        .set(a + 10, f - 1, '#');
      g.deco('barrel', a + 10, f - 1, 1, 2).deco('barrel', a + 11, f, 1, 1);
      s.push([a + 4, f], [a + 4, f - 5]);
      if (i % 2) (L(g, a + 1, f - 9, 7), s.push([a + 4, f - 10]));
    }
    return { w: n * 13 + 1, s };
  },
  scaffold(g, x, f, h = 20) {
    const s = [[x + 9, f]];
    for (const c of [0, 6, 12, 18]) g.deco('pole', x + c, f - h, 0.5, h + 1);
    let k = 0;
    for (let r = f - 4; r >= f - h; r -= 4, k++) {
      const a = k % 2 ? x + 5 : x;
      L(g, a, r, 14);
      s.push([a + 3, r - 1], [a + 11, r - 1]);
    }
    return { w: 20, s };
  },
  aqueduct(g, x, f, n = 3) {
    const s = [];
    const W = n * 11 + 3;
    R(g, x, f - 10, W, 2);
    for (let i = 0; i <= n; i++) R(g, x + i * 11, f - 8, 3, 9);
    for (let i = 0; i <= n; i++) R(g, x + i * 11, f - 3, 3, 4, '.');
    for (let i = 0; i < n; i++) {
      g.form('arch', x + 3 + i * 11, f - 5, 8, 3, f - 8);
      s.push([x + 7 + i * 11, f], [x + 7 + i * 11, f - 11]);
    }
    for (const a of [x - 4, x + W]) for (const r of [f - 4, f - 8]) L(g, a, r, 4);
    L(g, (x + W / 2 - 4) | 0, f - 15, 9);
    s.push([(x + W / 2) | 0, f - 16]);
    return { w: W + 8, off: 4, s };
  },
  statue(g, x, f) {
    const s = [
      [x + 2, f],
      [x + 16, f],
    ];
    g.deco('statue', x + 2, f - 21, 15, 22);
    R(g, x + 3, f - 1, 13, 2);
    rail(g, x - 1, f - 6, x + 7, f - 6, 0.7);
    rail(g, x + 12, f - 11, x + 20, f - 11, 0.7);
    rail(g, x + 2, f - 15, x + 9, f - 15, 0.4);
    L(g, x + 6, f - 21, 7);
    L(g, x + 15, f - 6, 4);
    s.push([x + 3, f - 7], [x + 16, f - 12], [x + 5, f - 16], [x + 9, f - 22], [x + 9, f - 2]);
    return { w: 20, s };
  },
  graves(g, x, f) {
    const s = [
      [x + 6, f],
      [x + 20, f],
    ];
    for (const [a, h] of [
      [2, 1],
      [9, 2],
      [15, 1],
      [23, 2],
    ])
      g.rect(x + a, f + 1 - h, 2, h);
    g.deco('web', x + 9, f - 7, 4, 4);
    L(g, x + 4, f - 5, 8);
    L(g, x + 15, f - 8, 8);
    s.push([x + 7, f - 6], [x + 18, f - 9]);
    return { w: 27, s };
  },
  // Nothing to stand on, and gold to hang from.
  rings(g, x, f, n = 3) {
    const w = n * 14;
    for (let c = x + 2; c < x + w - 1; c += 2) g.set(c, f, 'x');
    for (let i = 0; i < n; i++) g.set(x + 7 + i * 14, f - 15 - (i % 2) * 2, 'g');
    const s = [];
    for (let i = 1; i < n; i++) {
      R(g, x + i * 14 - 1, f - 5, 3, 6);
      s.push([x + i * 14, f - 6]);
    }
    return { w, s };
  },
  gap(g, x, f, w = 12) {
    for (let c = x + 1; c < x + w - 1; c += 2) g.set(c, f, 'x');
    return { w, s: [] };
  },
  grass(g, x, f, w = 9) {
    g.grass(x, f, w);
    return { w, s: [[(x + w / 2) | 0, f]] };
  },
  wind(g, x, f, h = 26) {
    g.wind(x + 1, f - h, f, 5);
    return { w: 8, s: [] };
  },
  // Four posts, three ropes, and a stool.
  ring(g, x, f, w = 24) {
    R(g, x + 3, f - 2, w, 3);
    R(g, x, f, 3, 1).rect(x + w + 3, f, 3, 1);
    g.deco('pole', x + 3.3, f - 7, 0.6, 5)
      .deco('pole', x + w + 2.1, f - 7, 0.6, 5)
      .deco('ropes', x + 3.6, f - 6.6, w - 1.2, 3.6);
    L(g, x - 1, f - 8, 6);
    L(g, x + w + 1, f - 8, 6);
    L(g, x + w / 2 - 2, f - 12, 10);
    const s = [
      [x + 9, f - 3],
      [x + w - 3, f - 3],
      [x + 1, f - 9],
      [x + w + 3, f - 9],
      [x + ((w / 2) | 0) + 3, f - 13],
      [x + ((w / 2) | 0) + 3, f - 3],
    ];
    return { w: w + 7, off: 1, s };
  },
  // --- the second set
  // A house up a very thick tree, with a porch on each side and a rope ladder's worth of branches.
  treehouse(g, x, f) {
    const s = [
      [x + 3, f],
      [x + 24, f],
    ];
    g.deco('bark', x + 11.5, f - 13, 4, 14);
    rail(g, x + 1, f - 4, x + 9, f - 4, 0.6);
    rail(g, x + 18, f - 6, x + 26, f - 6, 0.6);
    rail(g, x + 2, f - 8.5, x + 10, f - 9, 0.5);
    L(g, x + 17, f - 10, 6);
    s.push([x + 5, f - 5], [x + 22, f - 7], [x + 5, f - 10]);
    L(g, x + 5, f - 13, 18);
    R(g, x + 8, f - 19, 1, 3)
      .rect(x + 19, f - 19, 1, 3)
      .rect(x + 8, f - 19, 12, 1);
    g.deco('wall', x + 8, f - 19, 12, 6).deco('window', x + 13, f - 17, 2, 2.2);
    g.deco('roof', x + 6, f - 22, 16, 3);
    g.deco('leaves', x - 1, f - 29, 30, 9);
    L(g, x + 1, f - 17, 5);
    L(g, x + 22, f - 17, 5);
    s.push([x + 11, f - 14], [x + 16, f - 14], [x + 3, f - 18], [x + 24, f - 18], [x + 13, f - 20]);
    return { w: 29, s };
  },
  // Cut down in steps to a flat floor, and out again the other side.
  quarry(g, x, f) {
    const s = [];
    for (const [i, h] of [
      [0, 12],
      [1, 8],
      [2, 4],
    ]) {
      R(g, x + i * 5, f + 1 - h, 5, h);
      R(g, x + 47 - i * 5, f + 1 - h, 5, h);
      s.push([x + i * 5 + 2, f - h], [x + 49 - i * 5, f - h]);
    }
    R(g, x + 24, f - 2, 4, 3);
    L(g, x - 4, f - 3, 4);
    L(g, x - 4, f - 7, 4);
    L(g, x + 52, f - 3, 4);
    L(g, x + 52, f - 7, 4);
    L(g, x + 20, f - 9, 12);
    g.deco('pole', x + 25.7, f - 20, 0.6, 11).deco('pole', x + 19, f - 20, 14, 0.6);
    s.push([x + 25, f - 3], [x + 18, f], [x + 33, f], [x + 23, f - 10], [x + 29, f - 10]);
    return { w: 60, off: 4, s };
  },
  // Round cells, one on another. Some of them turn.
  hive(g, x, f) {
    const s = [[x + 16, f]];
    const D = [
      [5, 4, 2.6],
      [16, 6, 3],
      [27, 4, 2.6],
      [10, 11.5, 3],
      [22, 12.5, 3],
      [4, 17, 2.4],
      [16, 18.5, 3.2],
      [28, 18, 2.4],
    ];
    D.forEach(([a, h, q], i) => {
      g.form('disc', x + a, f + 1 - h - 0.5, q, ...(i % 3 === 1 ? [i % 2 ? 0.5 : -0.5] : []));
      s.push([(x + a) | 0, Math.floor(f + 1 - h - 0.5 - q) - 1]);
    });
    g.deco('web', x + 12, f - 9, 6, 5);
    return { w: 32, s };
  },
  // A hall of columns with the lights hung low enough to stand on.
  chandelier(g, x, f) {
    const s = [
      [x + 4, f],
      [x + 20, f],
      [x + 37, f],
    ];
    for (const a of [0, 13, 27, 40]) R(g, x + a, f - 22, 2, 18);
    L(g, x - 4, f - 4, 4);
    R(g, x, f - 23, 42, 1);
    g.deco('wall', x, f - 22, 42, 23);
    for (const [a, h] of [
      [7.5, 5],
      [21, 9],
      [34.5, 5],
    ]) {
      g.deco('pole', x + a - 0.2, f - 22, 0.5, 22 - h);
      rail(g, x + a - 4, f - h, x + a + 4, f - h, 0.7);
      s.push([Math.round(x + a), f - h - 1]);
    }
    for (const [a, r] of [
      [2, f - 9],
      [36, f - 9],
      [15, f - 13],
      [23, f - 13],
      [2, f - 17],
      [36, f - 17],
    ]) {
      L(g, x + a, r, 4);
      s.push([x + a + 1, r - 1]);
    }
    g.set(x, f - 19, '.')
      .set(x, f - 20, '.')
      .set(x + 1, f - 19, '.')
      .set(x + 1, f - 20, '.')
      .set(x + 40, f - 19, '.')
      .set(x + 40, f - 20, '.')
      .set(x + 41, f - 19, '.')
      .set(x + 41, f - 20, '.');
    return { w: 46, off: 4, s };
  },
  // Boards on piles, no two at one height, and nothing friendly between them.
  dock(g, x, f, w = 36) {
    const s = [];
    const H = [3, 5, 2, 6, 4, 7, 3, 5];
    let k = 0;
    for (let a = x + 1; a + 5 <= x + w; a += 7, k++) {
      const h = H[k % 8];
      L(g, a, f + 1 - h, 5);
      for (const q of [a + 0.4, a + 4]) g.deco('pole', q, f + 1 - h, 0.6, h);
      s.push([a + 2, f - h]);
      if (k % 2) (L(g, a + 1, f - h - 4, 4), s.push([a + 3, f - h - 5]));
    }
    for (let c = x + 2; c < x + w - 1; c += 2) g.set(c, f, 'x');
    g.deco('sea', x, f - 1.2, w, 2.6);
    return { w, s };
  },
  // Up and round the outside of something solid.
  spiral(g, x, f, h = 26) {
    const s = [
      [x + 3, f],
      [x + 20, f],
    ];
    R(g, x + 9, f - h, 6, h - 3);
    g.deco('wall', x + 9, f - h, 6, h + 1);
    let k = 0;
    for (let r = f - 3; r > f - h; r -= 3.5, k++) {
      const y = Math.round(r);
      if (k % 2) {
        rail(g, x + 15, y, x + 22, y - 1, 0.2);
        s.push([x + 18, y - 2]);
      } else {
        rail(g, x + 2, y - 1, x + 9, y, 0.2);
        s.push([x + 5, y - 2]);
      }
    }
    L(g, x + 6, f - h - 4, 12);
    s.push([x + 11, f - h - 1], [x + 12, f - h - 5]);
    g.deco('flag', x + 12, f - h - 9, 4, 1.5).deco('pole', x + 11.7, f - h - 9, 0.5, 5);
    return { w: 24, s };
  },
  // Seats in rows, both ways, and a stage with a roof on it.
  amphi(g, x, f) {
    const s = [];
    for (let i = 0; i < 5; i++) {
      R(g, x + i * 4, f - 9 + i * 2, 4, 10 - i * 2);
      R(g, x + 54 - i * 4, f - 9 + i * 2, 4, 10 - i * 2);
      if (i < 4) s.push([x + i * 4 + 2, f - 10 + i * 2], [x + 56 - i * 4, f - 10 + i * 2]);
    }
    L(g, x - 4, f - 3, 4);
    L(g, x - 4, f - 6, 4);
    L(g, x + 58, f - 3, 4);
    L(g, x + 58, f - 6, 4);
    R(g, x + 22, f - 1, 14, 2);
    L(g, x + 22, f - 7, 14);
    g.deco('pole', x + 22.5, f - 7, 0.6, 6)
      .deco('pole', x + 35, f - 7, 0.6, 6)
      .deco('awning', x + 21, f - 7.6, 16, 1);
    s.push([x + 25, f - 2], [x + 32, f - 2], [x + 28, f - 8]);
    return { w: 66, off: 4, s };
  },
  // Half a ship, standing on its nose, and the other half where it fell.
  wreck(g, x, f) {
    const s = [[x + 22, f]];
    g.form('beam', x + 2, f - 1, x + 20, f - 11, 1.4).form('beam', x + 27, f - 9, x + 47, f - 2, 1.4);
    g.deco('hull', x + 1, f - 3, 9, 4).deco('hull', x + 38, f - 3, 10, 4);
    L(g, x + 18, f - 14, 8);
    L(g, x + 20, f - 5, 6);
    L(g, x + 22, f - 9, 4);
    g.deco('pole', x + 22, f - 24, 0.7, 20).deco('sail', x + 18, f - 22, 8, 6);
    L(g, x + 14, f - 18, 6);
    s.push([x + 21, f - 15], [x + 22, f - 6], [x + 16, f - 19]);
    s.push([x + 11, f - 9], [x + 37, f - 9]);
    R(g, x + 30, f - 1, 3, 2);
    g.deco('barrel', x + 30, f - 1, 1, 2).deco('barrel', x + 32, f - 1, 1, 2);
    s.push([x + 44, f], [x + 6, f]);
    return { w: 49, s };
  },
  // Three carved posts with wings.
  totem(g, x, f) {
    const s = [
      [x + 8, f],
      [x + 23, f],
    ];
    for (const [a, h] of [
      [2, 14],
      [15, 20],
      [28, 11],
    ]) {
      R(g, x + a, f + 1 - h, 3, h - 4);
      g.deco('statue', x + a - 1, f + 1 - h, 5, h);
      for (let r = f - 3, k = 0; r > f - h + 2; r -= 5, k++) {
        rail(g, x + a - 4, r - 0.6, x + a, r, 0.1);
        rail(g, x + a + 3, r - 2, x + a + 7, r - 2.6, 0.1);
        s.push(k % 2 ? [x + a - 3, r - 2] : [x + a + 5, r - 4]);
      }
      s.push([x + a + 1, f - h]);
    }
    return { w: 36, off: 2, s };
  },
  // Rope walks between masts, one above another, with a way up at each end.
  canopy(g, x, f, w = 40) {
    const s = [
      [x + 6, f],
      [x + w - 6, f],
    ];
    for (const a of [0, w / 2, w])
      g.deco('bark', x + a - 0.7, f - 19, 1.6, 20).deco('leaves', x + a - 6, f - 25, 12, 7);
    rail(g, x, f - 5, x + w / 2, f - 5, 1.6);
    rail(g, x + w / 2, f - 8, x + w, f - 8, 1.6);
    rail(g, x, f - 13, x + w / 2, f - 12, 1.8);
    rail(g, x + w / 2, f - 16, x + w, f - 17, 1.6);
    L(g, x + w / 2 - 2, f - 20, 5);
    L(g, x + w - 5, f - 4, 5);
    L(g, x + w / 2 - 6, f - 9, 4);
    L(g, x + 2, f - 9, 4);
    L(g, x + w - 6, f - 12, 5);
    s.push(
      [(x + w * 0.25) | 0, f - 5],
      [(x + w * 0.75) | 0, f - 8],
      [(x + w * 0.25) | 0, f - 12],
      [(x + w * 0.75) | 0, f - 16],
      [(x + w / 2) | 0, f - 21],
    );
    return { w: w + 1, s };
  },
  // One great staircase, a landing, and a gallery over your head.
  stairs(g, x, f) {
    const s = [[x + 2, f]];
    g.form('ramp', x + 4, f + 1, x + 20, f - 7, f + 1);
    R(g, x + 20, f - 7, 12, 8);
    g.form('ramp', x + 32, f - 7, x + 44, f + 1, f + 1);
    L(g, x + 8, f - 12, 9);
    L(g, x + 35, f - 12, 9);
    L(g, x + 19, f - 16, 14);
    for (const a of [19, 32.4]) g.deco('pole', x + a, f - 16, 0.6, 9);
    g.deco('banner', x + 24, f - 15.8, 4, 6);
    s.push(
      [x + 23, f - 8],
      [x + 29, f - 8],
      [x + 12, f - 13],
      [x + 39, f - 13],
      [x + 22, f - 17],
      [x + 29, f - 17],
      [x + 45, f],
    );
    return { w: 47, s };
  },
  // Straight up the inside, with a lip to rest on every few feet.
  well(g, x, f, h = 28) {
    const s = [[x + 9, f]];
    R(g, x, f - h, 2, h - 4).rect(x + 17, f - h, 2, h - 4);
    g.deco('wall', x + 2, f - h, 15, h + 1);
    let k = 0;
    for (let r = f - 4; r > f - h; r -= 4, k++) {
      const w = k % 3 === 2 ? 7 : 5;
      L(g, k % 2 ? x + 17 - w : x + 2, r, w);
      s.push([k % 2 ? x + 14 : x + 4, r - 1]);
      if (k % 2) L(g, x + 6, r - 1, 3);
    }
    L(g, x - 4, f - h, 4);
    L(g, x + 19, f - h, 4);
    L(g, x + 6, f - h - 3, 7);
    s.push([x + 1, f - h - 1], [x + 17, f - h - 1], [x + 9, f - h - 4]);
    return { w: 27, off: 4, s };
  },
  yard(g, x, f, w = 10) {
    return { w, s: [[(x + w / 2) | 0, f]] };
  },
};
