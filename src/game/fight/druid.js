import { makeBat } from '../core/actors.js';
import { distance } from '../core/math.js';
import { game, keys, p, world } from '../core/state.js';
import { burst, shake } from '../draw/effects.js';
import { sayTo } from '../foes/druid-foe.js';
import { MINDS } from '../foes/profiles.js';
import { pointInSolid } from '../room/collision.js';
import { knockKeyLoose } from '../room/missions.js';
import { lineOpenForRope } from '../room/rope.js';
import { strainFighter, strikeFighter } from './duel.js';
import { busy, kitKey, loosen, ripple } from './heroes.js';
import { dropString } from './kits.js';
import { getOn, makeMount } from './mounts.js';
import { ENEMY_MOVES, phaseOf, total } from './moves.js';
import { award } from './style.js';
import { slashObject, startSwordStrike } from './sword.js';
import {
  asked,
  batFlies,
  freeThrall,
  led,
  personShot,
  play,
  stopPlaying,
  takeThrall,
  thrall,
  updateThrall,
} from './thrall.js';

// The druid. One creature at a time does as he asks (thrall.js): tap A at it, and hold A to be it.
// Tap A beside something with a back on it for a ride.
const ASK_AGAIN = 0.5,
  HOLD = 0.2; // A held this long is not a tap
export const GREEN = '#6fce7a';
export const hostiles = (from, reach) =>
  world.ninjas
    .filter(
      (n) => n.alive && n !== from && !(n.charm > 0) && !n.undying && Math.hypot(n.x - from.x, n.y - from.y) < reach,
    )
    .sort((a, b) => Math.hypot(a.x - from.x, a.y - from.y) - Math.hypot(b.x - from.x, b.y - from.y));
// What an animal of his goes for: whoever is nearest, on two legs or four or none.
export const quarries = (from, reach) =>
  [...hostiles(from, reach), ...world.dogs, ...world.bats]
    .filter((o) => o.alive && !o.friend && o !== from && Math.hypot(o.x - from.x, o.y - from.y) < reach)
    .sort((a, b) => Math.hypot(a.x - from.x, a.y - from.y) - Math.hypot(b.x - from.x, b.y - from.y));
const touching = (o) => Math.hypot(o.x - p.x, o.y - p.y) < 46;
const seat = () => world.mounts.find((m) => !m.ridden && touching(m) && !(m.bolt > 0) && !m.leaving);
export function askDown() {
  if (p.dead || p.staggerT > 0) return;
  p.askedAt = game.sceneTime;
  // Something to ride, or somebody already his: a tap and a hold mean different things.
  if (!p.mount && !seat() && !thrall()) askNature();
}
export function askUp() {
  const held = game.sceneTime - (p.askedAt ?? -9),
    tapped = p.askedAt >= 0 && held < HOLD && !p.playing;
  p.askedAt = -1;
  if (p.playing) return stopPlaying();
  if (!tapped || p.dead || p.mount) return;
  const beast = seat();
  if (beast) {
    if (thrall()?.o !== beast) freeThrall();
    p.thrall = null;
    getOn(beast);
  } else if (thrall()) askNature();
}
// Any part of them will do.
const inSight = (o) => lineOpenForRope(p, o) || lineOpenForRope({ x: p.x, y: p.y - 12 }, { x: o.x, y: o.y - 14 });
export function askNature() {
  if (p.dead || p.staggerT > 0 || p.mount || game.sceneTime < (p.askAt || 0)) return;
  const now = thrall()?.o;
  const heard = [
    ...world.dogs.filter((o) => o.alive),
    ...world.bats.filter((o) => o.alive),
    ...world.mounts.filter((o) => !o.ridden && !o.leaving),
    ...world.ninjas.filter((n) => n.alive && !n.undying && !n.boss && !n.rival && !n.held),
  ]
    .filter((o) => o !== now && (o.x - p.x) * p.face > -24 && distance(o, p) < 280 && inSight(o))
    .sort((a, b) => distance(a, p) - distance(b, p))[0];
  p.forceT = 0.3;
  ripple(p.x + p.face * 14, p.y - 6, p.face, true, GREEN);
  p.askAt = game.sceneTime + (heard ? ASK_AGAIN : 0.25);
  if (!heard) return;
  world.charms = [...(world.charms || []), { from: p, to: heard, t: 0 }];
  burst(heard.x, heard.y - 8, GREEN, 12, 80);
  if (world.ninjas.includes(heard)) {
    takeThrall(heard, 'person');
    knockKeyLoose(heard, p.face);
    loosen(heard, 0.2);
    sayTo(heard, 'YES…');
    award('MIND CONTROL', 60);
  } else if (world.bats.includes(heard)) {
    if (p.batCarrier === heard) {
      heard.carrying = false;
      p.batCarrier = null;
    }
    takeThrall(heard, 'bat');
    award('ONE OF OURS', 40);
  } else {
    let beast = heard;
    if (world.dogs.includes(heard)) {
      // A dog big enough to sit on is a wolf.
      if (p.heldDog === heard) p.heldDog = null;
      world.dogs.splice(world.dogs.indexOf(heard), 1);
      beast = makeMount('wolf', heard.x, heard.y, { wild: true, face: heard.face });
      world.mounts.push(beast);
    }
    takeThrall(beast, 'mount');
    award('ONE OF OURS', 40);
  }
}

// ---------------------------------------------------------------- those who listened
export function petBite(pet, foe) {
  if (Math.hypot(pet.x - foe.x, pet.y - foe.y) > 26 || game.sceneTime < (pet.biteAt || 0)) return;
  pet.biteAt = game.sceneTime + (pet.swarm ? 2.1 : 0.85);
  if (!world.ninjas.includes(foe)) {
    if (p.heldDog === foe) p.heldDog = null;
    slashObject(foe);
    return award('GOOD BOY', 40);
  }
  foe.hitBy = 'bite';
  const how = strikeFighter(foe, { from: pet, posture: pet.swarm ? 18 : 34, damage: 1, knock: 90, lift: 60 });
  foe.stun = Math.max(foe.stun, 0.35);
  burst(foe.x, foe.y, '#bf3a48', 5, 70);
  if (how === 'killed') award('GOOD BOY', 80);
}
// A friendly bat: at somebody's throat, or over his shoulder.
export function flyPet(b, dt) {
  if (led(b)) return batFlies(b, dt);
  // A swarm does not all go for the same man.
  const near = quarries(b, 620),
    foe = near[b.swarm ? b.place % near.length : 0],
    [dx, dy] = b.swarm ? [(b.place - 2.5) * 15, b.place % 2 ? -16 : 0] : [0, 0],
    x = foe ? foe.x + dx * 0.3 : p.x + dx - p.face * 26 + Math.sin(b.phase * 0.5) * 16,
    y = foe ? foe.y - 8 : p.y + dy - 38 + Math.cos(b.phase * 0.7) * 8,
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
  n.sees = n.token = false;
  n.hitCD = Math.max(0, (n.hitCD || 0) - dt);
  const mine = led(n),
    foe = hostiles(n, 58)[0];
  if (mine && personShot(n)) return;
  if (!n.move) {
    if (n.hitCD > 0 || n.stun > 0 || !(mine ? asked(n, 'strikeAt') : foe)) return;
    n.strikeAt = -9;
    const known = MINDS[n.type].moves.find((name) => !ENEMY_MOVES[name].links);
    n.move = ENEMY_MOVES[known || 'slash'];
    n.moveT = 0;
    n.struck = false;
    if (foe) n.face = Math.sign(foe.x - n.x) || n.face;
    return;
  }
  n.moveT += dt * 1.25;
  if (!n.struck && phaseOf(n.move, n.moveT).name === 'active') {
    n.struck = true;
    if (foe) {
      const how = strikeFighter(foe, { from: n, posture: mine ? 70 : 46, damage: 1, knock: 130, lift: 0 });
      shake(2);
      if (how === 'killed') award('HIS OWN SIDE', 90);
    }
  }
  if (n.moveT < total(n.move)) return;
  n.move = null;
  n.hitCD = mine ? 0.12 : 0.55;
}

// ---------------------------------------------------------------- the staff
// He throws nothing and shoots nothing: it is all in the stick.
export function staffUp(full) {
  if (!full) return kitKey(keys.has('ArrowDown') ? 'l' : keys.has('ArrowUp') ? 'u' : 'S');
  if (busy()) return;
  dropString();
  startSwordStrike('stafforbit');
}
export const staffSpell = () => kitKey(keys.has('ArrowUp') ? 'w' : keys.has('ArrowDown') ? 'x' : 'D');
export const SPELLS = {
  // Six of them, for a few seconds, and they need no telling.
  swarm() {
    for (const b of world.bats) if (b.swarm) b.swarm = 0.01;
    ripple(p.x, p.y - 20, p.face, false, GREEN);
    for (let place = 0; place < 6; place++) {
      const a = (place / 6) * Math.PI * 2;
      world.bats.push({
        ...makeBat(p.x + Math.cos(a) * 16, p.y - 16 + Math.sin(a) * 9),
        ...{ friend: true, swarm: 7.5, place, phase: place * 1.3, vx: Math.cos(a) * 200, vy: Math.sin(a) * 160 - 60 },
      });
    }
    shake(4);
  },
  // Up they go.
  updraft() {
    ripple(p.x, p.y, p.face, false, GREEN);
    for (const n of hostiles(p, 110)) {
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
    for (const n of hostiles(p, 120)) {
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
  if (p.askedAt >= 0 && !p.playing && !p.mount && game.sceneTime - p.askedAt > HOLD) {
    const beast = seat();
    if (thrall()) play();
    else if (beast) takeThrall(beast, 'mount');
    else if (!(p.staggerT > 0)) askNature(); // still reaching, until something answers
  }
  updateThrall(dt);
  if (world.charms) world.charms = world.charms.filter((q) => (q.t += dt) < 0.4);
  if (world.roots) world.roots = world.roots.filter((q) => (q.t -= dt) > 0);
}
