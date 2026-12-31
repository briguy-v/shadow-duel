// How each fighter thinks. ninjas.js moves bodies; this file decides what they want.
//
//   tier 0  novice    overcommits, never guards, panics, forgets the mines
//   tier 1  trained   guards in turns, spaces properly, calls out what they see
//   tier 2  cunning   works round to your back, waits for mistakes, fakes attacks
//   tier 3  master    remembers what you repeat, counters it, and varies the answer
import { pointInSolid } from './collision.js';
import { depth } from './endless.js';
import { coverLine, habitLine } from './lines.js';
import { clamp, distance } from './math.js';
import { isSliding } from './movement.js';
import { ENEMY_MOVES, phaseOf } from './moves.js';
import { MINDS } from './profiles.js';
import { rand } from './rng.js';
import { hasAlert, hasVisual, playerAtUntouchedSpawn, sightClear } from './senses.js';
import { game, hidden, hiddenFrom, p, unseen, world } from './state.js';
import { moveTime } from './sword.js';
import { quarry } from './thrall.js';

export function say(n, text, time = 0.8, color = '#3a3642') {
  n.says = { text, t: time, max: time, color };
}

// ---------------------------------------------------------------- what the player keeps doing
// A family of openings used three times in the last four is a habit.
export function playerHabit() {
  const recent = world.strikes.filter((s) => game.sceneTime - s.t < 9).slice(-4);
  const count = {};
  for (const s of recent) count[s.family] = (count[s.family] || 0) + 1;
  return Object.keys(count).find((family) => count[family] >= 3) || null;
}
function defenceHabit() {
  const recent = world.defences.slice(-3);
  return recent.length === 3 && recent.every((d) => d === recent[0]) ? recent[0] : null;
}

// ---------------------------------------------------------------- the squad
// Only token holders may attack. Everybody else circles, guards and waits.
export function updateSquad(dt) {
  const limit = world.boss ? 1 : world.sandbox || game.levelIndex >= 6 || depth() >= 3 ? 2 : 1;
  let held = 0;
  for (const n of world.ninjas) {
    n.tokenT = Math.max(0, (n.tokenT || 0) - dt);
    if (n.token && (!n.alive || n.brokenT > 0 || n.swordLost || !(n.alertT > 0) || (n.tokenT <= 0 && !n.move)))
      n.token = false;
    if (n.token) held++;
  }
  if (held >= limit || p.dead || unseen()) return;
  const ready = world.ninjas
    .filter(
      (n) =>
        n.alive &&
        !n.token &&
        !MINDS[n.type].ranged &&
        !n.undying &&
        n.sees &&
        !n.swordLost &&
        n.attackCD <= 0 &&
        n.stun <= 0 &&
        n.brokenT <= 0 &&
        !(n.panicT > 0) &&
        distance(n, p) < 210,
    )
    .sort((a, b) => distance(a, p) - distance(b, p));
  for (const n of ready.slice(0, limit - held)) {
    n.token = true;
    n.tokenT = 3.2;
  }
}

// ---------------------------------------------------------------- perception
export function perceive(n, dt) {
  const m = MINDS[n.type],
    escort = world.escort,
    archer = MINDS[n.type].ranged;
  const escortTarget =
    escort?.rescued && escort.alive && distance(n, escort) < 205 && distance(n, escort) < distance(n, p) * 1.15
      ? escort
      : null;
  // What the druid has taken is as good as the druid.
  const taken = !escortTarget && p.who === 'druid' && !(n.charm > 0) && !hidden() ? quarry(n) : null;
  n.prey = escortTarget || taken;
  if (taken) n.alertT = Math.max(n.alertT, 2);
  const foe = n.prey || p,
    dx = foe.x - n.x,
    dy = foe.y - n.y,
    range = Math.hypot(dx, dy);
  const settling = playerAtUntouchedSpawn() && game.sceneTime < (archer ? 0.9 : 0.6);
  const quiet = p.crouching || p.guardT > 0;
  const looking = archer ? range < (quiet ? 300 : 620) && sightClear(n, p) : hasVisual(n, p, quiet ? 170 : 355);
  const raw = !settling && !p.dead && !hiddenFrom(n) && looking;
  const before = n.alertT > 0;
  n.suspicion = clamp(n.suspicion + (raw ? dt * 2.05 : -dt * 0.95), 0, 1);
  n.sees = raw && n.suspicion >= m.notice;
  if (raw && !n.sees && !before && n.suspicion > 0.12 && !n.says) say(n, '?', 0.5);
  if (n.sees) {
    n.alertT = 2.6;
    n.lastSeen = { x: p.x, y: p.y };
    if (!before) {
      say(n, '!', 0.7, '#b3303c');
      // Trained fighters shout; novices are too startled to.
      if (m.tier >= 1)
        for (const ally of world.ninjas)
          if (ally !== n && ally.alive && ally.alertT <= 0 && distance(ally, n) < 260) {
            ally.search = { x: p.x, y: p.y, t: 4 };
            say(ally, '?', 0.7);
          }
    }
  } else n.alertT = Math.max(0, n.alertT - dt);
  // Once it has seen you it always knows the way, unless you vanish.
  if (n.undying && n.alertT > 0 && !hiddenFrom(n)) {
    n.alertT = 2.6;
    n.lastSeen = { x: p.x, y: p.y };
  }
  // Unaware fighters still have ears, and eyes for a body on the floor.
  if (n.alertT <= 0) {
    const heard = world.noises.find((q) => Math.hypot(q.x - n.x, q.y - n.y) < q.r);
    if (heard && !n.search) say(n, '?', 0.8);
    if (heard) n.search = { x: heard.x, y: heard.y, t: 4 };
    const body = world.bodies.find(
      (b) =>
        b.settled && !b.foundBy.includes(n) && distance(b, n) < 210 && (b.x - n.x) * n.face > 0 && sightClear(n, b),
    );
    if (body) {
      body.foundBy.push(n);
      n.search = { x: body.x, y: body.y, t: m.tier === 0 ? 3 : 5 };
      n.stun = Math.max(n.stun, 0.4); // the moment it sinks in
      say(n, '...', 1.1);
    }
  }
  const retrieving = !!(n.swordLost && n.thrownSword);
  const told = hasAlert() && distance(n, world.alert) < 720;
  return {
    foe,
    dx,
    dy,
    range,
    retrieving,
    escortTarget: n.prey,
    sees: n.sees || !!taken,
    told,
    hostile: n.sees || n.alertT > 0 || told || retrieving || !!n.prey,
  };
}

// ---------------------------------------------------------------- choosing
export function beginMove(n, name, { feint = false, quick = 1 } = {}) {
  const base = ENEMY_MOVES[name];
  n.move = quick === 1 ? base : { ...base, windup: base.windup * quick };
  n.moveT = 0;
  n.moveHit = false;
  n.stepped = false;
  n.feint = feint;
  n.committed = false;
  n.guard = 0;
  n.face = Math.sign((n.prey || p).x - n.x) || n.face;
}
function pickMove(n, m, s) {
  if (n.twin && rand() < 0.45) return 'rend'; // both hands
  if (n.type === 'jetninja' && s.dy > 60) return 'dive';
  // The chain has a length for each distance.
  if (n.type === 'sickle') return s.range < 84 ? 'whirl' : s.range > 122 || rand() < 0.4 ? 'cast' : 'lash';
  if (m.tier >= 3 && !n.undying) {
    const habit = defenceHabit();
    if (habit === 'guard') return rand() < 0.5 ? 'boot' : 'sunder'; // hides behind the guard: go through it
    if (habit === 'slide') return 'ankle';
    if (habit === 'jump' || habit === 'parry') return n.type === 'knight' ? 'cleave' : 'slash';
  }
  const list = (n.rival ? m.moves.slice(0, n.rival + 2) : m.moves).filter(
    (name) =>
      name !== 'dive' && !(name === 'lunge' && s.range < 50) && !(ENEMY_MOVES[name].heavy && Math.abs(p.vx) > 120),
  );
  // Never the same thing twice running, unless it is all they know.
  const fresh = list.filter((name) => name !== n.lastMove);
  const pool = m.tier > 0 && fresh.length ? fresh : list;
  return pool[Math.floor(rand() * pool.length)];
}
// The openings a cunning fighter waits for.
const playerIsOpen = (n) =>
  (n.x - p.x) * p.face < 0 ||
  p.staggerT > 0 ||
  (p.move && phaseOf(p.move, moveTime()).name === 'recover') ||
  p.charge > 0.2 ||
  world.ninjas.some((o) => o !== n && o.alive && o.move);

// The rival sharpens with every meeting; everyone else is always at their best.
const keenness = (n) => (n.rival ? 0.4 + n.rival * 0.14 : 1);
function react(n, m, s) {
  if (
    n.undying ||
    !p.move ||
    p.slashSerial === n.seenSerial ||
    p.move.shot || // it is the bullet that matters: see wary()
    s.range > (p.move.links ? 170 : 96) ||
    Math.abs(s.dy) > 60
  )
    return;
  n.seenSerial = p.slashSerial;
  const edge = keenness(n);
  if (m.tier === 0) return;
  if (n.move) {
    const early = m.tier < 3 && !n.committed && !n.move.heavy && n.moveT < n.move.windup * 0.7;
    if (early && rand() < m.reflex) {
      n.move = null;
      n.guard = 0.45;
      n.attackCD = 0.25;
    }
    return;
  }
  // Kicked once, he knows what the raised knee means.
  if (p.move.boot) {
    if (m.tier >= 2 && game.sceneTime - (n.bootedAt ?? -9) < 5 && rand() < 0.75) hopBack(n, s);
    return;
  }
  const habit = playerHabit(),
    known = habit && habit === p.move.family && !['execute', 'riposte'].includes(habit);
  // The rival also recognises what you leaned on last time, more often than not.
  const recalled = n.learned && n.learned === p.move.family && rand() < 0.55;
  // The ones who are only passing through do not always notice.
  if (((known && (n.rival || n.boss || rand() < 0.5)) || recalled) && m.tier >= 2) {
    say(n, 'READ', 0.8, '#7a3fa0');
    if (m.tier >= 3) {
      n.guard = 0.5;
      n.counter = true;
    } else hopBack(n, s);
    return;
  }
  // The same line twice running is one he is waiting on.
  const habit2 = m.tier >= 3 && (n.rival || n.boss || rand() < 0.6) && habitLine();
  if (habit2) {
    coverLine(n, habit2);
    if (rand() < 0.35 * edge) n.counter = true;
  }
  if (n.evadeCD <= 0 && rand() < m.evade * 0.6) hopBack(n, s);
  else if (rand() < (habit2 ? 0.95 : m.reflex * edge)) n.guard = Math.max(n.guard, 0.4);
}
// An arrow or a bullet on its way to somebody who is looking. He gets one chance at each: up
// with the blade, or out of the way.
function wary(n, m, s) {
  if (m.tier < 1 || n.undying || n.move || n.stun > 0 || !(n.sees || n.alertT > 0)) return;
  for (const a of world.playerArrows) {
    if (a.wary?.includes(n)) continue;
    const dx = n.x - a.x,
      dy = n.y - a.y,
      far = Math.hypot(dx, dy);
    if (far > (a.slug ? 120 : 170) || dx * a.vx + dy * a.vy < 0 || (a.x - n.x) * n.face < 0) continue;
    (a.wary ??= []).push(n);
    const chance = Math.max(m.reflex, m.evade * 0.6) * keenness(n) * (a.slug ? 0.55 : 0.85) * (a.ambush ? 0 : 1);
    if (rand() > chance) continue;
    if (m.reflex > 0 && rand() < 0.75) n.guard = Math.max(n.guard, 0.45);
    else hopBack(n, s);
  }
}
export function hopBack(n, s) {
  const away = -Math.sign(s.dx) || -n.face;
  if (
    !n.onGround ||
    pointInSolid(n.x + away * 40, n.y - 6, 7) ||
    !(pointInSolid(n.x + away * 55, n.y + 24, 6) || pointInSolid(n.x + away * 55, n.y + 48, 6))
  )
    return;
  n.vx = away * 290;
  n.vy = -150;
  n.onGround = false;
  n.guard = 0;
  n.evadeT = 0.3;
  n.evadeCD = 1.5;
}

const staple = (m) => (m.moves.includes('slash') ? 'slash' : m.moves[0]);

// Nobody good fights the same way for long. He comes at you, or sits behind his guard and waits
// for a mistake, or keeps moving; and changes his mind every few seconds.
export const MOODS = {
  press: { rest: 0.55, guard: 0.35, evade: 0.1, spacing: [46, 78], chainChance: 0.75, call: 'COME ON' },
  wait: { rest: 1.5, guard: 0.95, evade: 0.1, spacing: [58, 92], punish: 0.9, call: 'WELL?' },
  dance: { rest: 0.9, guard: 0.3, evade: 0.75, spacing: [92, 140], feint: 0.45, call: 'KEEP UP' },
};
function mood(n, m, dt) {
  if (m.tier < 3 || n.undying) return m;
  if ((n.moodT = (n.moodT ?? 0) - dt) <= 0) {
    const others = Object.keys(MOODS).filter((q) => q !== n.mood);
    n.mood = others[Math.floor(rand() * others.length)];
    n.moodT = 2.6 + rand() * 2.6;
    if (n.rival && !n.says && rand() < 0.5) say(n, MOODS[n.mood].call, 0.9, '#4b3a86');
  }
  return { ...m, ...MOODS[n.mood], rest: m.rest };
}
// Returns where the fighter wants to be: {aim, dir?, pace?}. An explicit dir overrides pathing.
export function decide(n, s, dt) {
  const m = mood(n, MINDS[n.type], dt),
    toward = Math.sign(s.dx) || n.face,
    foe = { x: s.foe.x + (s.foe.vx || 0) * 0.14, y: s.foe.y },
    hold = { aim: { x: n.x, y: n.y }, dir: 0 };
  n.guard = Math.max(0, n.guard - dt);
  n.guardRest = Math.max(0, n.guardRest - dt);
  n.evadeCD = Math.max(0, n.evadeCD - dt);
  n.evadeT = Math.max(0, n.evadeT - dt);
  n.panicT = Math.max(0, n.panicT - dt);
  if (n.brokenT > 0 || n.stun > 0) return ((n.intent = 'reeling'), hold);
  if (n.move && s.sees) react(n, m, s); // second thoughts are possible early in a wind-up
  if (n.move) return ((n.intent = 'attack'), hold);
  if (n.evadeT > 0) return ((n.intent = 'evade'), hold);
  if (n.throwWindup > 0 || n.psi?.mode || n.psi?.gone > 0) return hold;

  if (n.panicT > 0 || (n.swordLost && !n.thrownSword)) {
    // Fleeing or disarmed: keep away, but a cornered fighter has nowhere to go.
    n.intent = 'flee';
    if (s.range > 230 && !(n.panicT > 0)) return { ...hold, dir: 0 };
    return { aim: { x: n.x - toward * 120, y: n.y }, dir: -toward, pace: 1.15, reckless: true };
  }
  if (s.retrieving) return ((n.intent = 'recover'), { aim: { x: n.thrownSword.x, y: n.thrownSword.y } });
  if (!s.hostile) return patrol(n, dt);
  n.search = null;
  if (m.ranged) {
    wary(n, m, s);
    return kite(n, m, s, toward);
  }

  react(n, m, s);
  wary(n, m, s);
  // Somebody has got inside the spear.
  if ((n.type === 'spearman' || n.type === 'sickle') && s.range < 46 && n.evadeCD <= 0 && rand() < dt * 2.2)
    hopBack(n, s);
  if (n.evadeT > 0) return hold;
  const level = Math.abs(s.dy) < 46,
    engaged = (s.sees || s.escortTarget) && level && s.range < 190;
  const underAttack = p.move && s.range < 90 && phaseOf(p.move, moveTime()).name !== 'recover';
  // A fumbled rhythm is the opening a master waits for.
  if (m.tier >= 3 && !n.undying && p.missed && p.slashCD > 0.08 && s.range < 86 && (n.rival || 9) > 1) n.counter = true;
  if (n.counter && underAttack) n.guard = Math.max(n.guard, 0.1); // hold the guard until their blade is spent
  if (n.counter && !underAttack && s.range < 86 && level) {
    // Straight out of the guard, faster than usual.
    n.counter = false;
    beginMove(n, n.type === 'knight' ? 'cleave' : m.tier >= 3 ? 'return' : staple(m), {
      quick: m.tier >= 3 ? 0.72 : 0.7,
    });
    n.committed = true;
    n.move = { ...n.move, counter: true }; // a wild swing cannot clash its way out of this
    return hold;
  }
  // A cut that fell short leaves its owner open: step in while they recover.
  if (
    m.punish &&
    engaged &&
    n.token &&
    n.onGround &&
    n.punished !== p.slashSerial &&
    p.move &&
    !p.strikeLanded &&
    s.range > 40 &&
    s.range < 104 &&
    phaseOf(p.move, moveTime()).name === 'recover'
  ) {
    n.punished = p.slashSerial;
    if (rand() < m.punish * keenness(n)) {
      n.lastMove = s.range > 66 && m.moves.includes('lunge') ? 'lunge' : staple(m);
      beginMove(n, n.lastMove, { quick: 0.85 });
      return hold;
    }
  }
  if (!engaged) {
    n.intent = 'pursue';
    const seen = s.sees || s.escortTarget;
    return { aim: seen ? foe : s.told ? world.alert : n.lastSeen || { x: n.homeX, y: n.homeY } };
  }

  // Guards go up and down in readable beats rather than flickering.
  if (m.guard && n.guard <= 0 && n.guardRest <= 0 && s.range < 100) {
    n.guard = 0.45 + m.guard * 0.75;
    n.guardRest = n.guard + 0.3 + (1 - m.guard) * 0.9;
  }
  const mayAttack = n.token || n.undying || s.escortTarget;
  if (mayAttack && n.attackCD <= 0 && !(n.pending > 0)) {
    n.waited = (n.waited || 0) + dt;
    const patient = m.tier === 2 && !playerIsOpen(n) && n.waited < 1.6;
    // Nobody sensible starts a slow cut inside a fast one.
    const crowded = m.tier >= 1 && p.move && s.range < 80 && phaseOf(p.move, moveTime()).name !== 'recover';
    const rushing =
      m.moves.includes('lunge') && s.range > 74 && s.range < 112 && n.lastMove !== 'lunge' && rand() < dt * 5;
    // A spear is set early against anyone charging it.
    const braced = n.type === 'spearman' ? Math.max(0, -p.vx * toward) * 0.2 : 0;
    if ((s.range < m.range + braced || rushing) && !patient && !crowded && sightClear(n, s.foe)) {
      n.waited = 0;
      const name = rushing ? 'lunge' : pickMove(n, m, s);
      n.lastMove = name;
      // One fake at a time: the next one is real, whatever he has learned.
      const fake = !n.faked && rand() < (m.tier >= 3 && defenceHabit() === 'parry' ? 0.7 : m.feint);
      n.faked = fake;
      beginMove(n, name, { feint: fake });
      return hold;
    }
    n.intent = 'press';
    if (m.tier === 2 && patient) return flank(n, m, s, toward);
    return { aim: foe, dir: s.range > m.range * 0.8 ? toward : 0, pace: m.tier === 0 ? 1.15 : 1 };
  }
  // With a friend already in front of you, a trained ninja takes the other side.
  const crowdedSide =
    m.tier === 1 && world.ninjas.some((o) => o !== n && o.alive && o.sees && (o.x - p.x) * (n.x - p.x) > 0 && o.token);
  if (m.tier === 2 || crowdedSide) return flank(n, m, s, toward);
  n.intent = 'circle';
  return keepSpacing(n, m, s, toward);
}

function keepSpacing(n, m, s, toward) {
  // Offset per fighter, so a group spreads out instead of stacking up.
  const slot = (world.ninjas.indexOf(n) % 3) * 22,
    [near, far] = m.spacing;
  let dir = 0;
  if (s.range < near + slot * 0.6) dir = -toward;
  else if (s.range > far + slot) dir = toward;
  else
    dir =
      Math.sin(game.sceneTime * 1.7 + n.homeX) > 0.45
        ? toward
        : Math.sin(game.sceneTime * 1.7 + n.homeX) < -0.55
          ? -toward
          : 0;
  return {
    aim: { x: n.x + dir * 60, y: n.y },
    dir,
    pace: s.range < near * 0.7 ? 0.95 : 0.45,
    facing: toward,
    cautious: true,
  };
}
function flank(n, m, s, toward) {
  // Behind the player is the only place worth standing.
  const behind = (n.x - p.x) * p.face < 0;
  if (behind) {
    n.intent = 'stalk';
    return keepSpacing(n, m, s, toward);
  }
  n.intent = 'flank';
  const target = p.x - p.face * 78;
  // Vault over rather than walking through the blade.
  if (
    n.onGround &&
    s.range < 84 &&
    n.jumpCD <= 0 &&
    !pointInSolid(n.x + toward * 20, n.y - 70, 9) &&
    !pointInSolid(target, p.y - 4, 8)
  ) {
    n.vy = -455;
    n.vx = toward * 235;
    n.onGround = false;
    n.jumpCD = 1.6;
    n.vault = 0.5;
  }
  if (n.vault > 0) return { aim: { x: target, y: n.y }, dir: toward, pace: 1.1 };
  return keepSpacing(n, m, s, toward);
}
function kite(n, m, s, toward) {
  n.intent = 'archer';
  if (n.type === 'gunslinger') {
    if (s.sees && s.range < 74 && n.evadeCD <= 0 && rand() < m.evade * 0.1) hopBack(n, s);
    if (n.evadeT > 0) return { aim: { x: n.x, y: n.y }, dir: 0 };
    if (n.gun?.aim > 0 || n.gun?.left > 0) return { aim: { x: n.x, y: n.y }, dir: 0 }; // feet still to shoot
    if (s.sees && s.range > 170 && s.range < 380) return keepSpacing(n, { spacing: [190, 330] }, s, toward);
  }
  if (n.type === 'elf') {
    // Never where the last arrow came from.
    if (s.sees && s.range < 96 && n.evadeCD <= 0 && rand() < m.evade) hopBack(n, s);
    if (n.evadeT > 0 || n.bow?.aim > 0) return { aim: { x: n.x, y: n.y }, dir: 0, facing: toward };
    if (s.sees && s.range > 150 && s.range < 360) return keepSpacing(n, { spacing: [180, 300] }, s, toward);
  }
  if (n.type === 'thrower') {
    // Light on its feet: springs away, keeps a stone's throw off, and never stands still for long.
    if (s.sees && s.range < 82 && n.evadeCD <= 0 && rand() < m.evade) hopBack(n, s);
    if (n.evadeT > 0) return { aim: { x: n.x, y: n.y }, dir: 0 };
    if (n.arrowCD < 0.36) return { aim: { x: n.x, y: n.y }, dir: 0, facing: toward }; // planted for the throw
    if (s.sees && s.range > 150 && s.range < 300) return keepSpacing(n, { spacing: [170, 260] }, s, toward);
  }
  const cornered = pointInSolid(n.x - toward * 28, n.y, 6);
  if (s.sees && s.range < 260 && !cornered)
    return { aim: { x: n.x - toward * 120, y: n.y }, dir: -toward, facing: toward, cautious: true };
  if (s.sees && s.range < 430) return { aim: { x: n.x, y: n.y }, dir: 0, facing: toward };
  return { aim: { x: n.x + toward * 95, y: n.y }, cautious: true };
}
function patrol(n, dt) {
  if (n.search) {
    n.search.t -= dt;
    if (n.search.t <= 0) n.search = null;
    else {
      n.intent = 'investigate';
      if (Math.abs(n.search.x - n.x) < 34) {
        n.face = Math.sin(n.search.t * 3) > 0 ? 1 : -1; // look around
        return { aim: { x: n.x, y: n.y }, dir: 0 };
      }
      return { aim: { x: n.search.x, y: n.search.y }, pace: 0.6, facingFree: true };
    }
  }
  n.intent = 'patrol';
  if (Math.abs(n.x - n.homeX) > 55) n.patrolDir = n.x > n.homeX ? -1 : 1;
  const next = n.x + n.patrolDir * 29;
  if (!(pointInSolid(next, n.y + 23, 5) || pointInSolid(next, n.y + 50, 5))) n.patrolDir *= -1;
  return {
    aim: { x: clamp(n.x + n.patrolDir * 43, n.homeX - 58, n.homeX + 58), y: n.homeY },
    pace: 0.55,
    cautious: true,
  };
}
export const slidingUnder = (move) => move.height === 'high' && (isSliding() || (p.crouching && p.guardT <= 0));
