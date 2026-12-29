// Alert messages contain last SEEN coordinates, never the hidden player's current position.
import { pointInSolid } from './collision.js';
import { COMBAT } from './config.js';
import { clamp } from './math.js';
import { hidden, p, world } from './state.js';

export function raiseAlert(source, target = p) {
  // Only eye drones network a sighting to everyone. Ordinary ninjas, archers,
  // and turrets keep local awareness and cannot broadcast player positions.
  if (source !== 'eye' || hidden() || p.dead || !world || !world.alert) return;
  const a = world.alert;
  a.x = target.x;
  a.y = target.y;
  a.ttl = COMBAT.alertDuration;
  a.source = source;
}

export function hasAlert() {
  return !!world.alert && world.alert.ttl > 0;
}

export function playerAtUntouchedSpawn() {
  if (!p || !world?.spawn || p.dead) return false;
  return (
    Math.hypot(p.x - world.spawn.x, p.y - world.spawn.y) < 68 &&
    Math.abs(p.vx) < 16 &&
    Math.abs(p.vy) < 22 &&
    p.slash <= 0
  );
}

export function hasVisual(n, target, range) {
  const dx = target.x - n.x,
    dy = target.y - n.y,
    d = Math.hypot(dx, dy);
  if (d > range || !sightClear(n, target)) return false;
  if (d < 52) return true;
  // Ninjas scan roughly 145 degrees in front, not through their backs.
  const face = n.face || 1;
  return (face * dx) / d > -0.14;
}

export function sightClear(from, to) {
  // Prevent distant turrets from firing through walls at an unsuspecting player.
  const dx = to.x - from.x,
    dy = to.y - from.y,
    d = Math.hypot(dx, dy);
  const count = Math.ceil(d / 15);
  for (let i = 2; i < count - 1; i++) {
    const t = i / count;
    if (pointInSolid(from.x + dx * t, from.y + dy * t, 2)) return false;
  }
  return true;
}

export function pointToSegment(p, a, b) {
  const vx = b.x - a.x,
    vy = b.y - a.y,
    ux = p.x - a.x,
    uy = p.y - a.y;
  const t = clamp((vx * ux + vy * uy) / Math.max(1, vx * vx + vy * vy), 0, 1);
  return Math.hypot(p.x - (a.x + vx * t), p.y - (a.y + vy * t));
}

// End a beam on the first wall, so eyes cannot shoot through terrain.
// Sample from beyond the eye's own collision radius to avoid self-occlusion.
export function eyeBeamEndpoint(source, target, range = 660) {
  const dx = target.x - source.x,
    dy = target.y - source.y,
    mag = Math.hypot(dx, dy) || 1;
  const vx = dx / mag,
    vy = dy / mag;
  let prev = { x: source.x + vx * 15, y: source.y + vy * 15 };
  for (let d = 18; d < range; d += 5) {
    const next = { x: source.x + vx * d, y: source.y + vy * d };
    if (next.x < 18 || next.x > world.w - 18 || next.y < 18 || next.y > world.h - 18 || pointInSolid(next.x, next.y, 2))
      return prev;
    prev = next;
  }
  return prev;
}
