import { pointInSolid } from './collision.js';
import { sayTo } from './druid-foe.js';
import { makeNoise, strainFighter, strikeFighter } from './duel.js';
import { burst, shake } from './effects.js';
import { busy, kitKey, loosen, ripple } from './heroes.js';
import { dropString, kitGoes } from './kits.js';
import { knockKeyLoose } from './missions.js';
import { getOn, makeMount } from './mounts.js';
import { ENEMY_MOVES, phaseOf, total } from './moves.js';
import { MINDS } from './profiles.js';
import { rand } from './rng.js';
import { lineOpenForRope } from './rope.js';
import { game, keys, p, world } from './state.js';
import { award } from './style.js';
import { slashObject, startSwordStrike } from './sword.js';

// The druid. Beasts do as he asks for good; people do for a while. A asks: whoever is nearest, or
// if it is an animal within reach, for a ride.
const ASK_AGAIN = 0.9,
  PEOPLE = 11, // seconds
  MOST = 3; // people at a time
export const GREEN = '#6fce7a';
export const hostiles = (from, reach) =>
  world.ninjas
    .filter(
      (n) => n.alive && n !== from && !(n.charm > 0) && !n.undying && Math.hypot(n.x - from.x, n.y - from.y) < reach,
    )
    .sort((a, b) => Math.hypot(a.x - from.x, a.y - from.y) - Math.hypot(b.x - from.x, b.y - from.y));
const touching = (o) => Math.hypot(o.x - p.x, o.y - p.y) < 46;
export function askNature() {
  if (p.dead || p.staggerT > 0) return;
  if (!p.mount) {
    const beast = world.mounts.find((m) => !m.ridden && touching(m)),
      dog = world.dogs.find((d) => d.alive && touching(d) && (d.friend || !d.latched));
    if (beast && getOn(beast)) return;
    if (dog) {
      // A dog big enough to sit on is a wolf.
      if (p.heldDog === dog) p.heldDog = null;
      world.dogs.splice(world.dogs.indexOf(dog), 1);
      const wolf = makeMount('wolf', dog.x, dog.y, { tame: true });
      world.mounts.push(wolf);
      getOn(wolf);
      return;
    }
  }
  if (game.sceneTime < (p.askAt || 0)) return;
  const people = world.ninjas.filter((n) => n.alive && n.charm > 0).length;
  const heard = [
    ...world.dogs.filter((o) => o.alive && !o.friend),
    ...world.bats.filter((o) => o.alive && !o.friend),
    ...world.ninjas.filter(
      (n) => n.alive && !(n.charm > 0) && !n.undying && !n.boss && !n.rival && !n.held && people < MOST,
    ),
  ]
    .filter((o) => (o.x - p.x) * p.face > -24 && Math.hypot(o.x - p.x, o.y - p.y) < 270 && lineOpenForRope(p, o))
    .sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0];
  p.forceT = 0.3;
  ripple(p.x + p.face * 14, p.y - 6, p.face, true, GREEN);
  p.askAt = game.sceneTime + (heard ? ASK_AGAIN : 0.3);
  if (!heard) return;
  world.charms = [...(world.charms || []), { from: p, to: heard, t: 0 }];
  burst(heard.x, heard.y - 8, GREEN, 12, 80);
  if (world.ninjas.includes(heard)) {
    heard.charm = heard.hero ? PEOPLE * 0.6 : PEOPLE;
    knockKeyLoose(heard, p.face);
    loosen(heard, 0.25);
    heard.hp = Math.max(heard.hp, 2);
    sayTo(heard, 'YES…');
    award('MIND CONTROL', 70);
    return;
  }
  if (world.dogs.includes(heard)) {
    if (p.heldDog === heard) p.heldDog = null;
    world.dogs.splice(world.dogs.indexOf(heard), 1);
    world.mounts.push(makeMount('wolf', heard.x, heard.y, { tame: true, face: heard.face }));
  }
  heard.friend = true;
  if (p.batCarrier === heard) {
    heard.carrying = false;
    p.batCarrier = null;
  }
  award('ONE OF OURS', 40);
}

// ---------------------------------------------------------------- those who listened
export function petBite(pet, foe) {
  if (Math.hypot(pet.x - foe.x, pet.y - foe.y) > 26 || game.sceneTime < (pet.biteAt || 0)) return;
  pet.biteAt = game.sceneTime + 0.85;
  const how = strikeFighter(foe, { from: pet, posture: 34, damage: 1, knock: 90, lift: 60 });
  foe.stun = Math.max(foe.stun, 0.35);
  burst(foe.x, foe.y, '#bf3a48', 5, 70);
  if (how === 'killed') award('GOOD BOY', 80);
}
// A friendly bat: at somebody's throat, or over his shoulder.
export function flyPet(b, dt) {
  const foe = hostiles(b, 300)[0],
    x = foe ? foe.x : p.x - p.face * 26 + Math.sin(b.phase * 0.5) * 16,
    y = foe ? foe.y - 8 : p.y - 38 + Math.cos(b.phase * 0.7) * 8,
    gap = Math.hypot(x - b.x, y - b.y) || 1,
    pace = foe ? 270 : Math.min(300, gap * 3.4);
  const ease = 1 - Math.exp(-5 * dt);
  b.vx += (((x - b.x) / gap) * pace - b.vx) * ease;
  b.vy += (((y - b.y) / gap) * pace - b.vy) * ease;
  if (!pointInSolid(b.x + b.vx * dt, b.y, 6) || gap > 500) b.x += b.vx * dt;
  if (!pointInSolid(b.x, b.y + b.vy * dt, 6) || gap > 500) b.y += b.vy * dt;
  if (foe) petBite(b, foe);
}
// Somebody whose mind is not his own: the nearest of his friends is his enemy.
export function allyPlan(n) {
  const foe = hostiles(n, 460)[0],
    at = foe || p,
    gap = at.x - n.x,
    near = foe ? 34 : 62;
  return { aim: { x: at.x, y: at.y }, dir: Math.abs(gap) > near ? Math.sign(gap) : 0, facing: Math.sign(gap) || n.face, pace: 1.05 }; // prettier-ignore
}
export function allyFight(n, dt) {
  n.charm -= dt;
  n.sees = n.token = false;
  n.hitCD = Math.max(0, (n.hitCD || 0) - dt);
  if (n.charm <= 0) {
    n.charm = 0;
    n.move = null;
    n.stun = Math.max(n.stun, 0.9);
    sayTo(n, '?');
    return;
  }
  const foe = hostiles(n, 58)[0];
  if (!n.move) {
    if (!foe || n.hitCD > 0 || n.stun > 0) return;
    const mine = MINDS[n.type].moves.find((name) => !ENEMY_MOVES[name].links);
    n.move = ENEMY_MOVES[mine || 'slash'];
    n.moveT = 0;
    n.struck = false;
    n.face = Math.sign(foe.x - n.x) || n.face;
    return;
  }
  n.moveT += dt * 1.25;
  if (!n.struck && phaseOf(n.move, n.moveT).name === 'active') {
    n.struck = true;
    if (foe) {
      const how = strikeFighter(foe, { from: n, posture: 46, damage: 1, knock: 130, lift: 0 });
      shake(2);
      if (how === 'killed') award('HIS OWN SIDE', 90);
      // They do not take it lying down.
      else if (rand() < 0.4 && --n.hp <= 0) return slashObject(n);
    }
  }
  if (n.moveT < total(n.move)) return;
  n.move = null;
  n.hitCD = 0.55;
}

// ---------------------------------------------------------------- the staff
export function staffUp(full) {
  if (!full) return kitKey(keys.has('ArrowDown') ? 'l' : keys.has('ArrowUp') ? 'u' : 'S');
  if (busy()) return;
  dropString();
  if (startSwordStrike('conjure')) orb(true);
}
export const staffSpell = () => kitKey(keys.has('ArrowUp') ? 'w' : keys.has('ArrowDown') ? 'x' : 'D');
export function orb(big = false) {
  const h = (keys.has('ArrowRight') ? 1 : 0) - (keys.has('ArrowLeft') ? 1 : 0),
    v = !big && !kitGoes('w') ? 0 : keys.has('ArrowUp') ? -0.6 : 0,
    way = h || p.face,
    x = p.x + way * 18,
    y = p.y - 9;
  p.face = way;
  if (pointInSolid(x, y, 2)) return;
  world.playerArrows.push({ x, y, lastX: x, lastY: y, vx: way * (big ? 330 : 420), vy: v * 300, gravity: 0, life: big ? 1.9 : 1.05, r: big ? 9 : 5, damage: big ? 2 : 1, posture: big ? 70 : 34, knock: big ? 220 : 90, orb: big ? 2 : 1, homes: big ? 5 : 3.2, through: big, angle: 0, hitTargets: new Set() }); // prettier-ignore
  makeNoise(p.x, p.y, 140);
}
export const SPELLS = {
  orb: () => orb(),
  // Up they go.
  updraft() {
    ripple(p.x, p.y, p.face, false, GREEN);
    for (const n of hostiles(p, 135)) {
      if ((n.x - p.x) * p.face < -20 || !lineOpenForRope(p, n)) continue;
      loosen(n, 1);
      n.vy = -380 * (n.armored ? 0.6 : 1);
      n.vx = p.face * 70;
      n.onGround = false;
      strainFighter(n, 24);
    }
    shake(3);
  },
  // Out of the floor and round their ankles.
  roots() {
    world.roots = [];
    for (const n of hostiles(p, 190)) {
      if (!n.onGround || Math.abs(n.y - p.y) > 60) continue;
      loosen(n, 1.9);
      n.vx = 0;
      strainFighter(n, 20);
      world.roots.push({ x: n.x, y: n.y + 10, t: 1.9 });
      burst(n.x, n.y + 8, '#5b7a3e', 8, 70);
    }
    award('ROOTED', 15 * world.roots.length);
    shake(3);
  },
};
export function updateDruid(dt) {
  if (world.charms) world.charms = world.charms.filter((q) => (q.t += dt) < 0.4);
  if (world.roots) world.roots = world.roots.filter((q) => (q.t -= dt) > 0);
}
