import { inkOf } from '../core/fighters.js';
import { game, p, world } from '../core/state.js';
import { SPIN_LASTS, hoverLeft } from '../fight/heroes.js';
import { thrall } from '../fight/thrall.js';
import { pen } from './draw-shapes.js';

// What he has on, and how much of it is left.
function running() {
  const s = p.specials,
    out = [];
  for (const id of ['stealth', 'barrier', 'slow', 'dual'])
    if (s[id].active > 0) out.push(s[id].active / s[id].duration);
  if (p.hovering) out.push(hoverLeft());
  if (p.move?.name === 'orbit' && p.spin) out.push(1 - p.spin.t / SPIN_LASTS);
  if (p.grasp) out.push(1 - p.grasp.t / 7);
  if (p.borrowed && !p.swordLost) out.push(p.borrowed.left / 9);
  const swarm = world.bats.find((b) => b.alive && b.swarm);
  if (swarm) out.push(swarm.swarm / 7.5);
  if (game.sceneTime < (p.tangled || 0)) out.push((p.tangled - game.sceneTime) / 0.6);
  return out;
}
export function drawTimers() {
  if (p.dead) return;
  const ink = inkOf(p.who),
    mine = running();
  mine.forEach((left, i) => pen.ring(p.x + (i - (mine.length - 1) / 2) * 15, p.y - 42, left, ink));
  const q = thrall();
  for (const n of world.ninjas) {
    if (!n.alive || n.held || n === q?.o) continue;
    // Out of it for long enough to be worth counting: pinned, rooted, broken or reeling.
    const left = Math.max(n.stun || 0, n.brokenT || 0, n.downT || 0);
    n.ringOf = left > (n.ringLeft || 0) + 0.05 ? left : n.ringOf || left;
    n.ringLeft = left;
    if (left <= 0) n.ringOf = 0;
    if (n.ringOf > 0.85 && left > 0 && !(n.kneel > 0))
      pen.ring(n.x, n.y - (n.requiredKey && !n.keyReleased ? 44 : 34), left / n.ringOf, ink);
  }
}
