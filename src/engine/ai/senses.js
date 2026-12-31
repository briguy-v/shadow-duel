import { clamp } from '../core/index.js';

// Eyes. Nobody sees through stone, or out of the back of his head.
//   solid   (x, y, r) => something is there
//   inside  (x, y) => still within the place
//   behind  how far round he sees: the cosine of the widest angle off the way he faces
//   close   nearer than this he notices whichever way he faces
export function createSenses({ solid, inside = () => true, behind = -0.14, close = 52 }) {
  function sees(n, target, range) {
    const dx = target.x - n.x,
      dy = target.y - n.y,
      d = Math.hypot(dx, dy);
    if (d > range || !clear(n, target)) return false;
    if (d < close) return true;
    const face = n.face || 1;
    return (face * dx) / d > behind;
  }

  function clear(from, to) {
    const dx = to.x - from.x,
      dy = to.y - from.y,
      d = Math.hypot(dx, dy);
    const count = Math.ceil(d / 15);
    for (let i = 2; i < count - 1; i++) {
      const t = i / count;
      if (solid(from.x + dx * t, from.y + dy * t, 2)) return false;
    }
    return true;
  }

  // Where a straight line from here ends: at the first wall, or at `range`. It starts a little way
  // off, so that nothing gets in its own light.
  function reach(source, target, range = 660) {
    const dx = target.x - source.x,
      dy = target.y - source.y,
      mag = Math.hypot(dx, dy) || 1;
    const vx = dx / mag,
      vy = dy / mag;
    let prev = { x: source.x + vx * 15, y: source.y + vy * 15 };
    for (let d = 18; d < range; d += 5) {
      const next = { x: source.x + vx * d, y: source.y + vy * d };
      if (!inside(next.x, next.y) || solid(next.x, next.y, 2)) return prev;
      prev = next;
    }
    return prev;
  }
  return { sees, clear, reach };
}
export function pointToSegment(p, a, b) {
  const vx = b.x - a.x,
    vy = b.y - a.y,
    ux = p.x - a.x,
    uy = p.y - a.y;
  const t = clamp((vx * ux + vy * uy) / Math.max(1, vx * vx + vy * vy), 0, 1);
  return Math.hypot(p.x - (a.x + vx * t), p.y - (a.y + vy * t));
}

// Being sure of it takes a moment: `sure` creeps from 0 to 1 while he looks, and back when he does not.
export const suspect = (sure, looking, dt, { gain = 2.05, lose = 0.95 } = {}) =>
  clamp(sure + (looking ? dt * gain : -dt * lose), 0, 1);
