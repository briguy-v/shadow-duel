// Smooth ground. Tiles make steps; a form is a line drawn across them: a hill, a bowl, a
// quarter pipe, an arch, a rope bridge. Each is cut into thin convex slices for the
// collision code and kept as one outline for drawing. All measures are in tiles.
//
//   ['ramp',  c0, r0, c1, r1, base]        a straight slope, solid down to `base`
//   ['hill',  c, r, w, h, base]            a round rise of height h above row r
//   ['bowl',  c, r, w, d, base]            a round dip of depth d below row r
//   ['wave',  c, r, w, h, n, base]         n rises in a row
//   ['pipe',  c, r, w, h, side, base]      a quarter pipe curling up to a wall on `side`
//   ['arch',  c, r, w, h, top]             a vault cut under a roof that starts at `top`
//   ['disc',  c, r, radius, turn]          a round stone; `turn` in radians a second spins it
//   ['beam',  c0, r0, c1, r1, thick]       a leaning slab
//   ['rail',  c0, r0, c1, r1, sag]         a hanging bridge you can come up through
const STEP = 0.7; // tiles between samples along a curve
const samples = (w) => Math.max(6, Math.ceil(w / STEP));
const along = (n, fn) => Array.from({ length: n + 1 }, (_, i) => fn(i / n));

const LINES = {
  ramp: ([c0, r0, c1, r1, base]) => ({ base, line: along(1, (u) => [c0 + (c1 - c0) * u, r0 + (r1 - r0) * u]) }),
  // Hills and waves leave the ground and return to it level.
  hill: ([c, r, w, h, base]) => ({
    base,
    line: along(samples(w), (u) => [c + w * u, r - (h * (1 - Math.cos(u * Math.PI * 2))) / 2]),
  }),
  wave: ([c, r, w, h, n, base]) => ({
    base,
    line: along(samples(w), (u) => [c + w * u, r - (h * (1 - Math.cos(u * Math.PI * 2 * n))) / 2]),
  }),
  bowl: ([c, r, w, d, base]) => ({ base, line: arc(c, r, w, d) }),
  pipe: ([c, r, w, h, side, base]) => ({
    base,
    line: along(samples(w + h), (u) => {
      const a = (side > 0 ? u : 1 - u) * 1.48,
        x = Math.sin(a) / Math.sin(1.48);
      return [side > 0 ? c + w * x : c + w - w * x, r - (h * (1 - Math.cos(a))) / (1 - Math.cos(1.48))];
    }),
  }),
  arch: ([c, r, w, h, top]) => ({ base: top, line: arc(c, r, w, -h) }),
};
// Part of a circle through both ends, d tiles deep in the middle.
function arc(c, r, w, d) {
  const deep = Math.abs(d),
    R = (w * w) / (8 * deep) + deep / 2,
    half = Math.asin(Math.min(1, w / 2 / R)),
    sign = Math.sign(d);
  return along(samples(w), (u) => {
    const a = (u * 2 - 1) * half;
    return [c + w / 2 + Math.sin(a) * R, r + sign * (Math.cos(a) * R - (R - deep))];
  });
}

export function addForms(level, forms = [], offset = 0, T = 20) {
  const at = ([c, r]) => ({ x: offset + c * T, y: r * T });
  level.looks = [];
  for (const [kind, ...n] of forms) {
    if (kind === 'disc') {
      const [c, r, radius, turn = 0] = n,
        { x, y } = at([c, r]),
        R = radius * T,
        sides = Math.max(20, Math.round(R / 5)),
        poly = Array.from({ length: sides }, (_, i) => {
          const a = (i / sides) * Math.PI * 2;
          return { x: x + Math.cos(a) * R, y: y + Math.sin(a) * R };
        });
      level.solids.push({ poly, smooth: true, turn, hub: { x, y }, look: true });
      level.looks.push({ disc: { x, y, R }, turn });
    } else if (kind === 'beam') {
      const [c0, r0, c1, r1, thick = 1] = n,
        a = at([c0, r0]),
        b = at([c1, r1]),
        len = Math.hypot(b.x - a.x, b.y - a.y),
        ox = (-(b.y - a.y) / len) * thick * T,
        oy = ((b.x - a.x) / len) * thick * T,
        poly = [a, b, { x: b.x + ox, y: b.y + oy }, { x: a.x + ox, y: a.y + oy }];
      level.solids.push({ poly, smooth: true, look: true });
      level.looks.push({ outline: poly, lit: [a, b] });
    } else if (kind === 'rail') {
      const [c0, r0, c1, r1, sag = 2] = n,
        rail = level.oneways.length + 1,
        pts = along(samples(c1 - c0), (u) => at([c0 + (c1 - c0) * u, r0 + (r1 - r0) * u + sag * 4 * u * (1 - u)]));
      for (let i = 0; i + 1 < pts.length; i++) {
        const a = pts[i],
          b = pts[i + 1],
          len = Math.hypot(b.x - a.x, b.y - a.y),
          front = { x: (b.y - a.y) / len, y: -(b.x - a.x) / len };
        level.oneways.push({
          poly: [a, b, { x: b.x - front.x * 6, y: b.y - front.y * 6 }, { x: a.x - front.x * 6, y: a.y - front.y * 6 }],
          front,
          rail,
        });
      }
      level.looks.push({ rail: pts });
    } else {
      const { line, base } = LINES[kind](n),
        pts = line.map(at),
        y = base * T;
      for (let i = 0; i + 1 < pts.length; i++) {
        const a = pts[i],
          b = pts[i + 1],
          flat = Math.abs(a.y - y) < 0.5 && Math.abs(b.y - y) < 0.5;
        if (flat || b.x - a.x < 0.01) continue;
        const poly = [a, b, { x: b.x, y }, { x: a.x, y }].filter(
          (v, k, all) => Math.hypot(v.x - all[(k + 1) % all.length].x, v.y - all[(k + 1) % all.length].y) > 0.01,
        );
        level.solids.push({ poly, smooth: true, look: true });
      }
      level.looks.push({
        outline: [...pts, { x: pts[pts.length - 1].x, y }, { x: pts[0].x, y }],
        ...(kind !== 'arch' && { lit: pts }),
      });
    }
  }
}
