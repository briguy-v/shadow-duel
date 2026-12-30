import { makeBat } from './actors.js';
import { burst } from './effects.js';
import { say } from './minds.js';
import { rand } from './rng.js';
import { p, world } from './state.js';

export const sayTo = (n, words) => say(n, words, 1.1, '#3b7d47');
// The druid as an enemy: seeds of light from a way off, a bat when he can get one, and wings, so
// he comes down in his own time.
export function druidFoe(n, s, dt) {
  const k = (n.wild ??= { rest: 1.2, call: 4, cast: 0, hop: 2 });
  k.hop -= dt;
  k.call -= dt;
  n.forceT = Math.max(0, (n.forceT || 0) - dt);
  n.flapT = Math.max(0, (n.flapT || 0) - dt);
  if (!n.onGround && n.vy > 80) {
    n.vy = 80;
    if (!n.flapT && rand() < 0.06) n.flapT = 0.3;
  }
  if (n.stun > 0 || n.brokenT > 0 || p.dead) return;
  if (s.sees && k.hop <= 0 && n.onGround) {
    k.hop = 2.4 + rand();
    n.vy = -460;
    n.vx = (rand() < 0.5 ? -1 : 1) * 120;
    n.onGround = false;
    n.flapT = 0.3;
  }
  if (s.sees && k.call <= 0 && world.bats.filter((b) => b.alive).length < 2) {
    k.call = 11;
    n.forceT = 0.5;
    world.bats.push(makeBat(n.x, n.y - 34));
    burst(n.x, n.y - 34, '#6fce7a', 12, 80);
    sayTo(n, 'COME');
  }
  k.rest -= dt;
  if (k.rest > 0 || !s.sees || s.range > 460 || s.range < 60 || n.move) return;
  k.rest = 1.9 + rand() * 0.8;
  n.forceT = 0.35;
  for (const off of [-0.16, 0.16]) {
    const a = Math.atan2(p.y - 4 - (n.y - 9), p.x - n.x) + off;
    world.bullets.push({ x: n.x + n.face * 14, y: n.y - 10, vx: Math.cos(a) * 250, vy: Math.sin(a) * 250, life: 2.2, r: 4.5, star: true, seed: true }); // prettier-ignore
  }
}
