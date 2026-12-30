// Puts wheels, seesaws, boulders, rings and pulls into a room. contraptions.js moves them.
const T = 20,
  TAU = Math.PI * 2;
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
export function placeContraption(l, o, at, end) {
  const { x, y } = at;
  switch (o.kind) {
    case 'wheel': {
      // Six flat decks round a hub; the second point is on the rim. It turns the way that point is.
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
      return true;
    }
    case 'seesaw': {
      const m = { tilt: { x, y, half: Math.max(50, Math.abs(end.x - x)), angle: 0, spin: 0 }, delta: { x: 0, y: 0 } };
      m.poly = plank(m);
      l.movers.push(m);
      return true;
    }
    case 'rope':
      // Hangs from the first point down to the second. Hold ↑ in the air to take hold.
      l.hangers.push({ x, y: y - 6, hangs: Math.max(60, end.y - y + 12) });
      return true;
    case 'seal-paw':
    case 'seal-hand':
    case 'seal-wing': {
      // A plate only a beast, a person or a bat can work, and the gate it opens (its top; `size` tiles tall).
      const id = l.seals.length + 1,
        [gx, gy, tall] = [end.x - T / 2, end.y - T / 2, (o.size || 4) * T],
        poly = [
          { x: gx, y: gy },
          { x: gx + T, y: gy },
          { x: gx + T, y: gy + tall },
          { x: gx, y: gy + tall },
        ];
      l.solids.push({ poly, seal: id });
      l.seals.push({ kind: o.kind, x, y, id, gate: { x: gx + T / 2, y: gy + tall / 2 }, done: false });
      return true;
    }
    case 'bramble': {
      // Between two corners. Only something with fur gets through, or whoever is on its back.
      const [x0, y0, x1, y1] = [x - T / 2, y - T / 2, end.x + T / 2, end.y + T / 2];
      l.solids.push({ poly: [{ x: x0, y: y0 }, { x: x1, y: y0 }, { x: x1, y: y1 }, { x: x0, y: y1 }], bramble: true }); // prettier-ignore
      return true;
    }
    case 'draft':
      // Wind coming up between two corners. It lifts whoever is gliding.
      l.drafts.push({ x: x - 10, y: y - 10, w: end.x - x + 20, h: end.y - y + 20 });
      return true;
    case 'mark':
      // Something to shoot at that will not keep still: it goes from the first point to the second and back.
      l.bowTargets.push({ x, y, hit: false, from: { x, y }, to: end, pace: (o.size || 8) / 10 });
      return true;
    case 'cover':
      // Tall grass between two corners: nobody sees the elf or the ninja in it, until they strike.
      l.covers.push({ x: x - 10, y: y - 10, w: end.x - x + 20, h: end.y - y + 20 });
      return true;
    case 'ring':
      l.rings.push({ x, y, r: 9 });
      return true;
    case 'trolley':
      l.rings.push({ x, y, r: 9, from: { x, y }, to: end, k: 0 });
      return true;
    case 'boulder':
      l.boulders.push({ x, y, vx: 0, vy: 0, r: 24, angle: 0, alive: true, heavy: true });
      return true;
    case 'pull': {
      // The second point is the top of the gate it lifts.
      const id = l.rings.length;
      l.rings.push({ x, y, r: 9, home: { x, y }, pulled: 0, gate: id });
      const gx = end.x - T / 2,
        gy = end.y - T / 2,
        h = (o.size || 5) * T;
      l.solids.push({
        poly: [
          { x: gx, y: gy },
          { x: gx + T, y: gy },
          { x: gx + T, y: gy + h },
          { x: gx, y: gy + h },
        ],
        pullGate: id,
      });
      return true;
    }
  }
  return false;
}
