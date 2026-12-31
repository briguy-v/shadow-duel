// Things in a room that answer back: wheels, seesaws, boulders, rings and pulls.
// Wheels and seesaws are movers, so everybody already knows how to stand on them.
import { plank } from '../../engine/maps/index.js';
import { PHYS } from '../core/config.js';
import { TAU, clamp, distance } from '../core/math.js';
import { die } from '../core/session.js';
import { game, p, world } from '../core/state.js';
import { burst, shake } from '../draw/effects.js';
import { handHits } from '../fight/karate.js';
import { award } from '../fight/style.js';
import { damageArmoredEnemy, slashHits, slashObject } from '../fight/sword.js';
import { circlePoly, nearby, polygonInfo, rebuildGrid } from './collision.js';

const TILT = 0.42; // how far a seesaw leans before it hits its stop
const round = (x, y, r, n = 18) =>
  Array.from({ length: n }, (_, i) => ({ x: x + Math.cos((i / n) * TAU) * r, y: y + Math.sin((i / n) * TAU) * r }));

// ---------------------------------------------------------------- moving
// Wheels turn and seesaws lean here; plain platforms are handled by the caller.
export function moveContraption(m, dt) {
  if (m.orbit) {
    m.phase += dt * m.speed;
    const { x, y, R } = m.orbit,
      to = { x: x + Math.cos(m.phase * TAU) * R - m.a.x, y: y + Math.sin(m.phase * TAU) * R - m.a.y };
    m.delta = { x: to.x - m.offset.x, y: to.y - m.offset.y };
    m.offset = to;
    m.poly = m.refPoly.map((v) => ({ x: v.x + to.x, y: v.y + to.y }));
    m.bounds = polygonInfo(m.poly);
    return true;
  }
  if (!m.tilt) return false;
  const s = m.tilt,
    before = s.angle,
    riders = [];
  if (p.groundObject === m && p.onGround) riders.push([p, 1]);
  for (const n of world.ninjas) if (n.alive && n.onGround && over(m, n)) riders.push([n, n.armored ? 1.7 : 1]);
  for (const b of world.boulders) if (b.alive && over(m, b)) riders.push([b, 3]);
  let turn = -s.angle * 5 - s.spin * 0.9;
  for (const [o, weight] of riders) turn += (clamp((o.x - s.x) / s.half, -1, 1) * weight * 900) / s.half;
  s.spin = clamp(s.spin + turn * dt, -7, 7);
  s.angle += s.spin * dt;
  if (Math.abs(s.angle) >= TILT) {
    // It hits its stop: whoever is on the end that came up keeps going.
    const down = Math.sign(s.angle),
      whip = Math.abs(s.spin);
    s.angle = down * TILT;
    s.spin = -s.spin * 0.12;
    if (whip > 1.5) {
      shake(3);
      for (const [o] of riders) {
        const arm = -down * (o.x - s.x);
        if (arm < 24) continue;
        o.vy = -Math.min(720, whip * arm * 1.5 + 150);
        o.onGround = false;
        if (o === p) {
          p.groundObject = null;
          p.jumpActive = false;
          p.fallApexY = p.y;
        } else if (o.stun !== undefined) o.stun = Math.max(o.stun, 0.9);
      }
    }
  }
  const step = s.angle - before;
  // Where the plank under his own feet went.
  const dx = p.x - s.x,
    dy = p.y - s.y;
  m.delta = { x: -dy * step, y: dx * step };
  m.poly = plank(m);
  m.bounds = polygonInfo(m.poly);
  return true;
}
const over = (m, o) => {
  const { x, y, half, angle } = m.tilt,
    along = o.x - x;
  return Math.abs(along) < half + 4 && Math.abs(y + along * Math.tan(angle) - 5 - o.r - o.y) < 9;
};
// Landing on a seesaw puts the speed of the fall into it.
export function thump(obj, body, speed) {
  if (obj.tilt && speed > 60) obj.tilt.spin += clamp(((body.x - obj.tilt.x) / obj.tilt.half) * speed * 0.02, -6.5, 6.5);
}
// A turning stone carries whoever stands on it round with it.
export function carryRound(obj, body, dt) {
  if (!obj?.turn) return;
  const dx = body.x - obj.hub.x,
    dy = body.y - obj.hub.y;
  body.x += -dy * obj.turn * dt;
  body.y += dx * obj.turn * dt;
}

const boulderShape = (b) => {
  b.poly = round(b.x, b.y, b.r);
  b.bounds = { minX: b.x - b.r, maxX: b.x + b.r, minY: b.y - b.r, maxY: b.y + b.r, center: { x: b.x, y: b.y } };
};
function rollBoulder(b, dt) {
  if (slashHits(b, 10)) {
    if (b.struck !== p.slashSerial) b.vx += p.face * (p.finisher ? 260 : 130);
    b.struck = p.slashSerial;
  }
  if (handHits(b)) b.vx += p.face * Math.max(110, p.hand.move.push * 0.8);
  b.vy = Math.min(760, b.vy + 1320 * PHYS.gravityCoefficient * dt);
  b.vx *= Math.exp(-0.22 * dt);
  if (Math.abs(b.vx) > 620) b.vx = Math.sign(b.vx) * 620;
  let grounded = false;
  for (let sub = 0; sub < 3; sub++) {
    b.x += (b.vx * dt) / 3;
    b.y += (b.vy * dt) / 3;
    const decks = world.oneways.filter(
      (o) =>
        b.vy >= 0 && b.x > o.bounds.minX - 6 && b.x < o.bounds.maxX + 6 && b.y + b.r - b.vy * dt < o.bounds.minY + 9,
    );
    for (const o of [...nearby(b.x, b.y), ...world.movers, ...decks]) {
      const hit = circlePoly(b.x, b.y, b.r, o.poly, o.bounds);
      if (!hit) continue;
      const into = -(b.vx * hit.normal.x + b.vy * hit.normal.y);
      if (o.cracked && into > 90) {
        smash(o);
        continue;
      }
      b.x += hit.normal.x * (hit.depth + 0.03);
      b.y += hit.normal.y * (hit.depth + 0.03);
      if (into > 0) {
        thump(o, b, into * 2);
        const bounce = Math.abs(hit.normal.x) > 0.8 && into > 70 ? 1.25 : 1;
        b.vx += hit.normal.x * into * bounce;
        b.vy += hit.normal.y * into * bounce;
      }
      if (hit.normal.y < -0.5) grounded = true;
    }
  }
  b.onGround = grounded;
  b.angle += (b.vx * dt) / b.r;
  boulderShape(b);
  const speed = Math.hypot(b.vx, b.vy);
  if (speed > 105) {
    for (const o of [...world.ninjas, ...world.dogs, ...world.bats, ...world.demons]) {
      if (!o.alive || distance(o, b) > b.r + o.r - 2 || o.flattened > world.boulderClock) continue;
      o.flattened = world.boulderClock + 0.6;
      if (!world.ninjas.includes(o)) slashObject(o);
      else {
        damageArmoredEnemy(o, 9, `boulder-${world.boulderClock.toFixed(3)}`, b);
        if (o.alive) {
          o.stun = Math.max(o.stun, 1.2);
          o.vx = Math.sign(b.vx) * 260;
          o.vy = -160;
        }
      }
      award('ROLLED FLAT', 110);
      shake(5);
    }
    // Riding on top is safe; being in front of it is not.
    if (speed > 170 && distance(p, b) < b.r + p.r + 3) {
      const dx = (p.x - b.x) / (b.r + p.r),
        dy = (p.y - b.y) / (b.r + p.r);
      if (dy > -0.62 && (dx * b.vx + dy * b.vy) / speed > 0.55) die('boulder');
    }
  }
  if (b.y > world.h + 90) b.alive = false;
}
function smash(wall) {
  world.solids = world.solids.filter((s) => s !== wall);
  const { minX, maxX, minY, maxY } = wall.bounds;
  for (let y = minY + 10; y < maxY; y += 20) for (let x = minX + 10; x < maxX; x += 20) burst(x, y, '#8c8893', 5, 150);
  shake(8);
  award('BROKE THROUGH', 80);
  rebuildGrid();
}

function updateRings(dt) {
  for (const ring of world.rings) {
    const held = p.rope?.hook === ring && !p.dead;
    if (ring.to) {
      // A trolley runs out along its wire under your weight and comes back without it.
      const length = distance(ring.from, ring.to) || 1;
      ring.k = clamp(ring.k + ((held && !p.onGround ? 165 : -80) * dt) / length, 0, 1);
      ring.x = ring.from.x + (ring.to.x - ring.from.x) * ring.k;
      ring.y = ring.from.y + (ring.to.y - ring.from.y) * ring.k;
    } else if (ring.home && !ring.done) {
      const point = p.rope?.pivots.at(-1) || p,
        pulling = held && p.rope.taut,
        away = Math.hypot(point.x - ring.home.x, point.y - ring.home.y) || 1;
      ring.pulled = clamp(ring.pulled + (pulling ? dt / 0.7 : -dt), 0, 1);
      ring.x = ring.home.x + ((point.x - ring.home.x) / away) * 16 * ring.pulled;
      ring.y = ring.home.y + ((point.y - ring.home.y) / away) * 16 * ring.pulled;
      if (ring.pulled >= 1) {
        ring.done = true;
        const gate = world.solids.find((s) => s.pullGate === ring.gate);
        if (gate) {
          world.solids = world.solids.filter((s) => s !== gate);
          burst(gate.bounds.center.x, gate.bounds.center.y, '#d9ae42', 18, 90);
          rebuildGrid();
        }
        shake(4);
      }
    }
  }
}
export function updateContraptions(dt) {
  world.boulderClock = (world.boulderClock || 0) + dt;
  updateRings(dt);
  for (const wheel of world.wheels) wheel.phase += dt * wheel.turn;
  for (const look of world.looks) if (look.turn) look.angle = (look.angle || 0) + look.turn * dt;
  for (const b of world.boulders) if (b.alive) rollBoulder(b, dt);
}
export function settleContraptions() {
  for (const b of world.boulders) boulderShape(b);
}

// ---------------------------------------------------------------- the hook
// The ring, boulder or beast a cast would catch: near the line of aim and in clear sight.
// Rising air comes in gusts: how hard this one is blowing just now, 0.2 to 1.
export const gust = (i, t = game.sceneTime) =>
  Math.max(0.2, 0.6 + 0.32 * Math.sin(t * (0.9 + (i % 4) * 0.23) + i * 2.1) + 0.14 * Math.sin(t * 2.9 + i));
export function hookable(from, aim, range, clear, slack = 0.86) {
  let best = null;
  for (const o of [...world.rings, ...world.boulders, ...(world.boss?.hooks || [])]) {
    if (o.alive === false || o.done) continue;
    const dx = o.x - from.x,
      dy = o.y - from.y,
      len = Math.hypot(dx, dy);
    if (len < 26 || len > range + 25) continue;
    const dot = (dx * aim.x + dy * aim.y) / len;
    if (dot < slack || !clear(from, { x: o.x - (dx / len) * o.r * 1.4, y: o.y - (dy / len) * o.r * 1.4 })) continue;
    const score = len * 0.35 + (1 - dot) * 900;
    if (!best || score < best.score) best = { o, score };
  }
  return best?.o || null;
}
