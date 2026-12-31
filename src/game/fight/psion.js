import { clamp } from '../core/math.js';
import { rand } from '../core/rng.js';
import { die } from '../core/session.js';
import { hidden, p, world } from '../core/state.js';
import { burst, shake } from '../draw/effects.js';
import { beginMove } from '../foes/minds.js';
import { sightClear } from '../foes/senses.js';
import { pointInSolid } from '../room/collision.js';
import { lineOpenForRope } from '../room/rope.js';
import { makeNoise, strainFighter } from './duel.js';
import { ripple, smoke } from './heroes.js';
import { answerBlow, meetBlades, rewardParry, spendGuard } from './sword.js';

// The star psychic as an enemy: a master of the sword who also pushes, pulls, throws a
// blade that comes home, leaps further than anyone, and starts most attacks by not being
// where you were looking. Everything is announced: a raised hand, or smoke where he will be.
const PUSH = { reach: 140, windup: 0.44 },
  PULL = { reach: 310, windup: 0.5 },
  THROW = { windup: 0.42, speed: 440, out: 0.55 };
const fresh = () => ({ rest: 1.6, blink: 1.2, gone: 0, to: null, mode: null, t: 0, saber: null, leap: 0 });

export function updatePsion(n, s, dt) {
  const k = (n.psi ??= fresh());
  k.rest = Math.max(0, k.rest - dt);
  k.blink = Math.max(0, k.blink - dt);
  if (k.saber) flySaber(n, k, dt);
  if (n.stun > 0 || n.brokenT > 0 || p.dead) {
    k.mode = null;
    k.leap = 0;
    if (k.gone > 0) arrive(n, k);
    return;
  }
  if (k.gone > 0) {
    n.vx = n.vy = 0;
    n.shieldT = Math.max(n.shieldT || 0, 0.05);
    if ((k.gone -= dt) <= 0) {
      arrive(n, k);
      n.token = true;
      n.tokenT = 2.5;
      beginMove(n, n.y < p.y - 40 ? 'helix' : ['whorl', 'scythe', 'tempest'][Math.floor(rand() * 3)], { quick: 0.92 });
      n.committed = true;
    }
    return;
  }
  if (k.mode) {
    n.vx *= Math.exp(-8 * dt);
    n.face = Math.sign(p.x - n.x) || n.face;
    n.attackCD = Math.max(n.attackCD, 0.2);
    if ((k.t -= dt) <= 0) release(n, k, s);
    return;
  }
  if (k.leap > 0) {
    k.leap -= dt;
    if (n.vy > -40 && s.range < 105 && !n.move) {
      k.leap = 0;
      beginMove(n, 'helix', { quick: 0.85 });
    }
    return;
  }
  if (k.saber) {
    n.attackCD = Math.max(n.attackCD, 0.25);
    n.guard = 0;
  }
  // As often as not the cut he has just begun is only what he wanted you to look at.
  if (n.move && k.seen !== n.move && k.blink <= 0 && !k.saber && !n.move.counter && s.range < 340) {
    k.seen = n.move;
    if (rand() < 0.6) {
      n.move = null;
      return vanish(n, k);
    }
  }
  if (n.move || !s.sees || hidden()) return;
  const level = Math.abs(s.dy) < 60,
    others = world.ninjas.some((o) => o !== n && o.alive && (o.token || o.move));
  if (k.rest <= 0 && level && n.onGround && rand() < dt * 4) {
    if (s.range < 96) return raise(n, k, 'push', PUSH.windup);
    if (s.range < 290 && !k.saber) {
      const roll = rand();
      if (roll < 0.34) return raise(n, k, 'pull', PULL.windup);
      if (roll < 0.74) return raise(n, k, 'throw', THROW.windup);
      return leap(n, k, s);
    }
  }
  if (k.blink <= 0 && !k.saber && n.attackCD <= 0 && s.range < 340 && (n.token || !others) && rand() < dt * 5)
    vanish(n, k);
}
function raise(n, k, mode, windup) {
  k.mode = mode;
  k.t = windup;
  n.guard = 0;
  n.vx = 0;
}
function release(n, k, s) {
  const { mode } = k,
    side = Math.sign(p.x - n.x) || n.face,
    sees = Math.abs(p.y - n.y) < 78 && sightClear(n, p) && !hidden();
  k.mode = null;
  k.rest = 2 + rand() * 1.4;
  if (mode === 'throw') {
    const angle = Math.atan2(p.y - 5 - n.y, p.x + p.vx * 0.15 - n.x);
    k.saber = { x: n.x + side * 14, y: n.y - 6, vx: Math.cos(angle) * THROW.speed, vy: Math.sin(angle) * THROW.speed, t: 0, home: false, hit: false, spin: 0 }; // prettier-ignore
    return;
  }
  const pull = mode === 'pull';
  ripple(n.x + n.face * 14, n.y - 6, n.face, pull);
  makeNoise(n.x, n.y, 200);
  shake(3);
  if (!sees || s.range > (pull ? PULL.reach : PUSH.reach)) return;
  // Braced behind a guard he only slides.
  const braced = p.guardT > 0 ? 0.35 : 1;
  p.rope = null;
  p.vx = pull ? -side * braced * Math.min(470, 90 + s.range * 2) : side * braced * 450;
  p.vy = Math.min(p.vy, -(pull ? 120 : 165) * braced);
  if (braced === 1) {
    // Off his feet: the floor has no say in it.
    p.onGround = false;
    p.coyote = 0;
    p.y -= 3;
  }
  if (braced === 1) p.staggerT = Math.max(p.staggerT, pull ? 0.2 : 0.3);
  p.transformGrace = Math.max(p.transformGrace, 0.3); // nobody else may finish it for free
  if (pull) beginMove(n, 'tempest');
}
function leap(n, k, s) {
  k.leap = 1.2;
  k.rest = 1.8;
  n.vy = -545;
  n.vx = clamp(s.dx / 0.8, -430, 430);
  n.onGround = false;
  burst(n.x, n.y + 10, '#b9b5c2', 7, 70);
}

// ---------------------------------------------------------------- the blade that comes home
function flySaber(n, k, dt) {
  const q = k.saber;
  q.t += dt;
  q.spin += dt * 24 * (Math.sign(q.vx) || 1);
  if (!q.home && (q.t > THROW.out || pointInSolid(q.x, q.y, 4))) turnBack(q);
  if (q.home) {
    // Straight to his hand, through anything in the way.
    const dx = n.x - q.x,
      dy = n.y - 6 - q.y,
      far = Math.hypot(dx, dy) || 1,
      speed = 420 + q.t * 160;
    q.vx = (dx / far) * speed;
    q.vy = (dy / far) * speed;
    if (far < 18) return void (k.saber = null);
  }
  q.x += q.vx * dt;
  q.y += q.vy * dt;
  const low = p.crouching || p.slideT > 0;
  if (q.hit || p.dead || Math.hypot(q.x - p.x, q.y - (p.y + (low ? 9 : 0))) > p.r + (low ? 2 : 9)) return;
  q.hit = true;
  const answer = answerBlow(q, { cost: 26 });
  if (answer === 'perfect') {
    rewardParry(q);
    strainFighter(n, 45);
    turnBack(q);
    q.hit = true;
  } else if (answer === 'block' || answer === 'clash') {
    if (answer === 'block') spendGuard(26, q);
    else meetBlades(q);
    turnBack(q);
    q.hit = true;
  } else if (answer !== 'busy') die('psychic blade');
}
function turnBack(q) {
  q.home = true;
  q.hit = false;
}

// ---------------------------------------------------------------- not where you were looking
function vanish(n, k) {
  const spot = findSpot(n);
  k.blink = 1.1;
  if (!spot) return;
  smoke(n.x, n.y);
  smoke(spot.x, spot.y); // the only warning
  k.to = spot;
  k.gone = 0.26;
  k.blink = 3 + rand() * 1.8;
  n.guard = 0;
}
function arrive(n, k) {
  k.gone = 0;
  if (!k.to) return;
  Object.assign(n, { x: k.to.x, y: k.to.y, vx: 0, vy: 0, climbTarget: null, climbing: false, onGround: false });
  n.face = Math.sign(p.x - n.x) || n.face;
  k.to = null;
  smoke(n.x, n.y);
}
// Behind, in front, or overhead: somewhere open, in sight of you, with a floor or a drop onto you.
function findSpot(n) {
  const spots = [
    [-p.face * 56, 0],
    [-p.face * 74, 0],
    [p.face * 66, 0],
    [-p.face * 34, -92],
    [p.face * 34, -92],
  ].map(([dx, dy]) => ({ x: p.x + dx, y: p.y + dy, high: dy < 0 }));
  const f = world.playfield,
    fits = spots.filter(
      (q) =>
        q.x > f.x + 24 &&
        q.x < f.x + f.width - 24 &&
        q.y > 40 &&
        ![-10, 0, 9].some((oy) => pointInSolid(q.x, q.y + oy, 9)) &&
        lineOpenForRope(p, q) &&
        (q.high || [16, 30, 46].some((oy) => pointInSolid(q.x, q.y + oy, 5))),
    );
  return fits[Math.floor(rand() * fits.length)] || null;
}
