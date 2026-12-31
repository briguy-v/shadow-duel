import { rand } from '../core/rng.js';
import { p, world } from '../core/state.js';
import { burst } from '../draw/effects.js';
import { makeNoise } from '../fight/duel.js';
import { SLUG } from '../fight/guns.js';
import { mark } from '../fight/thrall.js';
import { say } from './minds.js';

// Six shots, then a long reload. A thin line shows where the next one is going; it stops
// following you a moment before the shot, so move late, slide under it, or cut it back.
const AIM = 0.6,
  LOCKED = 0.17,
  RELOAD = 1.9;
export const muzzle = (n) => ({ x: n.x + n.face * 19, y: n.y - 9 });
const freshGun = () => ({ rounds: 6, aim: 0, left: 0, gap: 0, reload: 0, rest: 0.7, angle: 0, kick: 0 });

export function gunfight(n, s, dt) {
  const g = (n.gun ??= freshGun());
  g.kick = Math.max(0, g.kick - dt * 6);
  if (n.swordLost) return;
  if (n.stun > 0 || n.brokenT > 0 || n.panicT > 0 || p.dead) {
    g.aim = g.left = 0;
    g.rest = Math.max(g.rest, 0.4);
    return;
  }
  if (g.reload > 0) {
    g.reload -= dt;
    if (g.reload <= 0) Object.assign(g, { rounds: 6, rest: 0.35 });
    return;
  }
  if (g.left > 0) {
    g.gap -= dt;
    if (g.gap <= 0) fire(n, g);
    return;
  }
  if (g.aim > 0) {
    const from = muzzle(n);
    if (!s.sees && g.aim > LOCKED) return void (g.aim = 0);
    if (g.aim > LOCKED) {
      n.face = Math.sign(mark(n).x - n.x) || n.face;
      g.angle = Math.atan2(mark(n).y - 9 + mark(n).vy * 0.04 - from.y, mark(n).x + mark(n).vx * 0.12 - from.x); // at the head: duck it
    }
    g.aim -= dt;
    if (g.aim <= 0) {
      g.left = Math.min(g.rounds, rand() < 0.3 ? 3 : 1); // now and then he fans the hammer
      g.gap = 0;
    }
    return;
  }
  g.rest -= dt;
  if (g.rest <= 0 && s.sees && s.range < 540 && s.range > 24) g.aim = AIM;
}
function fire(n, g) {
  const from = muzzle(n),
    angle = g.angle + (rand() - 0.5) * 0.018 * g.left;
  world.bullets.push({
    ...from,
    vx: Math.cos(angle) * SLUG,
    vy: Math.sin(angle) * SLUG,
    life: 1.4,
    r: 2.4,
    slug: true,
  });
  g.kick = 1;
  g.rounds--;
  g.left--;
  g.gap = 0.19;
  burst(from.x, from.y, '#ffd9a0', 4, 70);
  makeNoise(n.x, n.y, 300);
  if (g.left > 0) return;
  g.rest = 0.75 + rand() * 0.6;
  if (g.rounds > 0) return;
  g.reload = RELOAD;
  say(n, 'CLICK', 0.9);
}
