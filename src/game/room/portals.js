import { c } from '../core/canvas.js';
import { TAU } from '../core/math.js';
import { game, p, world } from '../core/state.js';
import { line } from '../draw/draw-shapes.js';
import { burst } from '../draw/effects.js';
import { aimWeapon } from '../fight/ranged.js';
import { award } from '../fight/style.js';
import { pointInSolid } from './collision.js';
import { ropeHitSurface } from './rope.js';

// The gate gun: F opens a gate on the wall, floor or ceiling he is aiming at, first
// one, then the other, and from then on moves whichever is older. Anything that goes
// in one comes out of the other at the same speed: him, enemies, arrows, thrown swords.
// Shots that pass through change sides. His blade reaches through as well: see gateViews().
const REACH = 640,
  HALF = 21, // half the length of a gate
  REST = 0.22, // seconds before the same body may pass again
  RELOAD = 0.2;
export const GATE_INKS = ['#2fa7b5', '#e08a2c'];

// ---------------------------------------------------------------- opening one
// A gate needs a flat, solid stretch behind it and open air in front.
function fits(x, y, n) {
  for (const along of [-HALF, -HALF / 2, 0, HALF / 2, HALF]) {
    const px = x - n.y * along,
      py = y + n.x * along;
    if (!pointInSolid(px - n.x * 4, py - n.y * 4, 0.6) || pointInSolid(px + n.x * 7, py + n.y * 7, 1)) return false;
  }
  return true;
}
export function fireGate() {
  if (p.gateWait > game.sceneTime) return;
  p.gateWait = game.sceneTime + RELOAD;
  const aim = aimWeapon();
  if (aim.x) p.face = Math.sign(aim.x);
  const from = { x: p.x, y: p.y - 5 };
  let hit = null;
  for (let t = 8; t < REACH && !hit; t += 2) {
    const x = from.x + aim.x * t,
      y = from.y + aim.y * t;
    if (pointInSolid(x, y, 0.8)) hit = { x, y, t };
  }
  const color = GATE_INKS[world.nextGate];
  if (!hit) return fizzle(from.x + aim.x * REACH * 0.5, from.y + aim.y * REACH * 0.5, color);
  const slant = ropeHitSurface(hit.x - aim.x * 2, hit.y - aim.y * 2),
    n = Math.abs(slant.x) > Math.abs(slant.y) ? { x: Math.sign(slant.x), y: 0 } : { x: 0, y: Math.sign(slant.y) };
  // Settle exactly on the surface, then slide along it a little if the spot is tight.
  let x = hit.x,
    y = hit.y;
  for (let i = 0; i < 14 && pointInSolid(x, y, 0.4); i++) {
    x += n.x * 0.5;
    y += n.y * 0.5;
  }
  world.beam = { a: from, b: { x, y }, t: 0.12, color };
  for (let slide = 0; slide <= 24; slide += 2)
    for (const way of [1, -1]) {
      const spot = { x: x - n.y * slide * way, y: y + n.x * slide * way, n };
      if (!fits(spot.x, spot.y, n)) continue;
      const other = world.portals[1 - world.nextGate];
      if (other && Math.hypot(other.x - spot.x, other.y - spot.y) < HALF * 2 + 4) continue;
      world.portals[world.nextGate] = spot;
      world.nextGate = 1 - world.nextGate;
      burst(spot.x, spot.y, color, 12, 90);
      return;
    }
  fizzle(x, y, '#8f8a99');
}
const fizzle = (x, y, color) => burst(x, y, color, 5, 45);

// ---------------------------------------------------------------- passing through
const dot = (a, b) => a.x * b.x + a.y * b.y;
// Carries a direction from the space in front of gate a to the space in front of gate b.
// Two walls, or a floor and a ceiling, keep up as up and left as left.
function turn(v, a, b) {
  const into = -dot(v, a.n);
  if (Math.abs(a.n.x) === Math.abs(b.n.x)) return a.n.x ? { x: b.n.x * into, y: v.y } : { x: v.x, y: b.n.y * into };
  const side = dot(v, { x: -a.n.y, y: a.n.x });
  return { x: b.n.x * into + b.n.y * side, y: b.n.y * into - b.n.x * side };
}
const pair = () => (world.portals[0] && world.portals[1] ? world.portals : null);
const inFront = (o, g) => {
  const d = { x: o.x - g.x, y: o.y - g.y };
  return { depth: dot(d, g.n), along: dot(d, { x: -g.n.y, y: g.n.x }) };
};
// A walking body. Returns true if it went through. `pull` is how hard it is trying to.
export function passGate(o, pull = null) {
  const gates = pair();
  if (!gates || o.gateRest > game.sceneTime) return false;
  for (const i of [0, 1]) {
    const a = gates[i],
      b = gates[1 - i],
      { depth, along } = inFront(o, a);
    if (depth < -6 || depth > o.r + 3 || Math.abs(along) > HALF - 3) continue;
    // Gravity takes you into a floor; walls and ceilings have to be pushed against.
    const into = -(dot({ x: o.vx, y: o.vy }, a.n) + (pull ? dot(pull, a.n) : 0));
    if (a.n.y > -0.5 && into < 3) continue;
    const v = turn({ x: o.vx, y: o.vy }, a, b),
      out = dot(v, b.n),
      least = b.n.y < -0.5 ? 330 : 130; // enough to clear the rim
    if (out < least) {
      v.x += b.n.x * (least - out);
      v.y += b.n.y * (least - out);
    }
    o.x = b.x + b.n.x * (o.r + 5);
    o.y = b.y + b.n.y * (o.r + 5);
    o.vx = v.x;
    o.vy = v.y;
    o.onGround = false;
    o.gateRest = game.sceneTime + REST;
    if (b.n.x) o.face = b.n.x;
    burst(b.x, b.y, GATE_INKS[1 - i], 9, 80);
    return true;
  }
  return false;
}
export function passPlayer(horizontal) {
  if (!passGate(p, { x: horizontal * 60, y: 0 })) return;
  Object.assign(p, {
    groundObject: null,
    rope: null,
    ropeCast: null,
    coyote: 0,
    jumpActive: false,
    slideT: 0,
    wallGrip: false,
  });
  p.fallApexY = p.y; // a fall ends where a gate begins
  award('GATE STEP', 25);
}
// Something small and fast, judged by where it is about to be.
function passShot(o, dt) {
  const gates = pair();
  if (!gates || o.gateRest > game.sceneTime || !Number.isFinite(o.vx)) return false;
  for (const i of [0, 1]) {
    const a = gates[i],
      b = gates[1 - i],
      { depth, along } = inFront(o, a),
      speed = dot({ x: o.vx, y: o.vy }, a.n);
    if (speed >= 0 || depth < -4 || depth + speed * dt * 2 > 5 || Math.abs(along) > HALF + 3) continue;
    const v = turn({ x: o.vx, y: o.vy }, a, b);
    o.x = o.previousX = o.lastX = b.x + b.n.x * 9;
    o.y = o.previousY = o.lastY = b.y + b.n.y * 9;
    o.vx = v.x;
    o.vy = v.y;
    if ('angle' in o) o.angle = Math.atan2(v.y, v.x);
    o.gateRest = game.sceneTime + 0.08;
    burst(b.x, b.y, GATE_INKS[1 - i], 5, 60);
    return true;
  }
  return false;
}
export function updatePortals(dt, slow) {
  if (world.beam && (world.beam.t -= dt) <= 0) world.beam = null;
  if (!pair()) return;
  for (const o of [...world.thrownSwords, ...world.playerArrows]) if (!o.grounded && !o.stuck) passShot(o, dt);
  for (const o of [...world.bullets, ...world.missiles])
    if (!o.laser && passShot(o, slow)) {
      // Whoever fired it no longer owns it.
      o.deflected = true;
      o.life = Math.max(o.life, 1.6);
    }
  for (const n of world.ninjas) {
    if (!n.alive || n.held || n.leaving > 0 || game.lock?.n === n || !passGate(n)) continue;
    n.move = null;
    n.path = null;
    n.climbTarget = null;
    n.climbing = false;
    n.stun = Math.max(n.stun, 0.4); // it takes a moment to work out which way is up
    if (n.downT > 0 || n.stun > 0.45) award('SHOWN THE DOOR', 90);
  }
  for (const dog of world.dogs) if (dog.alive && !dog.latched) passGate(dog);
}

// ---------------------------------------------------------------- reaching through
// Where `o` would seem to be if a gate were a window: beside him, when it is really
// standing by the other gate. The sword tests these as well as the real thing.
export function gateViews(o) {
  const gates = pair();
  if (!gates) return [];
  const views = [];
  for (const i of [0, 1]) {
    const a = gates[i],
      b = gates[1 - i];
    if (Math.hypot(p.x - a.x, p.y - a.y) > 62 || inFront(p, a).depth < 0) continue;
    const { depth } = inFront(o, b);
    if (depth < -4 || Math.hypot(o.x - b.x, o.y - b.y) > 80) continue;
    const back = turn({ x: o.x - b.x, y: o.y - b.y }, b, a);
    views.push({ x: a.x + back.x, y: a.y + back.y, r: o.r, item: o.item, alive: true });
  }
  return views;
}

// ---------------------------------------------------------------- drawing
export function drawPortals() {
  if (!world.portals) return;
  const t = game.sceneTime,
    open = !!pair();
  c.save();
  world.portals.forEach((g, i) => {
    if (!g) return;
    c.save();
    c.translate(g.x + g.n.x * 2, g.y + g.n.y * 2);
    c.rotate(Math.atan2(g.n.y, g.n.x));
    const ink = GATE_INKS[i],
      breath = 1 + Math.sin(t * 5 + i * 2) * 0.05;
    c.globalAlpha = 0.25;
    c.fillStyle = ink;
    c.beginPath();
    c.ellipse(3, 0, 13, HALF * 1.25 * breath, 0, 0, TAU);
    c.fill();
    c.globalAlpha = 1;
    c.beginPath();
    c.ellipse(0, 0, 6.5, HALF * breath, 0, 0, TAU);
    c.fillStyle = open ? '#17141c' : ink;
    c.fill();
    c.lineWidth = 3;
    c.strokeStyle = ink;
    c.stroke();
    if (open) {
      // Slow rings falling inward.
      const k = (t * 0.9) % 1;
      c.globalAlpha = 0.7 * (1 - k);
      c.lineWidth = 1.4;
      c.beginPath();
      c.ellipse(0, 0, 6 * (1 - k), HALF * (1 - k), 0, 0, TAU);
      c.stroke();
    }
    c.restore();
  });
  if (world.beam) {
    const { a, b, color } = world.beam;
    c.globalAlpha = Math.min(1, world.beam.t * 10);
    line(a.x, a.y, b.x, b.y, 2.4, color);
  }
  c.restore();
}
