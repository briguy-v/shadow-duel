import { makeBat } from '../core/actors.js';
import { has } from '../core/fighters.js';
import { clamp } from '../core/math.js';
import { rand } from '../core/rng.js';
import { p, world } from '../core/state.js';
import { burst, shake } from '../draw/effects.js';
import { hopOff } from '../fight/mounts.js';
import { award } from '../fight/style.js';
import { freeThrall, thrall } from '../fight/thrall.js';
import { say } from './minds.js';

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
  if (sever(n, k, dt)) return;
  k.rest -= dt;
  if (k.rest > 0 || !s.sees || s.range > 300 || s.range < 80 || n.move || !n.onGround) return;
  // Up, over and down on the end of the staff.
  k.rest = 2.4 + rand();
  Object.assign(n, { vy: -410, vx: Math.sign(s.dx) * clamp(s.range * 1.25, 130, 290), onGround: false, flapT: 0.3 });
}
// Whatever another druid is holding, he can make him drop. It takes him a moment, and a blow stops it.
function sever(n, k, dt) {
  const taken = has('charm') && (thrall()?.o || p.mount),
    near = taken && Math.min(Math.hypot(taken.x - n.x, taken.y - n.y), Math.hypot(p.x - n.x, p.y - n.y)) < 420;
  k.again = (k.again || 0) - dt;
  if (!near || k.again > 0) return ((k.sever = 0), false);
  if (!k.sever) sayTo(n, 'ENOUGH.');
  k.sever = (k.sever || 0) + dt;
  n.forceT = 0.2;
  if (k.sever < (n.rival ? 0.9 : 1.5)) return true;
  k.sever = 0;
  k.again = n.rival ? 4.5 : 8;
  burst(taken.x, taken.y - 8, '#b86fce', 22, 150);
  shake(5);
  if (p.playing) p.staggerT = Math.max(p.staggerT, 0.3);
  if (p.mount) {
    const m = hopOff(-200);
    if (m) Object.assign(m, { bolt: 2, tame: false, friend: false });
  } else freeThrall();
  award('LET GO OF IT', 0);
  return true;
}
