import { TAU, lerp } from '../core/index.js';

// A person as one flat silhouette, about 25 units tall, standing at (x, y) with his feet 14 below it.
// Good enough for anyone; Timestrike draws its own, who hold things and wear hats.
//   who   { x, y, vx, vy, face, onGround, move, moveT }   move is { windup, active, recover, kick? }
//   look  { ink, edge?, hat?(ctx, [x, y], grow) }
export function createFigure(c, pen) {
  return function figure(who, time, { ink = '#000000', edge = null, hat } = {}) {
    const run = Math.min(1, Math.abs(who.vx) / 160),
      swing = Math.sin(time * 15) * run,
      air = who.onGround ? 0 : 1,
      hip = [0, 5],
      neck = [run * 2.5, -4],
      head = [run * 3.5, -11];
    let front = [neck, [neck[0] + 5, 1 - air * 5], [neck[0] + 9, 1 + swing * 3 - air * 9]],
      back = [neck, [neck[0] - 5, 1 - air * 4], [neck[0] - 7, 4 - swing * 3 - air * 8]],
      lead = [hip, [4 + swing * 5, 9 - air * 2], [3 + swing * 10, 14 - Math.max(0, -swing) * 3 - air * 3]],
      trail = [hip, [-2 - swing * 5, 9], [-4 - swing * 10, 14 - Math.max(0, swing) * 3 - air]];
    const m = who.move;
    if (m) {
      // Out and back: the hand, or the foot, is furthest while the move can hit.
      const t = who.moveT,
        k =
          t < m.windup
            ? -0.3 * (t / m.windup)
            : t < m.windup + m.active
              ? 1
              : 1 - (t - m.windup - m.active) / m.recover,
        reach = (from, to) => [lerp(from[0], to[0], k), lerp(from[1], to[1], k)];
      if (m.kick) lead = [hip, reach([5, 6], [11, 1]), reach([4, 12], [23, -2])];
      else front = [neck, reach([4, 1], [11, -4]), reach([5, -2], [22, -5])];
    }
    c.save();
    c.translate(who.x, who.y - 3.5); // the body is a circle of 10, and he is taller than that
    c.scale(who.face || 1, 1);
    c.lineCap = c.lineJoin = 'round';
    for (const [color, grow] of edge
      ? [
          [edge, 1.3],
          [ink, 0],
        ]
      : [[ink, 0]]) {
      // prettier-ignore
      c.fillStyle = color;
      for (const leg of [trail, lead]) pen.limb(leg, 3.5 + grow * 2, color);
      pen.limb([neck, [(neck[0] + hip[0]) / 2, (neck[1] + hip[1]) / 2], hip], 5.2 + grow * 2, color);
      for (const arm of [back, front]) pen.limb(arm, 3 + grow * 2, color);
      c.beginPath();
      c.arc(head[0], head[1], 5.6 + grow, 0, TAU);
      c.fill();
      hat?.(c, head, grow);
    }
    c.restore();
  };
}
