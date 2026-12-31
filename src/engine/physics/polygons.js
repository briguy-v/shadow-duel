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
