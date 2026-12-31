import { PHYS } from '../core/config.js';
import { has } from '../core/fighters.js';
import { clamp } from '../core/math.js';
import { game, keys, p, world } from '../core/state.js';
import { burst, shake } from '../draw/effects.js';
import { circlePoly, nearby, pointInSolid } from '../room/collision.js';
import { petBite, quarries } from './druid.js';
import { makeNoise, strikeFighter } from './duel.js';
import { award, awardKill } from './style.js';
import { beastRuns, led } from './thrall.js';

// Things to ride. A horse for the cowboy, who only has to touch it; and for the druid, who asks
// first (A), wolves, stags, horses, and now and then a small dragon.
//   speed, jump   against his own      drop   how much further he can fall
//   always        never stands still: ← and → only turn it, and it kicks off whatever it hits
//   lasts         seconds until it has somewhere else to be
export const RIDES = {
  horse: { speed: 1.4, jump: 1.62, drop: 3, seat: 21, always: true },
  wolf: { speed: 1.32, jump: 1.22, drop: 1.8, seat: 11 },
  stag: { speed: 1.3, jump: 1.5, drop: 2.6, seat: 22 },
  dragon: { speed: 1.35, jump: 1.15, drop: 9, seat: 13, flies: true, lasts: 18 },
};
export const ride = () => (p.mount ? RIDES[p.mount.kind] : null);
export const makeMount = (kind, x, y, more = {}) => ({ kind, x, y, vx: 0, vy: 0, r: 11, face: 1, onGround: false, tame: false, bolt: 0, step: 0, flapT: 0, alive: true, ...more }); // prettier-ignore
// Which way he is going. On a horse there is always an answer.
export function steer(horizontal) {
  if (!ride()?.always) return horizontal;
  if (horizontal) p.mount.face = horizontal;
  return p.mount.face;
}
export function getOn(m) {
  if (p.mount || m.bolt > 0 || m.leaving || p.staggerT > 0) return false;
  p.mount = m;
  Object.assign(m, { ridden: true, tame: true, t: 0, face: p.face });
  Object.assign(p, { x: m.x, y: Math.min(p.y, m.y), rope: null, slideT: 0, hovering: false });
  burst(p.x, p.y + 8, '#b9b5bc', 8, 60);
  award({ horse: 'GIDDY UP', wolf: 'WOLFBACK', stag: 'ANTLERS', dragon: 'A SMALL DRAGON' }[m.kind], 40);
  return true;
}
export function hopOff(vy = -210) {
  const m = p.mount;
  if (!m) return null;
  if (has('charm')) m.tame = m.friend = false;
  Object.assign(m, { ridden: false, x: p.x, y: p.y, vx: p.vx * 0.6, vy: 0, off: 0.9 });
  p.mount = null;
  p.y -= 6;
  p.vy = Math.min(p.vy, vy);
  p.onGround = false;
  p.fallApexY = p.y;
  return m;
}
// What would have cost him a heart costs him his seat.
export function thrownOff() {
  const m = hopOff(-240);
  m.bolt = 2.4;
  m.face = -p.face;
  p.vx = -p.face * 150;
  p.inv = 1.2;
  p.staggerT = 0.16;
  shake(5);
  award('THROWN', 0);
}
// His own wings keep him up; they do not take him any higher than where he first opened them.
// Anything taller wants a stag, a dragon or somebody else's legs.
export function flap(strength = 1) {
  if (!p.mount) {
    if (p.vy < -45) return false; // still on the way up
    p.wingTop ??= p.y;
  }
  if (game.sceneTime - (p.flappedAt ?? -9) < 0.13) return false;
  p.flappedAt = game.sceneTime;
  p.flapT = 0.3;
  p.vy = p.mount ? Math.max(-345, Math.min(p.vy, 60) - 235 * strength) : -clamp((p.y - p.wingTop) * 7, 0, 260);
  p.jumpActive = false;
  p.fallApexY = p.y;
  burst(p.x, p.y + 4, '#e9e6ee', 2, 40);
  return true;
}
function trample(dt) {
  const m = p.mount;
  if (Math.abs(p.vx) < 185) return;
  for (const n of world.ninjas) {
    if (!n.alive || n.charm > 0 || game.sceneTime < (n.trodAt || 0)) continue;
    const ahead = (n.x - p.x) * Math.sign(p.vx);
    if (ahead < -8 || ahead > 30 || Math.abs(n.y - p.y) > 26) continue;
    n.trodAt = game.sceneTime + 0.7;
    const how = strikeFighter(n, { from: p, posture: 48, damage: 1, knock: 270, lift: 190 });
    shake(3);
    if (how === 'killed') awardKill(n, ['RIDDEN DOWN', 90]);
  }
  m.dust = (m.dust || 0) + dt;
  if (p.onGround && m.dust > 0.14) {
    m.dust = 0;
    burst(p.x - Math.sign(p.vx) * 14, p.y + 9, '#b9b5bc', 1, 30);
  }
}
function breathe() {
  if (!p.mount.fire || game.sceneTime < (p.mount.fireAt || 0)) return;
  p.mount.fireAt = game.sceneTime + 0.07;
  const spread = Math.sin(game.sceneTime * 40) * 45;
  world.playerArrows.push({ x: p.x + p.face * 26, y: p.y - 6, lastX: p.x, lastY: p.y, vx: p.face * 390 + p.vx * 0.5, vy: spread + 20, gravity: -60, life: 0.5, r: 6, damage: 1, posture: 40, knock: 40, flame: true, angle: 0, hitTargets: new Set() }); // prettier-ignore
  makeNoise(p.x, p.y, 160);
}
export function updateMounts(dt) {
  p.flapT = Math.max(0, (p.flapT || 0) - dt);
  const m = p.mount;
  if (m) {
    const r = ride();
    m.t += dt;
    m.step += Math.abs(p.vx) * dt;
    m.flapT = p.flapT;
    Object.assign(m, { x: p.x, y: p.y, vx: p.vx, vy: p.vy, onGround: p.onGround });
    if (!r.always) m.face = p.face;
    else if (!p.move) p.face = m.face;
    if (r.always && p.wall) {
      // Off the wall, whatever it is, and up if there is any air under it.
      m.face = -p.wall;
      p.vx = m.face * PHYS.groundMax * r.speed;
      if (!p.onGround) p.vy = Math.min(p.vy, -430);
      else if (game.jumpHeld) p.vy = -480;
      p.wall = 0;
      p.wallCoyote = 0;
      p.fallApexY = p.y;
      burst(p.x - m.face * 12, p.y + 4, '#b9b5bc', 7, 90);
    }
    trample(dt);
    if (m.kind === 'dragon') breathe();
    if (p.rope || p.batCarrier) hopOff();
    else if (r.lasts && m.t > r.lasts) {
      hopOff(-160);
      m.leaving = true;
      award('IT HAS PLANS', 0);
    }
  }
  for (const o of world.mounts) if (!o.ridden) roam(o, dt);
  world.mounts = world.mounts.filter((o) => o.alive);
}
function roam(o, dt) {
  o.off = Math.max(0, (o.off || 0) - dt);
  o.bolt = Math.max(0, o.bolt - dt);
  if (o.leaving) {
    o.x += o.face * 210 * dt;
    o.y -= 120 * dt;
    o.flapT = 0.15 + 0.15 * Math.sin(game.sceneTime * 14);
    if (o.y < -60 || Math.abs(o.x - p.x) > 1400) o.alive = false;
    return;
  }
  if (led(o)) {
    beastRuns(o, dt);
    return settle(o, dt);
  }
  const foe = o.tame && !o.ridden && o.kind !== 'horse' && !(o.bolt > 0) && quarries(o, 560)[0],
    gap = p.x - o.x,
    follow = o.tame && !foe && Math.abs(gap) > 64 && Math.abs(gap) < 700,
    way = o.bolt > 0 ? o.face : foe ? Math.sign(foe.x - o.x) : follow ? Math.sign(gap) : 0,
    top = PHYS.groundMax * (o.bolt > 0 || foe ? 1.2 : 0.95);
  if (way) o.face = way;
  o.vx = way ? clamp(o.vx + way * 900 * dt, -top, top) : o.vx * Math.exp(-7 * dt);
  if (way && o.onGround && (pointInSolid(o.x + way * 20, o.y, 5) || (follow && p.y < o.y - 70 && Math.abs(gap) < 160) || (foe && foe.y < o.y - 40 && Math.abs(foe.x - o.x) < 130))) o.vy = foe ? -510 : -430; // prettier-ignore
  if (foe) petBite(o, foe);
  settle(o, dt);
}
function settle(o, dt) {
  o.step += Math.abs(o.vx) * dt;
  o.vy = clamp(o.vy + PHYS.gravityRelease * PHYS.gravityCoefficient * dt, -520, 700);
  const feet = o.y + o.r;
  o.x += o.vx * dt;
  o.y += o.vy * dt;
  o.onGround = false;
  const ledges = o.vy >= 0 ? world.oneways.filter((q) => o.x > q.bounds.minX - 4 && o.x < q.bounds.maxX + 4 && feet <= q.bounds.minY + 4) : []; // prettier-ignore
  for (const s of [...nearby(o.x, o.y), ...ledges, ...world.movers]) {
    if (s.bramble) continue; // they know the way through
    const hit = circlePoly(o.x, o.y, o.r, s.poly, s.bounds);
    if (!hit) continue;
    const into = o.vx * hit.normal.x + o.vy * hit.normal.y;
    o.x += hit.normal.x * (hit.depth + 0.05);
    o.y += hit.normal.y * (hit.depth + 0.05);
    if (into < 0) {
      o.vx -= hit.normal.x * into;
      o.vy -= hit.normal.y * into;
    }
    if (hit.normal.y < -0.55) o.onGround = true;
    else if (o.bolt > 0 && Math.abs(hit.normal.x) > 0.6) o.face = Math.sign(hit.normal.x);
  }
  if (o.y > world.h + 60) Object.assign(o, { x: p.x, y: p.y - 30, vx: 0, vy: 0 });
  // The cowboy only has to touch his horse.
  const near = Math.hypot(o.x - p.x, o.y - p.y) < 24;
  if (has('guns') && o.kind === 'horse' && near && !(o.off > 0) && !p.dead && !p.rope && !keys.has('ArrowDown')) getOn(o); // prettier-ignore
}
