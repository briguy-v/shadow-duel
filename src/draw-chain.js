import { c } from './canvas.js';
import { pointInSolid } from './collision.js';
import { drawKama } from './draw-arms.js';
import { line } from './draw-shapes.js';
import { TAU, clamp, lerp } from './math.js';
import { game } from './state.js';

// A chain that behaves like one: a string of heavy links with a heavier blade on the end.
// The fight decides where the blade is while it is cutting; between cuts it is only a
// weight on a chain, and swings, drags and wraps up on its own. This is all for show, so it
// keeps its own state and clock and nothing in the game reads it.
const LINKS = 11,
  GRAVITY = 1500,
  STEP = 1 / 120;
const chains = new WeakMap();
const make = (hand) => ({
  links: Array.from({ length: LINKS }, () => ({ x: hand.x, y: hand.y, px: hand.x, py: hand.y })),
  long: 24,
  spin: 0,
  trail: [],
});

function settle(q, hand, tip, wound, face) {
  const { links } = q,
    head = links[LINKS - 1];
  for (let i = 1; i < LINKS; i++) {
    const v = links[i],
      drag = i === LINKS - 1 ? 0.988 : 0.965, // the blade keeps what it has
      dx = (v.x - v.px) * drag,
      dy = (v.y - v.py) * drag;
    v.px = v.x;
    v.py = v.y;
    v.x += clamp(dx, -14, 14);
    v.y += clamp(dy, -14, 14) + GRAVITY * STEP * STEP;
  }
  if (wound > 0) {
    // Held back: he pays it out as it comes up to speed overhead.
    q.spin += STEP * (9 + 17 * wound);
    const r = 16 + 26 * wound,
      to = { x: hand.x + Math.cos(q.spin) * r * face, y: hand.y - 14 + Math.sin(q.spin) * r * 0.34 };
    head.x += (to.x - head.x) * 0.35;
    head.y += (to.y - head.y) * 0.35;
  }
  const gap = q.long / (LINKS - 1);
  for (let pass = 0; pass < 9; pass++) {
    links[0].x = hand.x;
    links[0].y = hand.y;
    if (tip) {
      head.x = tip.x;
      head.y = tip.y;
    }
    for (let i = 1; i < LINKS; i++) {
      const a = links[i - 1],
        b = links[i],
        dx = b.x - a.x,
        dy = b.y - a.y,
        far = Math.hypot(dx, dy) || 0.01;
      if (far <= gap) continue; // it can go slack; it cannot stretch
      const fix = (far - gap) / far,
        heavy = i === LINKS - 1 ? 0.14 : 0.5, // the blade pulls the chain, more than the other way about
        mine = i === 1 ? 0 : 1 - heavy;
      a.x += dx * fix * mine;
      a.y += dy * fix * mine;
      b.x -= dx * fix * (i === 1 ? 1 : heavy);
      b.y -= dy * fix * (i === 1 ? 1 : heavy);
    }
  }
  // It lies on floors and against walls.
  for (let i = 1; i < LINKS; i++) {
    const v = links[i];
    if ((tip && i === LINKS - 1) || !pointInSolid(v.x, v.y, 2)) continue;
    // Out the nearest way, keeping most of its slide.
    const out = [0, -1, 1].flatMap((sx) => (sx ? [[sx, 0]] : [[0, -1], [0, 1]])); // prettier-ignore
    for (let r = 2; r <= 26; r += 2) {
      const way = out.find(([ox, oy]) => !pointInSolid(v.x + ox * r, v.y + oy * r, 2));
      if (!way) continue;
      const slide = v.x - v.px;
      v.x += way[0] * r;
      v.y += way[1] * r;
      v.px = way[0] ? v.x : v.x - slide * 0.93;
      v.py = way[1] ? v.y : v.py;
      break;
    }
  }
}

// `stroke` is where a cut puts the blade, or null between cuts; `wound` is 0 to 1.
export function drawLiveChain(a, hand, stroke = null, wound = 0) {
  let q = chains.get(a);
  if (!q || Math.hypot(q.links[0].x - hand.x, q.links[0].y - hand.y) > 160) chains.set(a, (q = make(hand)));
  const cutting = stroke && stroke.phase !== 'recover',
    from = cutting ? stroke.hand : hand,
    tip = cutting ? stroke.tip : null,
    head = q.links[LINKS - 1],
    // Paid out at once, hauled back in slowly.
    want = tip ? Math.hypot(tip.x - from.x, tip.y - from.y) * 1.04 : wound > 0 ? 20 + 22 * wound : 24,
    ticks = game.state === 'playing' || game.replaying ? clamp(Math.round(game.visualDelta / STEP), 1, 5) : 0,
    old = { ...q.links[0] },
    start = { x: head.x, y: head.y };
  for (let i = 1; i <= ticks; i++) {
    const k = i / ticks;
    q.long = want > q.long ? want : q.long + (want - q.long) * 0.09;
    settle(
      q,
      { x: lerp(old.x, from.x, k), y: lerp(old.y, from.y, k) },
      tip && { x: lerp(start.x, tip.x, k), y: lerp(start.y, tip.y, k) },
      cutting ? 0 : wound,
      a.face || 1,
    );
  }
  q.trail.unshift({ x: head.x, y: head.y });
  q.trail.length = Math.min(q.trail.length, 9);
  if (cutting) {
    c.save();
    for (let i = 1; i < q.trail.length; i++) {
      c.globalAlpha = 0.55 * (1 - i / 9);
      line(q.trail[i - 1].x, q.trail[i - 1].y, q.trail[i].x, q.trail[i].y, 6 * (1 - i / 10), '#c9808a');
    }
    c.restore();
  }
  c.save();
  c.lineWidth = 1.7;
  c.strokeStyle = '#4b4753';
  for (let i = 1; i < LINKS; i++) links(q.links[i - 1], q.links[i], i);
  c.restore();
  const before = q.links[LINKS - 3];
  drawKama(head.x, head.y, Math.atan2(head.y - before.y, head.x - before.x), a.face || 1);
}
function links(a, b, i) {
  const gap = Math.hypot(b.x - a.x, b.y - a.y),
    n = Math.max(1, Math.round(gap / 6)),
    lean = Math.atan2(b.y - a.y, b.x - a.x);
  for (let k = 0; k < n; k++) {
    const t = (k + 0.5) / n;
    c.beginPath();
    c.ellipse(lerp(a.x, b.x, t), lerp(a.y, b.y, t), 3, (i + k) % 2 ? 1.9 : 0.9, lean, 0, TAU);
    c.stroke();
  }
}
// Plain rope: the ninja's, the lasso, and the ones that hang in a room. `spare` is the length
// still dangling below whoever is on it.
export function drawCord(points, spare = 0) {
  for (let i = 1; i < points.length; i++) {
    line(points[i - 1].x, points[i - 1].y, points[i].x, points[i].y, 3, '#5f4a35');
    line(points[i - 1].x, points[i - 1].y, points[i].x, points[i].y, 1.4, '#a5845c');
  }
  const end = points.at(-1);
  if (spare > 4) drawCord([end, { x: end.x + Math.sin(game.worldTime * 5) * 3, y: end.y + spare }]);
}
// The same chain, taut, when he hangs from it.
export function drawHeldChain(points) {
  c.save();
  c.lineWidth = 1.5;
  c.strokeStyle = '#5a5662';
  for (let i = 1; i < points.length; i++) links(points[i - 1], points[i], 0);
  c.restore();
}
