import { STEALTH_SPEED_SCALE } from '../core/config.js';
import { has } from '../core/fighters.js';
import { clamp, distance, lerp } from '../core/math.js';
import { game, keys, p, unseen, world } from '../core/state.js';
import { burst } from '../draw/effects.js';
import { hopOff } from '../fight/mounts.js';
import { circlePoly, nearby, pointInSolid, polygonInfo } from './collision.js';
import { hookable } from './contraptions.js';
import { Momentum } from './momentum.js';
import { resolveCollisions } from './movement.js';

export const ROPE_MAX_RANGE = 335;

// The ninja's rope and the cowboy's lasso are always on them. The chain is the scythe's own, and holds
// on gold. A room that cannot be crossed without a rope gives everybody else one.
const CARRIES = new Set(['shadow', 'gunslinger', 'sickle']);
export const hasRope = () => CARRIES.has(p.who) || !!world.ropes || !!world.dragon || world.rings.some((r) => r.home); // prettier-ignore
// Ropes that hang in a room are for anyone: tap ↑ as you pass one in the air. Holding it does not
// count, or every jump near a rope would end on it.
export function grabRope() {
  if (p.rope) p.roped = game.sceneTime;
  const tapped = game.sceneTime - (p.upTap ?? -9) < 0.16 && p.airTime > 0.14;
  if (p.rope || p.onGround || !tapped || p.heldDog || game.sceneTime - (p.roped ?? -9) < 0.3) return;
  const q = world.hangers.find((h) => Math.abs(p.x - h.x) < 14 && p.y > h.y + 16 && p.y < h.y + h.hangs + 8);
  if (!q) return;
  game.jumpRequest = false;
  p.jumpBufferT = 0;
  p.upTap = -9;
  p.sneaking = false;
  p.rope = {
    x: q.x,
    y: q.y,
    hook: q,
    length: Math.max(24, distance(p, q)),
    normal: { x: 0, y: -1 },
    wallAnchor: false,
    pivots: [],
    cornerCD: 0,
  };
}
export function ropeAim() {
  const h = (keys.has('ArrowRight') ? 1 : 0) - (keys.has('ArrowLeft') ? 1 : 0);
  const up = keys.has('ArrowUp'),
    down = keys.has('ArrowDown');
  // No arrow input: straight overhead, even when the player is falling.
  // With horizontal input, aim shallowly upward; explicit diagonals override.
  let dx = 0,
    dy = -1;
  if (up && h) {
    dx = h;
    dy = -1;
  } else if (down && h) {
    dx = h;
    dy = 1;
  } else if (up) {
    dx = 0;
    dy = -1;
  } else if (down) {
    dx = 0;
    dy = 1;
  } else if (h) {
    dx = h;
    dy = -0.22;
  }
  const mag = Math.hypot(dx, dy);
  return { x: dx / mag, y: dy / mag };
}

export function ropeHitSurface(x, y) {
  // Detect the contact normal at the actual collision polygon. Wall hooks may
  // guide the player toward a surface but must not pin them there indefinitely.
  for (const shape of nearby(x, y)) {
    const hit = circlePoly(x, y, 3.5, shape.poly, shape.bounds);
    if (hit) return hit.normal;
  }
  return { x: 0, y: -1 };
}

export function defaultRopeAssist(sx, sy, aim) {
  let best = null;
  const source = { x: sx, y: sy };
  for (const solid of world.solids) {
    if (solid.material === 'slick') continue;
    const b = solid.bounds || polygonInfo(solid.poly);
    // For a level below the platform, an exposed underside is a valid hook.
    const surfaceY = sy > b.maxY + 3 ? b.maxY + 4 : b.minY - 4;
    const cx = clamp(sx, b.minX + 6, b.maxX - 6);
    for (const x of [cx, b.minX + 6, b.maxX - 6]) {
      const candidate = { x, y: surfaceY };
      const dx = x - sx,
        dy = surfaceY - sy,
        len = Math.hypot(dx, dy);
      if (len < 24 || len > ROPE_MAX_RANGE) continue;
      const dot = (dx * aim.x + dy * aim.y) / len;
      if (dot < 0.77 || !lineOpenForRope(source, candidate)) continue;
      const score = len + 70 * (1 - dot);
      if (!best || score < best.score) best = { ...candidate, normal: { x: 0, y: sy > surfaceY ? 1 : -1 }, score };
    }
  }
  return best;
}

export function throwRope() {
  if (p.dead || game.state !== 'playing') return;
  if (p.rope) {
    p.rope = null;
    return;
  }
  if (p.dualEquipped || !hasRope()) return;
  if (p.mount) hopOff();
  if (p.heldDog) return;
  const grounded = p.onGround;
  p.ropePending = 0;
  const aim = ropeAim(),
    sx = p.x,
    sy = p.y - 8;
  const from = { x: sx, y: sy },
    reach = (way, slack) => hookable(from, way, ROPE_MAX_RANGE, lineOpenForRope, slack),
    catcher =
      reach(aim) || (has('chain') && (reach({ x: p.face * 0.7, y: -0.71 }, 0.62) || reach({ x: 0, y: -1 }, 0.62)));
  if (catcher) {
    game.jumpRequest = false;
    p.jumpBufferT = 0; // Up was for aiming, not for letting go
    p.rope = {
      x: catcher.x,
      y: catcher.y,
      hook: catcher,
      length: Math.max(22, distance(p, catcher)),
      normal: { x: 0, y: -1 },
      wallAnchor: false,
      pivots: [],
      cornerCD: 0,
    };
    p.ropeCast = null;
    burst(catcher.x, catcher.y, '#ece8db', 5, 50);
    return;
  }
  // The scythe's chain only holds on gold.
  if (has('chain') && !world.ropes) {
    if (grounded) p.ropePending = 0.17;
    return;
  }
  // A rope never launches into empty air: first prove a valid nearby hook exists.
  // Casting straight up from the floor is permitted when there is an anchor
  // above, so the existing winch mechanic can lift the player off the floor.
  for (let t = 12; t <= ROPE_MAX_RANGE; t += 3) {
    const x = sx + aim.x * t,
      y = sy + aim.y * t;
    if (x < 1 || x > world.w - 1 || y < 1 || y > world.h - 1) break;
    if (pointInSolid(x, y, 2)) {
      // Nothing bites into ice.
      if ([...nearby(x, y)].some((s) => s.material === 'slick' && circlePoly(x, y, 2, s.poly, s.bounds))) {
        burst(x, y, '#dbe9ee', 4, 60);
        break;
      }
      const normal = ropeHitSurface(x, y),
        anchor = { x: sx + aim.x * (t - 3), y: sy + aim.y * (t - 3) };
      if (grounded && anchor.y >= p.y - 25) continue;
      const wallAnchor = Math.abs(normal.x) > 0.59;
      p.rope = {
        ...anchor,
        length: Math.max(22, Math.hypot(p.x - anchor.x, p.y - anchor.y)),
        normal,
        wallAnchor,
        pivots: [],
        cornerCD: 0,
      };
      p.ropeCast = null;

      burst(anchor.x, anchor.y, '#ece8db', 5, 50);
      return;
    }
  }
  // Default casts may catch a nearby exposed platform within a narrow cone;
  // explicit arrow input never gets redirected to a different surface.
  const noAim = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].every((k) => !keys.has(k));
  const catchPoint = noAim ? defaultRopeAssist(sx, sy, aim) : null;
  if (catchPoint && lineOpenForRope({ x: sx, y: sy }, catchPoint) && (!grounded || catchPoint.y < p.y - 25)) {
    p.rope = {
      x: catchPoint.x,
      y: catchPoint.y,
      length: Math.max(22, Math.hypot(p.x - catchPoint.x, p.y - catchPoint.y)),
      normal: catchPoint.normal,
      wallAnchor: false,
      pivots: [],
      cornerCD: 0,
    };
    p.ropeCast = null;
    burst(catchPoint.x, catchPoint.y, '#ece8db', 4, 36);
    return;
  }
  // Nothing in range: don't even draw a rope projectile. A cast can be retried
  // as soon as the ninja reaches somewhere with a real nearby hook.
  p.ropeCast = null;
  if (grounded) p.ropePending = 0.17; // allows a same-input jump to reveal an anchor
}

export function lineOpenForRope(a, b) {
  const d = distance(a, b),
    steps = Math.ceil(d / 8);
  if (d < 15) return true;
  for (let i = 2; i < steps - 2; i++) {
    const t = i / steps;
    if (pointInSolid(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t, 1.2)) return false;
  }
  return true;
}

// Away from it, the way he is pointing, with a proper jump.
export function leaveRope(way = 0) {
  p.rope = null;
  p.roped = game.sceneTime;
  p.vy = Math.min(p.vy - 90, -310);
  if (way) p.vx = way * Math.max(190, p.vx * way);
  p.jumpActive = true;
  p.jumpAge = 0.1;
  p.fallApexY = p.y;
}
export function ropeEndpoint(rope) {
  return rope.pivots.length ? rope.pivots[rope.pivots.length - 1] : rope;
}

export function ropeSpent(rope) {
  let spent = 0,
    last = rope;
  for (const pt of rope.pivots) {
    spent += distance(last, pt);
    last = pt;
  }
  return spent;
}

// Check the thickness of a taut rope at outside corners, not only its centerline.
// This avoids alternating between wrapping and unwrapping the same tight corner.
export function ropeLineGrazesStone(a, b, radius) {
  const len = distance(a, b),
    steps = Math.ceil(len / 8);
  for (let i = 3; i < steps - 3; i++) {
    const t = i / steps,
      x = lerp(a.x, b.x, t),
      y = lerp(a.y, b.y, t);
    if (pointInSolid(x, y, radius)) return true;
  }
  return false;
}

export function updateRopeCorners(rope, dt) {
  rope.cornerCD = Math.max(0, (rope.cornerCD || 0) - dt);
  if (rope.pivots.length) {
    const previous = rope.pivots.length > 1 ? rope.pivots[rope.pivots.length - 2] : rope;
    // Unwrap only when a corridor wide enough for the ninja is genuinely clear.
    if (lineOpenForRope(previous, p) && !ropeLineGrazesStone(previous, p, p.r * 0.55)) {
      rope.pivots.pop();
      rope.cornerCD = 0.09;
    }
  }
  if (rope.cornerCD > 0 || rope.pivots.length >= 3) return;
  const origin = ropeEndpoint(rope);
  if (lineOpenForRope(origin, p)) return;
  let best = null;
  for (const surface of world.solids) {
    const cx = surface.bounds.center.x,
      cy = surface.bounds.center.y;
    for (const q of surface.poly) {
      const ox = q.x - cx,
        oy = q.y - cy,
        n = Math.hypot(ox, oy) || 1;
      // Keep the pivot beyond the avatar's radius, not embedded in the wall.
      const offset = p.r + 5;
      const corner = { x: q.x + (ox / n) * offset, y: q.y + (oy / n) * offset };
      if (distance(origin, corner) < 19 || distance(p, corner) < p.r + 7 || pointInSolid(corner.x, corner.y, 2))
        continue;
      if (!lineOpenForRope(origin, corner) || !lineOpenForRope(corner, p)) continue;
      const score = distance(origin, corner) + distance(corner, p);
      if (score > distance(origin, p) * 1.65 + 16) continue;
      if (!best || score < best.score) best = { ...corner, score };
    }
  }
  if (best) {
    rope.pivots.push({ x: best.x, y: best.y });
    rope.cornerCD = 0.09;
    rope.length = Math.max(rope.length, ropeSpent(rope) + distance(ropeEndpoint(rope), p));
  }
}

export function updateRope(dt) {
  if (!p.rope) return;
  const rope = p.rope,
    hook = rope.hook;
  if (hook) {
    if (hook.alive === false || hook.done) {
      p.rope = null;
      return;
    }
    rope.x = hook.x;
    rope.y = hook.y;
  }
  rope.taut = false;
  updateRopeCorners(rope, dt);
  const used = ropeSpent(rope),
    point = ropeEndpoint(rope);
  const virtual = { x: point.x, y: point.y, length: Math.max(20, rope.length - used) };
  const winchRate = (has('guns') ? 125 : 180) * (unseen() ? STEALTH_SPEED_SCALE : 1);
  if (keys.has('ArrowUp')) rope.length = Math.max(24, rope.length - winchRate * dt);
  if (keys.has('ArrowDown')) rope.length = Math.min(445, rope.length + winchRate * dt);
  if (hook?.hangs) {
    // Off the bottom of it, or feet on the floor, and he has let go.
    if (p.onGround || (keys.has('ArrowDown') && rope.length > hook.hangs)) {
      p.rope = null;
      return;
    }
    rope.length = Math.min(rope.length, hook.hangs);
  }
  // Wall anchor at full reel becomes a controlled wall descent.
  if (rope.wallAnchor && rope.length <= 27) {
    p.rope = null;
    p.ropeWallDescent = 0.35;
    return;
  }
  // A grounded ninja can winch up a connected rope, provided the anchor is
  // ABOVE him. Other times the rope stays slack so walking is unimpeded.
  if (p.onGround && hook && (hook.heavy || hook.home)) {
    // Feet planted: lean on the line. A boulder comes to you, a pull gives way.
    const far = used + distance(p, point);
    if (far > rope.length) {
      rope.taut = true;
      const ux = (p.x - point.x) / (distance(p, point) || 1);
      if (hook.heavy) hook.vx += Math.sign(ux) * 330 * dt;
      p.vx -= Math.sign(ux) * 900 * dt;
      rope.length = Math.min(445, Math.max(rope.length, far - 14));
    }
    return;
  }
  if (p.onGround) {
    const aimedAbove = point.y < p.y - 23;
    const lineLength = used + distance(p, point);
    if (keys.has('ArrowUp') && aimedAbove && rope.length < lineLength - 1) {
      p.onGround = false;
      p.groundObject = null;
      p.coyote = 0;
      p.jumpActive = false;
      p.vy = Math.min(p.vy, -120);
      // Preserve horizontal momentum; the rope only supplies upward tension.
      const endpoint = ropeEndpoint(rope);
      Momentum.tether(p, { x: endpoint.x, y: endpoint.y, length: Math.max(20, rope.length - used) });
      p.fallApexY = p.y;
    } else {
      if (!keys.has('ArrowUp')) rope.length = Math.max(rope.length, lineLength + 7);
      return;
    }
  }
  virtual.length = Math.max(20, rope.length - used);
  const taut = Momentum.tether(p, virtual);
  rope.taut = taut;
  if (taut) {
    const before = { x: p.x, y: p.y };
    resolveCollisions();
    // A wall-corner must not fight the cable over the same few pixels forever.
    // Feed a little line when collision pushes the player out of a taut tether;
    // arrow-down remains the full, continuous manual lowering control.
    const correction = distance(before, p);
    if (correction > 1.5 && p.rope) {
      rope.length = Math.min(445, rope.length + Math.min(3.4, correction * 0.42));
      if (p.wall && p.vy >= 0 && keys.has('ArrowDown')) p.vy = Math.max(p.vy, 32);
    }
  }
  const side = (keys.has('ArrowRight') ? 1 : 0) - (keys.has('ArrowLeft') ? 1 : 0);
  // Steering adds energy along the swing, never subtracts it near the bottom.
  Momentum.swing(p, virtual, side, dt);
  // Rope-supported drops do not accumulate a fatal fall distance.
  if (taut) p.fallApexY = p.y;
}
