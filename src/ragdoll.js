// Room transformations were intentionally retired; level geometry is fixed.
import { c } from './canvas.js';
import { circlePoly, nearby } from './collision.js';
import { DT, KATANA, PHYS } from './config.js';
import { line } from './draw-shapes.js';
import { TAU, clamp, distance } from './math.js';
import { p, world } from './state.js';

// Articulated death silhouette, simulated in world coordinates with Verlet
// integration and length constraints. Preserves velocity from the hit and
// settles against terrain instead of spawning an explosion.
export const RAGDOLL_GRAVITY = PHYS.gravityRelease * PHYS.gravityCoefficient;

export function initDeathRagdoll(body) {
  const f = body.face || 1;
  const anchors = {
    head: [0, -14],
    neck: [0, -5],
    hip: [0, 5],
    leftElbow: [-8 * f, -3],
    leftHand: [-14 * f, 2],
    rightElbow: [8 * f, -4],
    rightHand: [14 * f, 0],
    leftKnee: [-7 * f, 11],
    leftFoot: [-10 * f, 17],
    rightKnee: [8 * f, 10],
    rightFoot: [12 * f, 17],
  };
  const nodes = {};
  for (const [name, [ox, oy]] of Object.entries(anchors)) {
    const x = body.x + ox,
      y = body.y + oy;
    // All joints inherit the player's existing velocity. A small angular impulse
    // on the limbs lets the body fold naturally instead of falling as a plank.
    const vx = body.vx + (name.includes('Hand') ? f * 24 : name.includes('Foot') ? -f * 18 : 0);
    const vy = body.vy + (name === 'head' ? -8 : 0);
    nodes[name] = { x, y, px: x - vx * DT, py: y - vy * DT, r: name === 'head' ? 5.4 : 2.5 };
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
  body.ragdoll = { nodes, edges: pairs.map(([a, b]) => ({ a, b, length: distance(nodes[a], nodes[b]) })), age: 0 };
}

export function collideRagdollJoint(n) {
  for (let pass = 0; pass < 2; pass++) {
    let collided = false;
    for (const solid of nearby(n.x, n.y)) {
      const hit = circlePoly(n.x, n.y, n.r, solid.poly, solid.bounds);
      if (!hit) continue;
      const normal = hit.normal;
      n.x += normal.x * (hit.depth + 0.04);
      n.y += normal.y * (hit.depth + 0.04);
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

export function updateDeathRagdoll(dt) {
  const r = p?.ragdoll;
  if (!r) return;
  r.age += dt;
  const damping = Math.exp(-0.68 * dt);
  for (const n of Object.values(r.nodes)) {
    const vx = (n.x - n.px) * damping,
      vy = (n.y - n.py) * damping;
    n.px = n.x;
    n.py = n.y;
    n.x += vx;
    n.y += vy + RAGDOLL_GRAVITY * dt * dt;
    n.x = clamp(n.x, 4, world.w - 4);
    n.y = clamp(n.y, 3, world.h - 3);
  }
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
    for (const n of Object.values(r.nodes)) collideRagdollJoint(n);
  }
}

export function drawDeathRagdoll() {
  const r = p?.ragdoll;
  if (!r) return;
  const q = r.nodes;
  c.save();
  c.lineCap = 'round';
  c.lineJoin = 'round';
  const limb = (a, b, w) => line(q[a].x, q[a].y, q[b].x, q[b].y, w, '#070708');
  // Draw the body beneath the arms so the collapsed pose remains readable.
  limb('neck', 'hip', 5.4);
  for (const [a, b] of [
    ['hip', 'leftKnee'],
    ['leftKnee', 'leftFoot'],
    ['hip', 'rightKnee'],
    ['rightKnee', 'rightFoot'],
    ['neck', 'leftElbow'],
    ['leftElbow', 'leftHand'],
    ['neck', 'rightElbow'],
    ['rightElbow', 'rightHand'],
  ])
    limb(a, b, 3.1);
  c.fillStyle = '#050506';
  c.beginPath();
  c.arc(q.head.x, q.head.y, 5.4, 0, TAU);
  c.fill();
  // The katana falls with the wrist, retaining the shared normal blade length.
  if (!p.swordLost) {
    const hand = q.rightHand,
      elbow = q.rightElbow;
    const dx = hand.x - elbow.x,
      dy = hand.y - elbow.y,
      mag = Math.hypot(dx, dy) || 1;
    line(
      hand.x,
      hand.y,
      hand.x + (dx / mag) * KATANA.playerLength,
      hand.y + (dy / mag) * KATANA.playerLength,
      2.4,
      '#050506',
    );
  }
  c.restore();
}
