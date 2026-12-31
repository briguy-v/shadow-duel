import { clamp } from '../core/math.js';
import { rand } from '../core/rng.js';
import { p, world } from '../core/state.js';
import { burst } from '../draw/effects.js';
import { mark } from '../fight/thrall.js';

// The elf as an enemy. He shoots fast and flat, leaps to do it when he can, comes down slowly,
// and between arrows he is hard to see. A line shows the arrow while the string is drawn.
const DRAW = 0.55,
  HELD = 0.15, // he stops following you this long before it goes
  FLIES = 560;
export const nock = (n) => ({ x: n.x + n.face * 12, y: n.y - 8 });
export function bowman(n, s, dt) {
  const k = (n.bow ??= { rest: 0.8, aim: 0, angle: 0, more: 0, hop: 1.5 });
  k.hop -= dt;
  n.gliding = !n.onGround && n.vy > 40 && !(n.stun > 0) && !n.held && !(n.downT > 0);
  if (n.gliding) n.vy = Math.min(n.vy, 66);
  const troubled = n.stun > 0 || n.brokenT > 0 || n.panicT > 0 || p.dead;
  n.faint = !troubled && !(k.aim > 0) && k.rest > 0.25 && s.range > 120;
  if (troubled) {
    k.aim = k.more = 0;
    k.rest = Math.max(k.rest, 0.4);
    return;
  }
  if (k.aim > 0) {
    const from = nock(n);
    if (!s.sees && k.aim > HELD) return void (k.aim = 0);
    if (k.aim > HELD) {
      n.face = Math.sign(mark(n).x - n.x) || n.face;
      const flight = Math.hypot(mark(n).x - from.x, mark(n).y - from.y) / FLIES,
        x = mark(n).x + mark(n).vx * flight * 0.6,
        y = mark(n).y - 3 + mark(n).vy * flight * 0.25 - 60 * flight * flight;
      k.angle = Math.atan2(y - from.y, x - from.x);
    }
    k.aim -= dt;
    if (k.aim > 0) return;
    world.bullets.push({ ...from, vx: Math.cos(k.angle) * FLIES, vy: Math.sin(k.angle) * FLIES, gravity: 120, life: 1.8, r: 3.4, arrow: true }); // prettier-ignore
    if (k.more-- > 0) k.aim = 0.3;
    else k.rest = 1 + rand() * 0.7;
    return;
  }
  k.rest -= dt;
  if (k.rest > 0 || !s.sees || s.range > 520) return;
  k.aim = DRAW;
  k.more = rand() < 0.35 ? 1 : 0;
  if (k.hop <= 0 && n.onGround && rand() < 0.6) {
    // Up first, and the arrow on the way down.
    k.hop = 2.6;
    n.vy = -430;
    n.vx = clamp((n.x - p.x) * 2, -150, 150);
    n.onGround = false;
    burst(n.x, n.y + 9, '#5f8f62', 6, 60);
  }
}
