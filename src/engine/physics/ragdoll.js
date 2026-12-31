import { clamp, distance } from '../core/index.js';
import { circlePoly } from './polygons.js';

// A body with nobody in it: eleven joints that remember where they were (Verlet), held together by
// rods, and settling against whatever is solid.
// How somebody goes, by what did it.
//   push, up  how hard, and how high      spin   heels over head
//   part      in two, at the waist        float  seconds of not coming down at all
//   limp      seconds of folding slowly, hands to his throat, before he falls
export const DEFAULT_FALLS = {
  cut: { push: 60, up: 40, spin: 2 },
  big: { push: 150, up: 170, spin: 5, part: true },
  spun: { push: 190, up: 210, spin: 14 },
  hand: { push: 230, up: 260, spin: 10 },
  slit: { push: -8, up: 0, spin: 0, limp: 0.75 },
  arrow: { push: 90, up: 30, spin: -4 },
  shot: { push: 130, up: 50, spin: -6 },
  blast: { push: 360, up: 190, spin: -11 },
  mind: { push: 20, up: 62, spin: 2, float: 0.8 },
  bite: { push: 70, up: 60, spin: 4 },
  fall: { push: 0, up: 0, spin: 1 },
};
// The joints, standing at the hip, for somebody about 25 units tall facing right.
//   tick     seconds to a step; joints are moved by how far they went in the last one
//   gravity  () => pull
//   near     (x, y) => shapes a joint might touch
//   size     () => { w, h } of the place
//   hows     the ways to go; the first is used for a name it does not know
export function createRagdolls({ tick, gravity, near, size, hows = DEFAULT_FALLS }) {
  function fall(body, how = 'cut', away = 1) {
    const q = hows[how] || Object.values(hows)[0];
    limp(
      { ...body, vx: body.vx * 0.6 + away * q.push, vy: q.limp ? 0 : Math.max(-60, Math.min(body.vy, 0)) - q.up * 0.7 },
      body,
    );
    const r = body.ragdoll,
      { hip } = r.nodes;
    // A turn is every joint going round the hip.
    for (const n of Object.values(r.nodes)) {
      n.px += (n.y - hip.y) * -q.spin * away * tick;
      n.py += (n.x - hip.x) * q.spin * away * tick;
    }
    if (q.part) {
      r.parted = true;
      r.edges = r.edges.filter((e) => !(e.a === 'neck' && e.b === 'hip'));
      for (const name of ['head', 'neck', 'leftElbow', 'leftHand', 'rightElbow', 'rightHand']) {
        r.nodes[name].px -= away * 95 * tick;
        r.nodes[name].py += 120 * tick;
      }
    }
    Object.assign(r, { how, float: q.float || 0, limp: q.limp || 0 });
    return r;
  }
  function limp(body, owner = body) {
    const f = body.face || 1;
    const anchors = {
      head: [0, -14],
      neck: [0, -5],
      hip: [0, 5],
      leftElbow: [-8 * f, -3],
      leftHand: [-14 * f, 2],
      rightElbow: [8 * f, -4],
      rightHand: [14 * f, 0],
      // Bent, so that his feet are on the floor and not in it.
      leftKnee: [-9 * f, 6],
      leftFoot: [-13 * f, 11],
      rightKnee: [9 * f, 5],
      rightFoot: [14 * f, 11],
    };
    const nodes = {};
    for (const [name, [ox, oy]] of Object.entries(anchors)) {
      const x = body.x + ox,
        y = body.y + oy;
      // All joints inherit the player's existing velocity. A small angular impulse
      // on the limbs lets the body fold naturally instead of falling as a plank.
      const vx = body.vx + (name.includes('Hand') ? f * 24 : name.includes('Foot') ? -f * 18 : 0);
      const vy = body.vy + (name === 'head' ? -8 : 0);
      nodes[name] = { x, y, px: x - vx * tick, py: y - vy * tick, r: name === 'head' ? 5.4 : 2.5 };
    }
    const pairs = [
      ['head', 'neck'],
      ['neck', 'hip'],
      ['neck', 'leftElbow'],
      ['leftElbow', 'leftHand'],
      ['neck', 'rightElbow'],
      ['rightElbow', 'rightHand'],
      ['hip', 'leftKnee'],
      ['leftKnee', 'leftFoot'],
      ['hip', 'rightKnee'],
      ['rightKnee', 'rightFoot'],
    ];
    owner.ragdoll = { nodes, edges: pairs.map(([a, b]) => ({ a, b, length: distance(nodes[a], nodes[b]) })), age: 0 };
  }

  function touch(n) {
    for (let pass = 0; pass < 2; pass++) {
      let collided = false;
      for (const solid of near(n.x, n.y)) {
        const hit = circlePoly(n.x, n.y, n.r, solid.poly, solid.bounds);
        if (!hit) continue;
        const normal = hit.normal;
        // Moved out of the way, not thrown out of it.
        n.x += normal.x * (hit.depth + 0.04);
        n.y += normal.y * (hit.depth + 0.04);
        n.px += normal.x * hit.depth;
        n.py += normal.y * hit.depth;
        const vx = n.x - n.px,
          vy = n.y - n.py;
        const into = vx * normal.x + vy * normal.y;
        if (into < 0) {
          const bounce = 0.04;
          const residualX = (vx - (1 + bounce) * into * normal.x) * 0.72;
          const residualY = (vy - (1 + bounce) * into * normal.y) * 0.72;
          n.px = n.x - residualX;
          n.py = n.y - residualY;
        }
        collided = true;
      }
      if (!collided) break;
    }
  }

  function step(r, dt) {
    if (r.still) return;
    r.age += dt;
    const heavy = r.age < r.float ? 0.03 : r.age < r.limp ? 0.45 : 1;
    const { w, h } = size();
    let moved = 0;
    const damping = Math.exp(-0.68 * dt);
    for (const n of Object.values(r.nodes)) {
      const vx = (n.x - n.px) * damping,
        vy = (n.y - n.py) * damping;
      n.px = n.x;
      n.py = n.y;
      n.x += vx;
      n.y += vy + gravity() * heavy * dt * dt;
      moved = Math.max(moved, Math.abs(vx) + Math.abs(vy));
      n.x = clamp(n.x, 4, w - 4);
      n.y = clamp(n.y, 3, h - 3);
    }
    if (r.age < r.limp) {
      // Hands to where it happened.
      const { neck, leftHand, rightHand } = r.nodes;
      for (const hand of [leftHand, rightHand]) {
        hand.px = hand.x += (neck.x - hand.x) * 0.22;
        hand.py = hand.y += (neck.y - 2 - hand.y) * 0.22;
      }
    }
    if (r.age > 2.5 && moved < 0.05) r.still = true;
    for (let iter = 0; iter < 6; iter++) {
      for (const edge of r.edges) {
        const a = r.nodes[edge.a],
          b = r.nodes[edge.b];
        const dx = b.x - a.x,
          dy = b.y - a.y,
          d = Math.hypot(dx, dy) || 1;
        const delta = ((d - edge.length) / d) * 0.47;
        a.x += dx * delta;
        a.y += dy * delta;
        b.x -= dx * delta;
        b.y -= dy * delta;
      }
      for (const n of Object.values(r.nodes)) touch(n);
    }
  }

  // fall(body, how, away) puts a ragdoll on the body; step(ragdoll, dt) moves it.
  return { fall, limp, step };
}
