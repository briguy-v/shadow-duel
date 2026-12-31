import { clamp } from '../core/index.js';

// A whole mind, small enough to read: he walks up and down, notices you, comes after you, and hits
// when he has a turn. Timestrike's own fighters have much longer ones built from the same parts.
//   senses, nav   from createSenses and createNav
//   config        range: how near before he swings, sight, speed (of walking up and down, 0 to 1), rest
// think(n, foe, place, dt) returns { way, jump, attack } to hand to whatever moves him.
export const DEFAULT_GUARD = { range: 34, sight: 330, stroll: 0.5, rest: 0.9, sure: 0.4 };
export function createGuard({ senses, nav, config = {} }) {
  const k = { ...DEFAULT_GUARD, ...config };
  return function think(n, foe, place, dt) {
    const looking = foe && senses.sees(n, foe, k.sight);
    n.sure = clamp((n.sure || 0) + (looking ? dt * 2 : -dt * 0.4), 0, 1);
    n.rest = Math.max(0, (n.rest || 0) - dt);
    n.homeX ??= n.x;
    if (!foe || n.sure < k.sure) {
      if (Math.abs(n.x - n.homeX) > 60) n.stroll = Math.sign(n.homeX - n.x);
      return { way: (n.stroll ??= n.face) * k.stroll, jump: false, attack: false };
    }
    const dx = foe.x - n.x,
      near = Math.abs(dx) < k.range && Math.abs(foe.y - n.y) < 30;
    if (near) {
      const attack = !!n.token && n.rest <= 0;
      if (attack) n.rest = k.rest;
      return { way: 0, jump: false, attack, face: Math.sign(dx) || n.face };
    }
    if (!n.token && Math.abs(dx) < k.range * 2.4) return { way: 0, jump: false, attack: false, face: Math.sign(dx) };
    const goal = nav.aim(place, n, foe, dt);
    return {
      way: Math.abs(goal.x - n.x) > 6 ? Math.sign(goal.x - n.x) : 0,
      jump: n.onGround && goal.y < n.y - 26,
      attack: false,
    };
  };
}
