import { CELL } from './config.js';
import { clamp } from './math.js';
import { buildNavGrid } from './nav.js';
import { world } from './state.js';

export function polygonInfo(poly) {
  const minX = Math.min(...poly.map((v) => v.x)),
    maxX = Math.max(...poly.map((v) => v.x));
  const minY = Math.min(...poly.map((v) => v.y)),
    maxY = Math.max(...poly.map((v) => v.y));
  const center = {
    x: poly.reduce((a, v) => a + v.x, 0) / poly.length,
    y: poly.reduce((a, v) => a + v.y, 0) / poly.length,
  };
  return { minX, maxX, minY, maxY, center };
}

export function rebuildGrid() {
  const wide = (world.gridW = Math.ceil(world.w / CELL)),
    tall = (world.gridH = Math.ceil(world.h / CELL));
  world.grid = Array.from({ length: wide * tall }, () => []);
  for (const s of world.solids) {
    s.bounds = polygonInfo(s.poly);
    let x0 = clamp(Math.floor(s.bounds.minX / CELL), 0, wide - 1),
      x1 = clamp(Math.floor(s.bounds.maxX / CELL), 0, wide - 1);
    let y0 = clamp(Math.floor(s.bounds.minY / CELL), 0, tall - 1),
      y1 = clamp(Math.floor(s.bounds.maxY / CELL), 0, tall - 1);
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) world.grid[y * wide + x].push(s);
  }
  for (const a of [...world.oneways, ...world.crumbles, ...world.springs, ...world.movers])
    a.bounds = polygonInfo(a.poly);
  buildNavGrid();
}

export function nearby(x, y) {
  const { gridW: wide, gridH: tall } = world;
  let cx = clamp(Math.floor(x / CELL), 0, wide - 1),
    cy = clamp(Math.floor(y / CELL), 0, tall - 1),
    found = new Set();
  for (let yy = Math.max(0, cy - 1); yy <= Math.min(tall - 1, cy + 1); yy++)
    for (let xx = Math.max(0, cx - 1); xx <= Math.min(wide - 1, cx + 1); xx++)
      for (let s of world.grid[yy * wide + xx]) found.add(s);
  return found;
}

/* SAT projection: face normals + nearest vertex axis, then minimum penetration projection.
   This supports rectangles and all orientations of triangle slopes and mirrored/rotated rooms. */

export function circlePoly(x, y, r, poly, bounds) {
  // Degenerate collision inputs must not produce a hit with a null normal.
  if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(r) || r <= 0 || !poly || poly.length < 3)
    return null;
  if (bounds && (x + r < bounds.minX || x - r > bounds.maxX || y + r < bounds.minY || y - r > bounds.maxY)) return null;
  let best = Infinity,
    normal = null;
  const axes = [];
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i],
      b = poly[(i + 1) % poly.length],
      dx = b.x - a.x,
      dy = b.y - a.y,
      L = Math.hypot(dx, dy);
    if (L > 0.0001) axes.push({ x: -dy / L, y: dx / L });
  }
  let minDist = Infinity,
    near;
  for (const pt of poly) {
    const d = (pt.x - x) ** 2 + (pt.y - y) ** 2;
    if (d < minDist) {
      minDist = d;
      near = pt;
    }
  }
  if (near && minDist > 0.0001) {
    const len = Math.sqrt(minDist);
    axes.push({ x: (x - near.x) / len, y: (y - near.y) / len });
  }
  const center = bounds?.center || polygonInfo(poly).center;
  for (const axis of axes) {
    let lo = Infinity,
      hi = -Infinity;
    for (const q of poly) {
      const v = q.x * axis.x + q.y * axis.y;
      lo = Math.min(lo, v);
      hi = Math.max(hi, v);
    }
    const proj = x * axis.x + y * axis.y;
    const overlap = Math.min(hi, proj + r) - Math.max(lo, proj - r);
    if (overlap <= 0.001) return null;
    if (overlap < best) {
      best = overlap;
      let sign = (x - center.x) * axis.x + (y - center.y) * axis.y >= 0 ? 1 : -1;
      normal = { x: axis.x * sign, y: axis.y * sign };
    }
  }
  return normal && Number.isFinite(best) ? { depth: best, normal } : null;
}

export function pointInSolid(x, y, r = 2) {
  for (const s of nearby(x, y)) {
    if (circlePoly(x, y, r, s.poly, s.bounds)) return true;
  }
  return false;
}
