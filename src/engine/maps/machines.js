const TAU = Math.PI * 2,
  SIZE = 20; // a tile, for the gate a pull lifts
// The corners of a seesaw's plank at its present lean.
export const plank = (m) => {
  const cos = Math.cos(m.tilt.angle),
    sin = Math.sin(m.tilt.angle),
    { x, y, half } = m.tilt;
  return [
    [-half, -5],
    [half, -5],
    [half, 5],
    [-half, 5],
  ].map(([u, v]) => ({ x: x + u * cos - v * sin, y: y + u * sin + v * cos }));
};
// Things that move. Each puts itself in the level; what makes it go is the game's business, except that
// a mover carries what stands on it by `delta`. The second point of a thing is `o.end`.
export const MACHINES = {
  // Six flat decks round a hub; the second point is on the rim. It turns the way that point is.
  wheel(l, { x, y }, o) {
    const { end } = o;
    const R = Math.max(50, Math.hypot(end.x - x, end.y - y)),
      turn = (end.x < x ? -1 : 1) * 0.085;
    l.wheels.push({ x, y, R, turn, phase: 0 });
    for (let i = 0; i < 6; i++) {
      const phase = i / 6,
        a = { x: x + Math.cos(phase * TAU) * R - 32, y: y + Math.sin(phase * TAU) * R - 5 };
      l.movers.push({
        poly: [a, { x: a.x + 64, y: a.y }, { x: a.x + 64, y: a.y + 10 }, { x: a.x, y: a.y + 10 }],
        a,
        b: a,
        orbit: { x: x - 32, y: y - 5, R },
        phase,
        speed: turn,
        delta: { x: 0, y: 0 },
      });
    }
  },
  seesaw(l, { x, y }, o) {
    const { end } = o;
    const m = { tilt: { x, y, half: Math.max(50, Math.abs(end.x - x)), angle: 0, spin: 0 }, delta: { x: 0, y: 0 } };
    m.poly = plank(m);
    l.movers.push(m);
  },
  // A platform that goes to the second point and back.
  moving(l, { x, y }, o) {
    const { end } = o;
    const a = { x: x - 10, y: y - 10 },
      b = { x: end.x - 10, y: end.y - 10 };
    l.movers.push({
      poly: [a, { x: a.x + 100, y: a.y }, { x: a.x + 100, y: a.y + 12 }, { x: a.x, y: a.y + 12 }],
      a,
      b,
      phase: 0,
      speed: 0.5,
      delta: { x: 0, y: 0 },
    });
  },
  // Hangs from the first point down to the second.
  rope(l, { x, y }, o) {
    const { end } = o;
    l.hangers.push({ x, y: y - 6, hangs: Math.max(60, end.y - y + 12) });
  },
  // Something for a hook to hold on to, and one that slides along a rail.
  ring(l, { x, y }) {
    l.rings.push({ x, y, r: 9 });
  },
  trolley(l, { x, y }, o) {
    const { end } = o;
    l.rings.push({ x, y, r: 9, from: { x, y }, to: end, k: 0 });
  },
  boulder(l, { x, y }) {
    l.boulders.push({ x, y, vx: 0, vy: 0, r: 24, angle: 0, alive: true, heavy: true });
  },
  // The second point is the top of the gate it lifts.
  pull(l, { x, y }, o) {
    const { end } = o;
    const id = l.rings.length;
    l.rings.push({ x, y, r: 9, home: { x, y }, pulled: 0, gate: id });
    const gx = end.x - SIZE / 2,
      gy = end.y - SIZE / 2,
      h = (o.size || 5) * SIZE;
    l.solids.push({
      poly: [
        { x: gx, y: gy },
        { x: gx + SIZE, y: gy },
        { x: gx + SIZE, y: gy + h },
        { x: gx, y: gy + h },
      ],
      pullGate: id,
    });
  },
};
