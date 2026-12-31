// Alert messages contain last SEEN coordinates, never the hidden player's current position.
import { createSenses } from '../../engine/ai/index.js';
import { COMBAT } from '../core/config.js';
import { hidden, p, world } from '../core/state.js';
import { pointInSolid } from '../room/collision.js';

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

const eyes = createSenses({
  solid: pointInSolid,
  inside: (x, y) => x >= 18 && x <= world.w - 18 && y >= 18 && y <= world.h - 18,
});
export const hasVisual = eyes.sees,
  sightClear = eyes.clear,
  eyeBeamEndpoint = eyes.reach;
export { pointToSegment } from '../../engine/ai/index.js';
