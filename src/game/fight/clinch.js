// Hold of somebody. A with S takes them by the neck; after that S punches, D knees, A throws
// them, and the arrows walk them about or pick the side they land on. They are always working
// loose, and the better they are the sooner they manage it.
import { game, p, world } from '../core/state.js';
import { burst, shake } from '../draw/effects.js';
import { clinchedAbbot } from '../foes/abbot.js';
import { say } from '../foes/minds.js';
import { MINDS } from '../foes/profiles.js';
import { pointInSolid } from '../room/collision.js';
import { knockKeyLoose } from '../room/missions.js';
import { makeNoise, strainFighter } from './duel.js';
import { begin, calm, drop, heading, throwFoe } from './karate.js';
import { award } from './style.js';

const SLIPS = [0.26, 0.36, 0.44, 0.54]; // grip lost a second, by how good they are
const BLOWS = {
  punch: { lands: 0.05, over: 0.17, hurts: 1, strain: 13 },
  knee: { lands: 0.09, over: 0.29, hurts: 2, strain: 26 },
};
const ENOUGH = [4, 6, 6, 8]; // and they fold
const GAP = 19;

export const clinching = () => p?.hand?.move.name === 'clinch';
export function clinch(n, caught = false) {
  const side = Math.sign(n.x - p.x) || p.face,
    tier = n === world.abbot ? 3 : MINDS[n.type].tier;
  begin('clinch');
  p.face = side;
  Object.assign(p.hand, { target: n, side, caught, grip: caught ? 1 : tier >= 3 || n.boss ? 0.75 : 0.95, pain: 0, blow: null }); // prettier-ignore
  p.vx = 0;
  calm(n);
  n.held = true;
  n.face = -side;
  n.tumble = 0;
  award(caught ? 'CAUGHT HIM' : 'GOT HOLD', caught ? 70 : 30);
  makeNoise(n.x, n.y, 120);
}
// A key while he has hold of someone. Returns whether it was used.
export function clinchKey(key) {
  const h = p.hand;
  if (!clinching()) return false;
  if (key === 'A') {
    throwFoe(h.target, h.caught);
    return true;
  }
  const kind = key === 'S' ? 'punch' : 'knee';
  if (h.blow) h.next = kind;
  else h.blow = { kind, t: 0, hit: false };
  return true;
}
function letGo(push) {
  const { target: n, side } = p.hand;
  n.held = false;
  n.tumble = 0;
  p.hand = null;
  p.handPath = '';
  if (!push) return n;
  n.vx = side * 190;
  p.vx = -side * 150;
  p.staggerT = Math.max(p.staggerT, 0.1);
  n.stun = Math.max(n.stun || 0, 0.12);
  n.cool = 0.25;
  if (!n.says) say(n, 'HNH!', 0.5);
  return n;
}
export function updateClinch(dt) {
  const h = p.hand,
    n = h.target,
    { side } = h,
    abbot = n === world.abbot;
  if (!n.alive || !n.held || !p.onGround || p.staggerT > 0) return void letGo(false);
  const slips = abbot ? 0.5 + world.boss.stage * 0.08 : SLIPS[MINDS[n.type].tier] + (n.boss ? 0.15 : 0);
  h.grip -= slips * dt;
  if (h.grip <= 0) return void letGo(true);
  // Walked about by the neck.
  const way = heading(),
    room = !pointInSolid(n.x + way * 14, n.y - 2, 8) && !pointInSolid(p.x + way * 14, p.y - 2, 8);
  p.vx = room ? way * 72 : 0;
  n.vx = n.vy = 0;
  if (!pointInSolid(p.x + side * GAP, p.y - 2, 6)) n.x += (p.x + side * GAP - n.x) * Math.min(1, dt * 22);
  n.y += (p.y - n.y) * Math.min(1, dt * 22);
  n.stun = Math.max(n.stun || 0, 0.1);
  n.tumble = -side * (0.2 + Math.sin(game.sceneTime * 17) * 0.04 * (1.4 - h.grip));
  if (!h.blow) return;
  const b = h.blow,
    { lands, over, hurts, strain } = BLOWS[b.kind];
  b.t += dt;
  if (!b.hit && b.t >= lands) {
    b.hit = true;
    h.pain += hurts;
    h.grip = Math.min(1, h.grip + (abbot ? 0 : 0.04));
    n.tumble += side * 0.22;
    burst(n.x - side * 4, n.y + (b.kind === 'knee' ? 1 : -9), '#f4f2f6', b.kind === 'knee' ? 9 : 5, 90);
    game.hitStop = Math.max(game.hitStop, b.kind === 'knee' ? 0.05 : 0.03);
    makeNoise(n.x, n.y, 170);
    if (b.kind === 'knee') {
      shake(3);
      knockKeyLoose(n, side);
    }
    if (abbot) {
      if (clinchedAbbot(n, hurts)) return; // the bell
    } else strainFighter(n, strain);
    if (h.pain >= ENOUGH[abbot ? 3 : MINDS[n.type].tier] && (abbot || !n.undying)) {
      letGo(false);
      award('BEATEN DOWN', 110);
      n.vx = side * 170;
      if (abbot) Object.assign(n, { downT: 0.8, vy: -120, onGround: false });
      else {
        n.knocks = 9; // and for good
        drop(n, 110);
      }
      return;
    }
  }
  if (b.t < over) return;
  h.blow = h.next ? { kind: h.next, t: 0, hit: false } : null;
  h.next = null;
}
