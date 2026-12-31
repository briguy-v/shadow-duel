import { game, p, world } from '../core/state.js';
import { burst, shake, slowMotion } from '../draw/effects.js';
import { makeNoise, strainFighter } from './duel.js';

// The end of a good string is felt by more than the one it lands on: a ring goes out from it, and
// whoever stands in the ring goes with it. draw-splash.js draws what is in world.splashes.
export function splash(x, y, { r = 74, knock = 190, posture = 26, ink = '#ffd76a', spikes = 9, except = null } = {}) {
  (world.splashes ??= []).push({ x, y, r, ink, spikes, t: 0, turn: (game.tickNo % 7) * 0.4 });
  for (const n of world.ninjas) {
    const dx = n.x - x,
      far = Math.hypot(dx, n.y - y);
    if (n === except || !n.alive || n.held || n.undying || n.charm > 0 || far > r + 8) continue;
    const near = 1 - (0.6 * far) / (r + 8);
    n.vx += (Math.sign(dx) || p.face) * knock * near;
    if (!n.boss) {
      n.vy = Math.min(n.vy, -120 * near);
      n.onGround = false;
      n.stun = Math.max(n.stun, 0.4);
    }
    n.alertT = Math.max(n.alertT, 3);
    strainFighter(n, posture * near);
  }
  burst(x, y, ink, 16, 210);
  burst(x, y + 9, '#a8a6af', 10, 150);
  makeNoise(x, y, 280);
  shake(7);
  slowMotion(0.1);
}
export function updateSplashes(dt) {
  if (!world.splashes?.length) return;
  for (const q of world.splashes) q.t += dt;
  world.splashes = world.splashes.filter((q) => q.t < 0.5);
}
