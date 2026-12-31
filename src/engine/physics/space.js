import { clamp } from '../core/index.js';
import { circlePoly, polygonInfo } from './polygons.js';

// What is solid, and quickly. A `place` is any object with:
//   w, h      its size
//   solids    [{ poly: [{x, y}, …] }]   convex; anything else on them is yours
// index() must run after solids are added or moved; it leaves its own notes on the place
// (grid, gridW, gridH) and `bounds` on every shape.
export function createSpace({ cell = 80 } = {}) {
  function index(place) {
    const wide = (place.gridW = Math.ceil(place.w / cell)),
      tall = (place.gridH = Math.ceil(place.h / cell));
    place.grid = Array.from({ length: wide * tall }, () => []);
    for (const s of place.solids) {
      const b = (s.bounds = polygonInfo(s.poly)),
        x0 = clamp(Math.floor(b.minX / cell), 0, wide - 1),
        x1 = clamp(Math.floor(b.maxX / cell), 0, wide - 1),
        y0 = clamp(Math.floor(b.minY / cell), 0, tall - 1),
        y1 = clamp(Math.floor(b.maxY / cell), 0, tall - 1);
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) place.grid[y * wide + x].push(s);
    }
  }
  // Every shape in the nine cells round a point.
  function near(place, x, y) {
    const { gridW: wide, gridH: tall } = place,
      cx = clamp(Math.floor(x / cell), 0, wide - 1),
      cy = clamp(Math.floor(y / cell), 0, tall - 1),
      found = new Set();
    for (let yy = Math.max(0, cy - 1); yy <= Math.min(tall - 1, cy + 1); yy++)
      for (let xx = Math.max(0, cx - 1); xx <= Math.min(wide - 1, cx + 1); xx++)
        for (const s of place.grid[yy * wide + xx]) found.add(s);
    return found;
  }
  // Does a circle here touch anything?
  function solidAt(place, x, y, r = 2) {
    for (const s of near(place, x, y)) if (circlePoly(x, y, r, s.poly, s.bounds)) return true;
    return false;
  }
  return { index, near, solidAt };
}

// Pushes a round body out of whatever it is in, and takes away the speed that carried it there.
//   each(hit, shape)  called for every contact; return false to pass through it
// Returns what it stands on and which side a wall is: { ground, normal, wall }.
export function settle(body, shapes, { passes = 3, skin = 0.02, bounce = 0, each } = {}) {
  const rest = { ground: null, normal: null, wall: 0 };
  for (let pass = 0; pass < passes; pass++) {
    let touched = false;
    for (const shape of shapes) {
      const hit = circlePoly(body.x, body.y, body.r, shape.poly, shape.bounds);
      if (!hit || each?.(hit, shape) === false) continue;
      const { normal: n, depth } = hit,
        into = body.vx * n.x + body.vy * n.y;
      touched = true;
      body.x += n.x * (depth + skin);
      body.y += n.y * (depth + skin);
      if (into < 0) {
        body.vx -= into * (1 + bounce) * n.x;
        body.vy -= into * (1 + bounce) * n.y;
      }
      if (n.y < -0.4) Object.assign(rest, { ground: shape, normal: n });
      else if (Math.abs(n.x) > 0.74) rest.wall = n.x > 0 ? -1 : 1;
    }
    if (!touched) break;
  }
  return rest;
}
