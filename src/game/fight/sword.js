// The player's sword: choosing a move, guarding, and resolving what a blade touches.
// Enemy decisions live in minds.js; posture and wounds for both sides live in duel.js.
import { COMBAT, PHYS, TUNING } from '../core/config.js';
import { has } from '../core/fighters.js';
import { clamp, distance } from '../core/math.js';
import { game, guardKey, keys, p, unseen, world } from '../core/state.js';
import { burst, shake, slowMotion, sparks } from '../draw/effects.js';
import { explodeBird } from '../foes/beasts.js';
import { studyStrike } from '../foes/rival.js';
import { pointToSegment } from '../foes/senses.js';
import { dropBowPickup, releaseNinjaKey } from '../room/missions.js';
import { isSliding } from '../room/movement.js';
import { gateViews } from '../room/portals.js';
import { lineOpenForRope } from '../room/rope.js';
import { staffUp } from './druid.js';
import { fallenBody, makeNoise, openToFeint, strikeFighter } from './duel.js';
import {
  aimChain,
  chainUp,
  clubDown,
  dropGun,
  gatherSpeed,
  keepsWeapon,
  kitKey,
  mindStep,
  shieldTakes,
  shoots,
} from './heroes.js';
import { answerBare, askBlock, releaseHand, slip, slips, startBlock, startHand } from './karate.js';
import { dropString, kitGoes, kitOf, kitPath, takeStep } from './kits.js';
import { lineOf, noteLine } from './lines.js';
import { PLAYER_MOVES, offMode, offStroke, phaseOf, strokeAt, total } from './moves.js';
import { comboPace, tooSoon } from './rhythm.js';
import { dualReady } from './specials.js';
import { NEMESIS_BODIES, award, awardKill } from './style.js';

export const PERFECT_PARRY = 0.15;
const CHARGE_AFTER = 0.26,
  CHARGE_TIME = 0.34,
  MIN_GUARD = 0.2,
  TOGETHER = 0.07, // a direction and S this close count as pressed together
  AIR_PUSH = 38, // speed a swing adds to a jump
  AIR_PUSH_CAP = 300,
  FLOURISH = 0.55,
  GUARD_REGEN = 34;

// How much faster than their written times blows are struck. What reaches across the room is slower than
// what does not, except for the elf, who lives by it.
const TEMPO = { near: 1.36, far: 0.8, bow: 1.16 };
const far = (m) => m.shot || m.thrown || m.shape === 'cast' || m.shape === 'twin';
const tempoOf = (m) => (has('bow') ? TEMPO.bow : far(m) && m.name !== 'conjure' ? TEMPO.far : TEMPO.near);
const DRAWN_ANGLE = -2.16; // where a held blade waits, as drawn in draw-figure.js
export const armed = () =>
  p && !p.dead && game.state === 'playing' && !unseen() && bladed() && !p.swordLost && !game.lock;
// The elf keeps a knife by the bow.
export const bladed = () => p.weaponMode === 'katana' || has('bow');
export const moveTime = (a = p) => (a.move ? (1 - a.slash / Math.max(0.001, a.slashDuration)) * total(a.move) : 0);

// Whoever is swinging may still change his mind about which way. Not with somebody in his hands, and
// not in the first moment of an answer, which goes to whoever asked.
export const canTurn = () =>
  !(p.hand && (p.hand.target || p.hand.move.name === 'grab')) &&
  !(p.move && (p.move.name === 'execute' || (p.kitPath?.[0] === 'A' && has('blade') && moveTime() < 0.16)));

// ---------------------------------------------------------------- choosing a move
const brokenFoe = () =>
  world.ninjas.find(
    (n) => n.alive && n.brokenT > 0 && distance(n, p) < 74 && Math.abs(n.y - p.y) < 34 && lineOpenForRope(p, n),
  );

export const facingFoe = (reach = 82) =>
  world.ninjas.some(
    (n) => n.alive && (n.x - p.x) * p.face > -4 && Math.abs(n.x - p.x) < reach && Math.abs(n.y - p.y) < 40,
  );
// The move follows from what the ninja is doing; nothing is random.
function chooseMove() {
  // Arrows let go together with S still count: use what was held when it went down.
  const fresh = game.sceneTime - p.swordHoldAt < 0.15 ? p.swordAim : null,
    up = keys.has('ArrowUp') || fresh?.up,
    side = keys.has('ArrowRight') !== keys.has('ArrowLeft') || fresh?.side,
    down = keys.has('ArrowDown'),
    target = p.onGround && brokenFoe();
  if (target) {
    p.face = Math.sign(target.x - p.x) || p.face;
    return 'execute';
  }
  if (game.sceneTime < p.riposteUntil) return 'riposte';
  if (isSliding()) return 'sweep';
  if (!p.onGround && down) return 'plunge';
  // Face to face, ↑ and ↓ choose the line.
  if (up && !side && facingFoe()) return 'crown';
  if (p.onGround && (down || fresh?.down)) return 'shin';
  if (up) return side ? 'skylance' : 'upthrust';
  if (p.onGround && (p.dashActive > 0 || p.dashStartup > 0 || Math.abs(p.vx) > PHYS.groundMax * 1.05)) return 'dash';
  if (p.dirTapAt >= 0 && Math.abs(p.swordHoldAt - p.dirTapAt) <= TOGETHER) return 'thrust';
  if (!p.onGround) return 'crescent';
  const held = (keys.has('ArrowRight') ? 1 : 0) - (keys.has('ArrowLeft') ? 1 : 0);
  if (held && p.vx * held < -45) return 'pirouette';
  if (game.sceneTime < p.comboUntil && p.comboNext) return p.comboNext;
  return 'cut';
}

// Two swords and a forward run: swipes come twice as fast, and holding S keeps them coming.
const rushing = () =>
  dualReady() && p.onGround && !isSliding() && p.vx * p.face > 60 && keys.has(p.face > 0 ? 'ArrowRight' : 'ArrowLeft');
const OPENERS = new Set([
  'cut',
  'backhand',
  'crescent',
  'dash',
  'sweep',
  'rise',
  'thrust',
  'upthrust',
  'skylance',
  'pirouette',
  'whorl',
  'backspin',
  'helix',
]);
export function startSwordStrike(name, { onBeat = false, perfect = false, drawn = false } = {}) {
  if (!armed() || p.staggerT > 0 || p.guardT > 0) return false;
  const horizontal = (keys.has('ArrowRight') ? 1 : 0) - (keys.has('ArrowLeft') ? 1 : 0);
  if (horizontal && canTurn()) p.face = horizontal;
  let wanted = name || chooseMove();
  p.blow = p.nextBlow || 1;
  const steps = p.nextBlow;
  p.nextBlow = 0;
  if (has('mind')) wanted = mindStep(wanted, steps);
  if (onBeat && PLAYER_MOVES[wanted].finish) p.blow = 1.24;
  const move = PLAYER_MOVES[wanted];
  if (p.sneaking) {
    p.ambush = p.slashSerial + 1;
    // Anything but the knife gives him away. With the knife it depends who was looking: whoSaw().
    if (wanted !== 'dagger') p.sneaking = false;
  }
  if (move.links) aimChain();
  // Carry the blade on from its last position if it is still in motion.
  p.entry = p.move
    ? strokeAt(p, p.move, moveTime()).rel
    : p.swordHoldAt < game.sceneTime && drawn
      ? DRAWN_ANGLE
      : undefined;
  p.rollT = 0;
  p.move = move;
  p.onBeat = onBeat;
  p.beatForce = onBeat ? (perfect ? 2 : 1.5) : 1;
  p.strikeStyle = move.name === 'dash' || move.straight || move.name === 'heron' ? 'lunge' : 'normal';
  p.slashSerial = (p.slashSerial || 0) + 1;
  p.cutAt = game.sceneTime;
  if (!move.shot && !move.boot) noteLine(lineOf(move));
  const pace = rushing()
    ? 2
    : (keepsWeapon() && p.specials.dual.active > 0 ? 1.6 : 1) *
      (move.links && !far(move) ? 1.4 + 0.3 * p.whirl : 1) * // the faster a chain is going, the faster it goes
      (move.hook && !far(move) ? 1.15 : 1) *
      (move.name === 'orbit' ? 0.62 : 1) *
      (p.slowClub ? 0.85 : 1);
  if (move.links) gatherSpeed(move);
  if (move.thrown) p.castAngle = clamp(p.castAngle, -1.6, 1.6);
  // Everything is brisk, and each step of a string is brisker than the last.
  p.flow = game.sceneTime < (p.flowUntil || 0) ? Math.min(4, (p.flow || 0) + 1) : 0;
  p.slashDuration = total(move) / (TUNING.swingSpeed / 100) / comboPace() / pace / (tempoOf(move) + p.flow * 0.05);
  p.flowUntil = game.sceneTime + p.slashDuration + 0.45;
  // A blade already drawn back by the press has most of its wind-up behind it.
  const ready = drawn ? Math.min((game.sceneTime - p.swordHoldAt) / total(move), (0.6 * move.windup) / total(move)) : 0;
  p.slash = p.slashDuration * (1 - ready);
  p.slashCD = p.slashDuration + COMBAT.singleRecovery / pace;
  p.dualSweep = dualReady();
  p.offBack =
    p.dualSweep &&
    [...world.ninjas, ...world.dogs].some(
      (o) => o.alive && (o.x - p.x) * p.face < -4 && distance(o, p) < 66 && Math.abs(o.y - p.y) < 34,
    );
  p.strikeLanded = false;
  p.queued = false;
  p.dirTapAt = -1;
  p.finisher = move.damage > 1;
  p.comboNext = move.next || null;
  p.comboUntil = game.sceneTime + p.slashDuration + COMBAT.singleRecovery + 0.6;
  if (move.name === 'riposte') p.riposteUntil = -1;
  if (move.name === 'plunge') p.vy = Math.max(p.vy, 260);
  if (move.name === 'rise' && p.onGround) p.vx *= 0.6;
  if (move.name === 'crown' && !p.onGround && p.airTime < 0.3 && !p.rope) {
    // ↑ was for the cut, not for a jump: down on top of him, not over his head.
    p.vy = Math.max(p.vy, 60);
    p.vx = p.face * Math.max(p.vx * p.face, 130);
    p.jumpActive = false;
  }
  if (move.finish) shake(3);
  if (onBeat && p.onGround) burst(p.x - p.face * 9, p.y + 10, '#b9b5c2', move.finish ? 9 : 4, 60);
  // Steps inside a combo are not a fresh opening, so masters cannot learn them.
  if (onBeat) return true;
  world.strikes.push({ family: move.family, t: game.sceneTime });
  studyStrike(move.family);
  if (world.strikes.length > 6) world.strikes.shift();
  return true;
}

// A fresh tap of left or right. With S it makes a thrust, whichever key lands first:
// a plain cut that has barely begun turns into the thrust instead.
export function tapDirection(dir) {
  if (!p || p.dead || p.dashStartup > 0) return;
  p.dirTapAt = game.sceneTime;
  if (p.swordLost) return;
  const young =
    p.move &&
    !p.onBeat &&
    ['cut', 'backhand', 'crescent', 'upthrust', 'whorl', 'backspin', 'helix'].includes(p.move.name);
  if (!young || p.slashDuration - p.slash > TOGETHER) return;
  p.face = dir;
  world.strikes.pop();
  startSwordStrike(p.move.name === 'upthrust' || keys.has('ArrowUp') ? 'skylance' : 'thrust');
}

// ---------------------------------------------------------------- guard
export function startGuard(asked = false) {
  if (p.swordLost) return startBlock();
  if (!armed() || !p.onGround || p.rope || p.guardT > 0 || p.guardCD > 0 || p.staggerT > 0) return false;
  // A guard may interrupt a wind-up or a finished cut, never a blade in flight.
  if (p.move && phaseOf(p.move, moveTime()).name === 'active') return false;
  endMove();
  p.slideT = 0;
  p.charge = 0;
  p.face = (keys.has('ArrowRight') ? 1 : 0) - (keys.has('ArrowLeft') ? 1 : 0) || p.face;
  p.guardT = MIN_GUARD;
  p.guardAge = 0;
  p.vx *= 0.5;
  // The ninja's guard is the first step of a string, like anything else he does.
  if (asked && has('blade') && !kitPath()) takeStep({ path: 'A', label: 'GUARD' }, 0.14);
  return true;
}
// Remember when guard was asked for, so a press during a cut is honoured
// the moment the blade is free, but only a fresh press can be a perfect parry.
export function askGuard() {
  if (!p) return;
  p.guardAskAt = game.sceneTime;
  if (p.swordLost && askBlock()) return;
  startGuard(true);
}
const guardHeld = () => keys.has(guardKey());
const faces = (o, slack = 6) => (o.x - p.x) * p.face > -slack;

// A cut let go at the same time as theirs turns it. One swing covers one instant, so
// swinging over and over will not do; a red blade or an answered cut asks for better timing.
const MEET = 0.16,
  MEET_HARD = 0.1;
// Off the beat and hard on the heels of the last press: luck, not timing. Those blades only glance.
export const hurried = () => !p.onBeat && p.swordHoldAt - p.lastPressAt < 0.45;
export const swinging = () => !!p.move && !p.move.shot && !p.move.hook && !p.move.boot && !p.swordLost;
function cutMeets(move) {
  // S just gone down counts as well: his cut is on its way, and will be the riposte.
  const pressed = p.swordHeld && armed() && !p.move && p.staggerT <= 0 && game.sceneTime - p.swordHoldAt <= MEET_HARD;
  if (pressed && move.name && !hurried()) return true;
  if (!swinging()) return false;
  const age = game.sceneTime - p.cutAt;
  if (hurried()) return !move.heavy && !move.counter && phaseOf(p.move, moveTime()).name === 'active';
  if (move.heavy || move.counter) return age <= MEET_HARD;
  return phaseOf(p.move, moveTime()).name === 'active' || (!!move.name && age <= MEET);
}
// How the player answers an incoming blow: 'perfect', 'block', 'clash' or null (it lands).
export function answerBlow(from, move) {
  if (p.grasp && from !== p.grasp.n && faces(from, 14)) {
    shieldTakes(from);
    return 'busy';
  }
  if (p.swordLost) return answerBare(from, move);
  if (unseen() || !bladed()) return null;
  if (p.guardT > 0 && faces(from, move.overhead ? 46 : 6)) {
    if (p.guardAge <= PERFECT_PARRY) return 'perfect';
    return move.heavy ? null : 'block';
  }
  return faces(from) && cutMeets(move) ? 'clash' : null;
}
// A with D, sword in hand: a boot in the stomach. It goes through any guard and moves them.
export function boot() {
  if (p.swordLost || !p.onGround || p.rope || !(keys.has(guardKey()) || (has('guns') && keys.has('ArrowDown'))))
    return false;
  if (p.move && phaseOf(p.move, moveTime()).name === 'active') return false;
  p.guardT = 0;
  p.move = null;
  p.slashCD = 0;
  return startSwordStrike('boot');
}
// The ninja does not wait to be asked: the parry is the first half of a cut.
// Off a plain block it is a quick one, off the back foot: the string that follows is the same.
function cutBack(from, late = false) {
  if (!has('blade') || p.swordLost || p.dualSweep || Math.hypot(from.x - p.x, from.y - p.y) > 78 || from.stun === undefined) return; // prettier-ignore
  p.face = Math.sign(from.x - p.x) || p.face;
  Object.assign(p, { guardT: 0, move: null, slash: 0, slashCD: 0, swordHeld: false, charge: 0 });
  dropString();
  if (!late) return kitKey('A');
  p.vx = p.face * 60;
  p.transformGrace = Math.max(p.transformGrace, 0.2);
  if (!startSwordStrike('backhand')) return;
  takeStep({ path: 'A', label: 'BACK AT YOU' }, p.slashDuration);
  award('BACK AT YOU', 30);
}
export function rewardParry(from) {
  p.riposteUntil = game.sceneTime + 0.7;
  p.posture = Math.min(100, p.posture + 25);
  p.guardAge = 0; // a clean parry re-arms the window, so a flurry can be parried in rhythm
  world.defences.push('parry');
  award('PERFECT PARRY', 60);
  cutBack(from);
  sparks((from.x + p.x) / 2, (from.y + p.y) / 2 - 5, Math.sign(from.x - p.x) || p.face, 16);
  slowMotion(0.2);
  shake(4);
}
// Two cuts at once: the blades ring, nobody bleeds, and the answer is yours.
export function meetBlades(from) {
  p.riposteUntil = game.sceneTime + 0.6;
  p.posture = Math.min(100, p.posture + 10);
  p.transformGrace = Math.max(p.transformGrace, 0.12);
  p.vx = -(Math.sign(from.x - p.x) || p.face) * 60;
  world.defences.push('parry');
  award('BLADES MET', 45);
  cutBack(from);
  sparks((from.x + p.x) / 2, (from.y + p.y) / 2 - 6, Math.sign(from.x - p.x) || p.face, 14, '#ffd76a');
  makeNoise(p.x, p.y, 260);
  slowMotion(0.12);
  shake(3);
}
export function spendGuard(cost, from) {
  if (p.swordLost) {
    cost *= 1.3; // arms, not steel
    p.counterUntil = game.sceneTime + 0.5;
  }
  const push = -(Math.sign(from.x - p.x) || p.face);
  p.posture -= cost;
  p.postureRest = 1.1;
  p.vx = push * (70 + cost);
  world.defences.push('guard');
  sparks((from.x + p.x) / 2, (from.y + p.y) / 2 - 5, -push, 7);
  makeNoise(p.x, p.y, 240);
  if (p.posture > 0) return cutBack(from, true);
  p.posture = 45;
  p.guardT = 0;
  p.guardCD = 0.7;
  p.staggerT = 0.55;
  shake(5);
}
export function endMove() {
  p.move = null;
  p.slash = 0;
  p.slashCD = 0;
  p.queued = false;
}

// ---------------------------------------------------------------- input
// Down and S together in the air, in either order, is a plunge. It is a stab, not
// a swipe, so it goes at once instead of waiting for S to be let go.
const PLUNGE_BUFFER = 0.3;
export function askPlunge() {
  if (keepsWeapon()) return false;
  if (!armed() || p.onGround || p.rope || p.staggerT > 0 || p.move?.name === 'plunge') return false;
  p.plungeUntil = game.sceneTime + PLUNGE_BUFFER;
  p.swordHeld = false;
  p.queued = false;
  p.charge = 0;
  return true;
}
export function swordButtonDown() {
  if (!p || (p.weaponMode !== 'katana' && !has('bow')) || game.state !== 'playing' || p.dead) return;
  if (game.lock) {
    game.lock.press = true;
    return;
  }
  if (p.swordLost) {
    startHand('S');
    return;
  }
  if (p.mount?.kind === 'dragon') {
    p.mount.fire = true;
    return;
  }
  if (shoots()) return clubDown();
  if (p.swordHeld) return;
  if ((keys.has('ArrowDown') || game.sceneTime - p.downAt < 0.12) && askPlunge()) return;
  p.swordHeld = true;
  p.lastPressAt = p.swordHoldAt;
  p.swordHoldAt = game.sceneTime;
  p.swordAim = {
    up: keys.has('ArrowUp'),
    down: keys.has('ArrowDown'),
    side: keys.has('ArrowRight') !== keys.has('ArrowLeft'),
  };
  p.rushed = false;
  // The blow goes with the press, so what the bar says is what the finger does. Held on, a big one follows.
  if (has('chain')) chainUp(false);
  else if (has('charm')) staffUp(false);
  else swing();
}
// S let go: the big one, if it was held long enough.
export function swordButtonUp(cancel = false) {
  if (!p) return;
  if (p.swordLost) {
    p.swordHeld = false;
    return releaseHand(cancel);
  }
  p.handHeldAt = -1;
  if (p.mount?.fire) {
    p.mount.fire = false;
    return;
  }
  if (shoots()) return;
  const held = p.swordHeld && !cancel && !p.rushed && !p.dead && game.state === 'playing' && !game.lock,
    full = p.charge >= 1;
  p.swordHeld = false;
  p.charge = 0;
  if (!held || !full) return;
  dropString();
  if (has('chain')) chainUp(true);
  else if (has('charm')) staffUp(true);
  else startSwordStrike(keys.has('ArrowUp') ? 'rise' : 'heavy', { drawn: true });
}
const PLAINLY = new Set(['cut', 'backhand', 'cross', 'overhead', 'crescent', 'whorl', 'backspin', 'helix']);
function swing() {
  // Out of a guard that has been up a while: the string starts from there all the same.
  if (p.guardT > 0 && has('blade') && armed()) {
    if (!kitPath()) {
      takeStep({ path: 'A' });
      p.strip.open = game.sceneTime;
      p.lastStep = null; // it went up a while ago: this is not half of two keys at once
    }
    p.guardT = 0;
  }
  const ready = armed() && p.staggerT <= 0,
    wanted = ready && chooseMove();
  // The plain ones are steps of a string. Anything asked for with an arrow is itself, and the first of another.
  // In its box it goes on with the string, however he happens to be moving.
  const next =
    PLAINLY.has(wanted) ||
    (kitGoes('S') && !tooSoon() && (wanted !== 'execute' || kitPath().length > 3) && wanted !== 'riposte');
  if (ready && next && (has('blade') || has('mind')) && !dualReady() && !p.grasp) return kitKey('S');
  const wait = Math.max(p.slash, p.slashCD);
  if (wait > 0) p.queued = true;
  else {
    dropString();
    if (startSwordStrike(null) && OPENERS.has(wanted) && kitOf()) takeStep({ path: 'S' }, p.slashDuration);
  }
}
// Tapping Down while charging fakes the heavy cut: trained guards commit to nothing.
export function feint() {
  if (!p?.onGround) return false; // in the air, Down with S is a plunge
  if (!(p?.charge > 0.15)) return false;
  p.charge = 0;
  p.swordHeld = false;
  p.feintT = 0.2;
  for (const n of world.ninjas) if (n.alive && distance(n, p) < 130) openToFeint(n);
  return true;
}

export function updateSword(dt) {
  for (const key of ['flourishT', 'slashCD', 'guardCD', 'staggerT', 'feintT', 'postureRest'])
    p[key] = Math.max(0, p[key] - dt);
  if (p.postureRest <= 0) p.posture = Math.min(100, p.posture + GUARD_REGEN * dt);
  const answering = has('blade') && p.move && p.kitPath?.[0] === 'A'; // A is still down from the parry
  if (guardHeld() && p.guardT <= 0 && !p.move?.boot && !answering && startGuard())
    p.guardAge = game.sceneTime - p.guardAskAt < 0.15 ? 0 : PERFECT_PARRY + 0.01;
  if (p.plungeUntil > game.sceneTime && !p.onGround) {
    // Cut short a finished swing, but let a blade in flight land first.
    if (!p.move || phaseOf(p.move, moveTime()).name !== 'active') {
      p.plungeUntil = 0;
      startSwordStrike('plunge');
    }
  }
  if (p.guardT > 0) {
    p.guardAge += dt;
    p.guardT = Math.max(0, p.guardT - dt);
    if (guardHeld() && p.onGround) p.guardT = Math.max(p.guardT, dt * 2);
    if (!p.onGround) p.guardT = 0;
    if (p.guardT <= 0) p.guardCD = 0.12;
  }
  if (p.move) {
    const before = phaseOf(p.move, moveTime()).name;
    p.slash = Math.max(0, p.slash - dt);
    const now = phaseOf(p.move, moveTime());
    if (before === 'windup' && now.name === 'active' && p.onGround && !p.rope)
      p.vx = p.face * Math.max(p.vx * p.face, Math.min(PHYS.groundMax, Math.max(0, p.vx * p.face) + p.move.step));
    else if (before === 'windup' && now.name === 'active' && !p.rope && p.move.name !== 'plunge' && !p.move.shot) {
      // Airborne cuts carry the ninja a little the way they swing.
      const way = (keys.has('ArrowRight') ? 1 : 0) - (keys.has('ArrowLeft') ? 1 : 0) || p.face;
      if (p.vx * way < AIR_PUSH_CAP) p.vx = way * Math.min(AIR_PUSH_CAP, p.vx * way + AIR_PUSH);
    }
    if (p.move.name === 'plunge') {
      if (now.name !== 'recover' && !p.onGround) p.vy = Math.max(p.vy, 430);
      else if (p.onGround && now.name === 'active') p.slash = Math.min(p.slash, p.move.recover);
    }
    // The next cut may begin as soon as this one has clearly followed through.
    if (p.queued && now.name === 'recover' && now.k > 0.25 && (p.dualSweep || brokenFoe())) {
      startSwordStrike();
    } else if (p.slash <= 0) {
      // A showpiece ends with the blade twirled back to rest.
      if (p.move.finish || p.move.name === 'execute') p.flourishT = FLOURISH;
      p.move = null;
      p.dualSweep = false;
    }
  } else if (p.queued && p.slashCD <= 0) startSwordStrike();
  const held = p.swordHeld ? game.sceneTime - p.swordHoldAt : 0;
  if (held > 0.12 && rushing()) {
    p.queued = true;
    p.rushed = true; // these swipes came from the hold, so letting go adds none
  }
  const canCharge = armed() && !rushing() && !p.move && p.guardT <= 0 && p.staggerT <= 0;
  p.charge = canCharge && held > CHARGE_AFTER ? clamp((held - CHARGE_AFTER) / CHARGE_TIME, 0, 1) : 0;
}

// ---------------------------------------------------------------- contact
export function segmentDistance(x, y, ax, ay, bx, by) {
  return pointToSegment({ x, y }, { x: ax, y: ay }, { x: bx, y: by });
}
// Sweep between this frame's blade and the last, so a fast tip cannot skip a target.
export function slashHits(o, extra = 0) {
  if (bladeHits(o, extra)) return true;
  // The blade goes through an open gate like anything else.
  p.reached = o.alive !== false && gateViews(o).some((view) => bladeHits(view, extra, true));
  return p.reached;
}
// On a chain it is the scythe that cuts, and it cuts wherever it is: the whole of its head, all along
// the way it has come since the last look. The chain itself only stings close to the hand.
const HEAD = 15;
function chainHits(o, extra, through) {
  if (p.move.name === 'orbit' && p.spin) return spinHits(o, through);
  const t = moveTime(),
    r = (o.item !== undefined ? 13 : Math.max(0, o.r || 0)) + clamp(extra * 0.42, 0, 5),
    open = (from) => through || lineOpenForRope(from, o.mirror || o);
  for (let i = 0; i < 6; i++) {
    const back = i * 0.0028,
      s = strokeAt(p, p.move, Math.max(p.move.windup, t - back)),
      lean = Math.atan2(s.tip.y - s.hand.y, s.tip.x - s.hand.x),
      head = { x: s.tip.x + Math.cos(lean) * 7, y: s.tip.y + Math.sin(lean) * 7 },
      cut = Math.hypot(o.x - head.x, o.y - head.y) <= r + HEAD,
      sting = !p.move.hook && segmentDistance(o.x, o.y, s.hand.x, s.hand.y, s.tip.x, s.tip.y) <= r + 3;
    if (!cut && !sting) continue;
    if (!open({ x: p.x, y: p.y - 5 }) && !open(head)) continue;
    p.strikeLanded = true;
    return true;
  }
  return false;
}
// Going round him, it cuts whoever is anywhere on the plate as it comes past them, and does it again
// the next time round.
function spinHits(o, through) {
  const { a, tilt } = p.spin,
    dx = (o.x - p.x) * p.face,
    dy = o.y - (p.y - 5),
    out = dx * Math.cos(tilt) + dy * Math.sin(tilt),
    up = dy * Math.cos(tilt) - dx * Math.sin(tilt),
    r = o.item !== undefined ? 13 : Math.max(0, o.r || 0),
    wide = p.move.links + HEAD + r;
  if (Math.abs(out) > wide || Math.abs(up) > p.move.links * 0.3 + HEAD + r * 0.6) return false;
  // Where the blade is against where they are, by the shorter way round.
  const past = Math.atan2(up / 0.3, out) - a * 1,
    gap = Math.abs(Math.atan2(Math.sin(past), Math.cos(past)));
  if (gap > 0.75 && Math.hypot(out, up) > 26) return false;
  if (!through && !lineOpenForRope({ x: p.x, y: p.y - 5 }, o.mirror || o) && !lineOpenForRope({ x: p.x, y: p.y - 5 }, { x: o.x, y: o.y - 10 })) return false; // prettier-ignore
  p.strikeLanded = true;
  return true;
}
function bladeHits(o, extra, through = false) {
  if (!p.move || p.move.shot || o.alive === false || unseen() || p.swordLost) return false;
  // The second scythe does the same on his other side.
  if (p.twin && p.move.links && !p.move.zip && !through && !o.mirror)
    if (bladeHits({ x: 2 * p.x - o.x, y: o.y, r: o.r, item: o.item, mirror: o }, extra)) return true;
  const t = moveTime();
  if (phaseOf(p.move, t).name !== 'active') return false;
  if (p.move.links) return chainHits(o, extra, through);
  const radius = (o.item !== undefined ? 13 : Math.max(0, o.r || 0)) + clamp(extra * 0.42, 0, 5) + 9;
  const front = (o.x - p.x) * p.face > -8;
  const around = p.move.around || p.move.name === 'plunge';
  for (const second of p.dualSweep ? [false, true] : [false]) {
    // Each blade only reaches the side it is drawn on.
    const mode = second ? offMode(p, p.move) : 'main';
    if (mode === 'behind' ? front : mode !== 'opposed' && !around && !front) continue;
    for (const back of [0, 0.008, 0.016]) {
      const s = (second ? offStroke : strokeAt)(p, p.move, Math.max(p.move.windup, t - back));
      if (
        segmentDistance(o.x, o.y, s.hand.x, s.hand.y, s.tip.x, s.tip.y) <= radius &&
        (through || lineOpenForRope({ x: p.x, y: p.y - 5 }, o.mirror || o))
      ) {
        p.strikeLanded = true;
        if (p.move.name === 'plunge' && !p.onGround) {
          // Rebound off whatever the plunge struck.
          p.vy = -330;
          p.jumpActive = false;
          p.fallApexY = p.y;
          p.slash = Math.min(p.slash, p.move.recover * 0.6);
        }
        return true;
      }
    }
  }
  return false;
}
// Arrows, chains, thrown swords and deflections all wound fighters through here.
export function damageArmoredEnemy(n, amount = 1, tag = null, from = p, pierce = false, posture = 35, knock = 60) {
  if (!n?.alive || (tag !== null && n.lastWoundTag === tag)) return false;
  n.lastWoundTag = tag;
  if (strikeFighter(n, { from, posture, damage: amount, knock, lift: 0, pierce }) !== 'killed') return false;
  awardKill(n, String(tag).startsWith('deflect') ? ['RETURN TO SENDER', 150] : ['FROM AFAR', 60]);
  return true;
}
export function slashObject(o) {
  if (world.bats.includes(o)) {
    explodeBird(o, false);
    return;
  }
  o.alive = false;
  if (!world.ninjas.includes(o)) {
    burst(o.x, o.y, '#5ba0a4', 12, 120);
    return;
  }
  const stealthy = o.alertT <= 0 && (p.x - o.x) * (o.face || 1) < 0,
    fast = Math.abs(p.vx) > PHYS.groundMax * 0.75;
  world.style.kills++;
  world.style.bodies += o.rival ? NEMESIS_BODIES : 1;
  o.style = { unaware: stealthy };
  releaseNinjaKey(o);
  if (o.type === 'gunslinger' && has('guns') && !o.swordLost) dropGun(o.x, o.y - 6, 'twin');
  if (o.type === 'archer' && !has('fists')) dropBowPickup(o);
  fallenBody(o);
  burst(o.x, o.y, '#c61b25', stealthy ? 18 : 14, fast ? 186 : 132);
  burst(o.x, o.y, '#7b0b12', 8, fast ? 126 : 88);
  game.hitStop = Math.max(game.hitStop, stealthy ? 0.07 : 0.05);
  shake(3);
  if (stealthy) {
    game.bank += 2;
    game.time = Math.min(world.initialTime, game.time + 2);
  }
}

// ---------------------------------------------------------------- projectiles
export const playerParryActive = (from = null) =>
  !!p && !unseen() && !p.swordLost && bladed() && (!from || faces(from)) && p.guardT > 0 && p.guardAge <= PERFECT_PARRY;
export const registerSideParry = (from) => rewardParry(from);

export function parryProjectile(shot) {
  if (p.grasp && !shot.deflected && distance(shot, p.grasp.n) < 24) {
    shieldTakes(shot);
    shot.life = 0;
    return true;
  }
  if (p.swordLost && !shot.deflected && distance(shot, p) < p.r + 20 && slips()) slip(shot);
  if (p.swordLost || shot.deflected || distance(shot, p) > p.r + 36) return false; // nobody blocks a star with an arm
  // The ninja's guard is for blades. What flies he has to cut out of the air.
  const answer =
    has('blade') && !p.grasp
      ? faces(shot) && cutMeets({ heavy: false }) && 'clash'
      : answerBlow(shot, { heavy: false });
  if (!answer) return false;
  if (answer === 'busy') {
    shot.life = 0;
    return true;
  }
  shot.deflected = true;
  shot.laser = false;
  shot.life = Math.max(shot.life, 1.8);
  if (answer === 'block') {
    // A plain block only knocks the shot down.
    spendGuard(14, shot);
    shot.vx = p.face * 60;
    shot.vy = -140;
    return true;
  }
  // Timed parries and live cuts send it back at whoever it came from.
  const target = world.ninjas
    .filter((n) => n.alive && !n.undying && faces(n) && distance(n, p) < 520)
    .sort((a, b) => distance(a, p) - distance(b, p))[0];
  const dx = target ? target.x - shot.x : p.face,
    dy = target ? target.y - 6 - shot.y : -0.05,
    mag = Math.hypot(dx, dy) || 1,
    speed = Math.max(520, Math.hypot(shot.vx || 0, shot.vy || 0) * 1.15);
  shot.vx = (dx / mag) * speed;
  shot.vy = (dy / mag) * speed - (shot.gravity ? 40 : 0);
  if (answer === 'perfect') rewardParry(shot);
  else sparks(shot.x, shot.y, p.face, 8);
  game.hitStop = Math.max(game.hitStop, 0.035);
  return true;
}
export function deflectedHitsEnemy(shot) {
  if (!shot.deflected) return false;
  const before = { x: shot.previousX ?? shot.x, y: shot.previousY ?? shot.y };
  const hits = (o) => pointToSegment(o, before, shot) < (o.r || 12) + (shot.r || 4) + 2;
  for (const n of world.ninjas)
    if (n.alive && hits(n)) {
      damageArmoredEnemy(n, 1, `deflect-${shot.life.toFixed(3)}`, before);
      return true;
    }
  for (const d of [...world.drones, ...world.bats, ...world.dogs, ...world.turrets, ...world.demons])
    if (d.alive && hits(d)) {
      slashObject(d);
      return true;
    }
  const k = world.king;
  if (k?.alive && hits(k) && k.inv <= 0) {
    k.hp = Math.max(0, k.hp - 1);
    k.inv = 0.38;
    burst(k.x, k.y, '#c47377', 10, 115);
    if (k.hp === 0) k.alive = false;
    return true;
  }
  return false;
}
