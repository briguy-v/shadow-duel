// The exchange between blades: posture, broken guards, wounds, clashes and blade
// locks, plus what the fight leaves behind (noise and bodies).
import { clamp, distance } from '../core/math.js';
import { rand } from '../core/rng.js';
import { game, p, world } from '../core/state.js';
import { burst, shake, slowMotion, sparks } from '../draw/effects.js';
import { ragdollFor, stepRagdoll } from '../draw/ragdoll.js';
import { VIOLET, bossFalls } from '../foes/boss.js';
import { say } from '../foes/minds.js';
import { MINDS } from '../foes/profiles.js';
import { fallRival } from '../foes/rival.js';
import { sightClear } from '../foes/senses.js';
import { pointInSolid } from '../room/collision.js';
import { coverLine, fences, guardedLine, lineOf } from './lines.js';
import { award } from './style.js';
import { endMove, hurried, meetBlades, slashObject } from './sword.js';

export const BROKEN_TIME = 1.5;
const LOCK_LIMIT = 2.4;
export const WEARS = 420; // what the Unbroken can take

export const makeNoise = (x, y, r) => world.noises.push({ x, y, r, t: 0.1 });

// ---------------------------------------------------------------- posture
export function breakFighter(n) {
  n.posture = 0;
  n.brokenT = BROKEN_TIME;
  n.move = null;
  n.guard = 0;
  n.token = false;
  say(n, 'BROKEN', 1.3, '#d9a21b');
  sparks(n.x, n.y - 8, Math.sign(n.x - p.x) || 1, 12, '#ffd76a');
  slowMotion(0.12);
  shake(4);
}
export function strainFighter(n, amount) {
  if (n.brokenT > 0 || n.undying) return;
  n.posture -= amount;
  n.postureRest = 1.2;
  if (n.posture <= 0) breakFighter(n);
}
export function openToFeint(n) {
  const mind = MINDS[n.type];
  if (n.brokenT > 0 || n.move) return;
  if (mind.tier >= 3) return say(n, 'HM.', 0.7); // masters do not bite
  if (mind.tier === 0) {
    n.stun = Math.max(n.stun, 0.35);
    say(n, '?!', 0.6);
  } else if (n.guard > 0) {
    n.guard = 0;
    n.guardRest = 0.85;
    say(n, '?!', 0.8);
  }
}
// A tower shield is always up, except while the blade is out past its edge. It does
// not cover the top of its owner's head.
const shielded = (n, from) => n.tower && from.y > n.y - 24 && !(n.move && n.moveT > n.move.windup);
const covers = (n, from) =>
  (n.guard > 0 || shielded(n, from)) && n.stun <= 0 && n.brokenT <= 0 && (from.x - n.x) * n.face > -4;

// One blow against one fighter. Returns 'blocked', 'armour', 'wounded' or 'killed'.
export function strikeFighter(n, { from, posture, damage, knock = 0, lift = 0, pierce = false, again = false }) {
  if ((n.shieldT > 0 && !(again && n.shieldT < 0.4)) || n.leaving > 0) return 'blocked';
  const away = Math.sign(n.x - from.x) || -n.face,
    mind = MINDS[n.type];
  n.alertT = Math.max(n.alertT, 3);
  n.lastSeen ??= { x: from.x, y: from.y };
  if (n.undying) {
    // Steel only rings on it. It neither stops nor slows.
    n.vx += away * knock * 0.25;
    sparks((n.x + from.x) / 2, n.y - 9, -away, 9, '#ffd76a');
    makeNoise(n.x, n.y, 240);
    // It does wear, though. Enough of them and the plate gives, and after that it is only a man.
    n.worn = (n.worn || 0) + posture + damage * 8;
    if (n.worn >= WEARS) {
      Object.assign(n, { undying: false, hp: 1, maxPosture: 60 });
      breakFighter(n);
      n.brokenT = 3.2;
      say(n, 'OH.', 1.6, '#a3222e');
      award('IT BREAKS AFTER ALL', 150);
    } else if (!n.says) say(n, n.worn > WEARS * 0.6 ? 'CRACK' : '...', 0.7, '#a3222e');
    return 'armour';
  }
  const line = from === p && p.move && !p.move.shot && fences(n) ? lineOf(p.move) : null,
    covered = covers(n, from) && !pierce,
    past = covered && line && line !== guardedLine(n);
  if (past) {
    // Round the guard. He will have that line covered next time.
    award('PAST THE GUARD', 40);
    damage = Math.min(damage, 1);
  }
  if (line) coverLine(n, line);
  if (covered && !past) {
    n.vx += away * knock * 0.6;
    sparks((n.x + from.x) / 2, n.y - 7, -away, 8);
    makeNoise(n.x, n.y, 240);
    strainFighter(n, n.guard > 0 ? posture : posture * 0.6);
    // Masters answer a blocked cut at once; others once they have read the rhythm.
    n.blocks = game.sceneTime - (n.blockedAt ?? -9) < 1.4 ? n.blocks + 1 : 1;
    n.blockedAt = game.sceneTime;
    const sharp = mind.tier >= 3 && n.rival !== 1 && (n.rival || n.boss || rand() < 0.55);
    if (n.brokenT <= 0 && !p.onBeat && (sharp || n.blocks >= 2)) n.counter = true; // a true rhythm leaves no gap to answer
    return 'blocked';
  }
  // Swinging into a counter already on its way does not stop it, unless in rhythm.
  if (n.move?.counter && !pierce && !(from === p && p.onBeat)) {
    sparks(n.x, n.y - 7, -away, 5);
    if (!n.rival && !n.boss) strainFighter(n, posture); // it still costs him
    return 'armour';
  }
  n.vx = away * Math.max(knock, Math.abs(n.vx) * 0.4);
  if (lift) {
    n.vy = -lift;
    n.onGround = false;
  }
  // Plate turns every blow until its wearer is broken.
  if (n.invulnerable && n.brokenT <= 0) {
    burst(n.x, n.y - 10, '#c7cddd', 6, 60);
    strainFighter(n, posture);
    return 'armour';
  }
  const { vx } = n,
    end = woundFighter(n, damage + (n.brokenT > 0 ? 1 : 0));
  // Something that keeps coming round does not wait for him to come up for air, or throw him clear.
  if (again && end === 'wounded') Object.assign(n, { vx, guard: 0, stun: Math.max(n.stun, 0.35) });
  return end;
}
export function woundFighter(n, damage) {
  if (n.undying) {
    n.move = null;
    n.stun = 0.8;
    return 'armour';
  }
  n.hp -= n.boss ? Math.min(2, damage) : damage;
  n.move = null;
  n.token = false;
  if (n.hp <= 0 && n.boss) return bossFalls(n);
  if (n.hp <= 0 && n.clone) {
    n.alive = false;
    burst(n.x, n.y, VIOLET, 20, 130);
    burst(n.x, n.y - 6, '#8f8a99', 16, 80);
    return 'wounded';
  }
  if (n.hp <= 0 && n.rival) {
    fallRival(n);
    return 'killed';
  }
  if (n.hp <= 0) {
    slashObject(n);
    return 'killed';
  }
  n.brokenT = 0;
  n.posture = Math.max(n.posture, n.maxPosture * 0.6);
  n.stun = 0.3;
  // Hurt fighters reel out of reach and come up guarded: wounds never chain.
  n.shieldT = 0.55;
  if (n.type === 'berserker' || n.twin) {
    n.rage = true;
    if (!n.twin) say(n, 'RRAH!', 1, '#b3303c');
  } else n.guard = 1;
  n.guardRest = 1.2;
  n.vx = (Math.sign(n.x - p.x) || 1) * 290;
  burst(n.x, n.y - 9, '#bf3a48', 9, 90);
  game.hitStop = Math.max(game.hitStop, 0.045);
  return 'wounded';
}

// ---------------------------------------------------------------- clash and blade lock
export function clash(n) {
  const side = Math.sign(n.x - p.x) || p.face,
    mind = MINDS[n.type],
    weight = p.move?.damage > 1; // the full weight of a heavy cut can lock the blades together
  n.move = null;
  if (hurried()) {
    n.stun = n.undying ? 0 : 0.22;
    strainFighter(n, 14);
    sparks((n.x + p.x) / 2, (n.y + p.y) / 2 - 6, side, 12);
    makeNoise(p.x, p.y, 260);
    game.hitStop = Math.max(game.hitStop, 0.05);
    endMove();
    p.vx = -side * 120;
    n.vx = side * 170;
    p.transformGrace = Math.max(p.transformGrace, 0.12);
    return;
  }
  n.token = false;
  n.stun = n.undying ? 0.9 : 0.5;
  n.vx = side * 150;
  n.lastSlash = p.slashSerial; // this cut has been spent on his blade
  strainFighter(n, 40);
  meetBlades(n);
  game.hitStop = Math.max(game.hitStop, 0.05);
  if (
    weight &&
    mind.tier >= 1 &&
    !n.undying &&
    n.alive &&
    n.brokenT <= 0 &&
    p.onGround &&
    n.onGround &&
    game.sceneTime > game.nextLock
  ) {
    endMove();
    p.guardT = 0;
    p.face = side;
    n.face = -side;
    n.stun = 0;
    game.lock = { n, t: 0, meter: 0.5, press: false };
  }
}
// Each press of the sword key shoves the lock toward the enemy.
export function updateLock(dt) {
  const lock = game.lock;
  if (!lock) return false;
  const { n } = lock,
    side = Math.sign(n.x - p.x) || p.face;
  if (p.dead || !n.alive || distance(n, p) > 80) {
    game.lock = null;
    return false;
  }
  lock.t += dt;
  lock.meter -= (0.2 + 0.07 * MINDS[n.type].tier) * dt;
  if (lock.press) {
    lock.press = false;
    lock.meter += 0.11;
    lock.shove = 0.09;
    sparks((n.x + p.x) / 2, n.y - 9, side, 2);
  }
  lock.shove = Math.max(0, (lock.shove || 0) - dt);
  p.transformGrace = Math.max(p.transformGrace, 0.1); // nobody may stab either duellist mid-lock
  p.vx = p.vy = n.vx = n.vy = 0;
  const middle = (n.x + p.x) / 2;
  if (!pointInSolid(middle - side * 15, p.y - 4, 8)) p.x += (middle - side * 15 - p.x) * Math.min(1, dt * 12);
  if (!pointInSolid(middle + side * 15, n.y - 4, 8)) n.x += (middle + side * 15 - n.x) * Math.min(1, dt * 12);
  const won = lock.meter >= 1 || (lock.t > LOCK_LIMIT && lock.meter >= 0.5);
  if (!won && lock.meter > 0 && lock.t <= LOCK_LIMIT) return true;
  game.lock = null;
  game.nextLock = game.sceneTime + 4;
  shake(4);
  if (won) {
    award('LOCK WON', 70);
    n.vx = side * 200;
    breakFighter(n);
  } else {
    p.vx = -side * 260;
    p.staggerT = 0.35;
    p.transformGrace = 0.3;
    p.posture = Math.max(20, p.posture - 30);
  }
  return true;
}

// ---------------------------------------------------------------- bodies
const BIG = new Set(['heavy', 'mountain', 'avalanche', 'execute', 'meteor', 'millstone', 'hammer', 'staffdrop', 'comet', 'maelstrom', 'tiger']); // prettier-ignore
const ROUND = new Set(['orbit', 'wheel', 'wolf', 'pirouette', 'propeller', 'cyclone', 'stafforbit', 'tempest', 'spinwhip', 'leafspin', 'crescent']); // prettier-ignore
function howDied(n) {
  const by = n.hitBy;
  if (by === 'dagger') return 'slit';
  if (BIG.has(by)) return n.armored ? 'spun' : 'big';
  if (ROUND.has(by)) return 'spun';
  return ['hand', 'arrow', 'shot', 'blast', 'mind', 'bite'].includes(by) ? by : by ? 'cut' : 'fall';
}
export function fallenBody(n) {
  world.bodies.push({
    x: n.x,
    y: n.y,
    vx: clamp(n.vx * 0.9 + (Math.sign(n.x - p.x) || 1) * 70, -300, 300),
    vy: Math.min(-120, n.vy),
    face: n.face,
    type: n.type,
    armored: n.armored,
    invulnerable: n.invulnerable,
    undying: n.undying,
    hero: n.hero,
    bare: n.swordLost,
    age: 0,
    ragdoll: null,
    settled: false,
    foundBy: [],
  });
  ragdollFor(world.bodies.at(-1), howDied(n), Math.sign(n.x - p.x) || 1);
  n.hitBy = null;
  if (world.bodies.length > 14) world.bodies.shift();
  // Anyone who watches a comrade fall reacts to it.
  for (const m of world.ninjas) {
    if (!m.alive || m === n || distance(m, n) > 300 || !sightClear(m, n)) continue;
    if (p.sneaking && (n.x - m.x) * m.face < 0) continue; // it happened behind him, and quietly
    m.alertT = Math.max(m.alertT, 3);
    m.lastSeen = { x: p.x, y: p.y };
    if (MINDS[m.type].tier === 0) {
      m.panicT = 1.9;
      say(m, '!!', 1.2);
    }
  }
}
export function updateBodies(dt) {
  for (const b of world.bodies) {
    b.age += dt;
    if (b.ragdoll) stepRagdoll(b.ragdoll, dt);
    if (b.settled) continue;
    b.vy = Math.min(600, b.vy + 760 * dt);
    if (!pointInSolid(b.x + b.vx * dt, b.y - 4, 6))
      b.x = clamp(b.x + b.vx * dt, world.playfield.x + 20, world.playfield.x + world.playfield.width - 20);
    else b.vx = 0;
    const next = b.y + b.vy * dt;
    if (b.vy > 0 && (pointInSolid(b.x, next + 9, 2) || onLedge(b, next))) {
      b.settled = true;
      b.vx = 0;
    } else b.y = next;
    if (b.y > 1100) b.settled = true;
  }
  for (const noise of world.noises) noise.t -= dt;
  world.noises = world.noises.filter((q) => q.t > 0);
}
const onLedge = (b, next) =>
  world.oneways.some(
    (o) => b.x > o.bounds.minX && b.x < o.bounds.maxX && b.y + 9 <= o.bounds.minY + 2 && next + 9 >= o.bounds.minY,
  );
