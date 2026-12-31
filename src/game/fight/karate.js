// Bare hands, for a ninja without a sword: Muay Thai to strike, judo to throw.
// S is the hands, D the feet, A the shield, and A with either is a grip or a sweep.
// None of it kills. It staggers, drops, shoves and disarms.
import { BARE, CALLS, HAND_MOVES, STRINGS } from '../../characters/boxer/hands.js';
import { FIGHTERS } from '../../characters/index.js';
import { PHYS, TUNING } from '../core/config.js';
import { has, inkOf } from '../core/fighters.js';
import { clamp } from '../core/math.js';
import { rand } from '../core/rng.js';
import { game, keys, p, unseen, world } from '../core/state.js';
import { burst, shake } from '../draw/effects.js';
import { MINDS } from '../foes/profiles.js';
import { fallRival } from '../foes/rival.js';
import { pointInSolid } from '../room/collision.js';
import { knockKeyLoose } from '../room/missions.js';
import { isSliding } from '../room/movement.js';
import { lineOpenForRope } from '../room/rope.js';
import { clinch, clinchKey, clinching, updateClinch } from './clinch.js';
import { makeNoise, strainFighter, woundFighter } from './duel.js';
import { threatened } from './heroes.js';
import { coverLine, fences, guardedLine, lineOf } from './lines.js';
import { beginMajor, majorOf, majorReady } from './majors.js';
import { phaseOf, total } from './moves.js';
import { asTimed, blowOf, comboPace, markPress, missStep, tooSoon, waitsIn } from './rhythm.js';
import { splash } from './splash.js';
import { award, awardKill, feat, finishing } from './style.js';
import { PERFECT_PARRY, slashObject } from './sword.js';

const DOWN = 1.4;
// The boxer has the whole art. Anybody else is only somebody without a sword.
const strings = () => (has('fists') ? STRINGS : BARE);
const TRICK_POINTS = {
  upelbow: ['UP ELBOW', 80],
  sokti: ['ELBOW DOWN', 100],
  hanuman: ['BOTH FISTS', 140],
  crocodile: ['CROCODILE TAIL', 120],
  switchkick: ['SWITCH KICK', 60],
  question: ['QUESTION MARK KICK', 120],
  jumpknee: ['KHAO LOI', 120],
  twinknee: ['KNEE, KNEE', 60],
  erawan: ['OVER THE TOP', 150],
  shovel: ['SHOVEL HOOK', 60],
  checkhook: ['CHECK HOOK', 60],
  gazelle: ['LEAPING HOOK', 110],
  backfist: ['SPINNING BACKFIST', 90],
  haymaker: ['HAYMAKER', 130],
  airjab: ['AIR JAB', 30],
  aircross: ['AIR CROSS', 45],
  airhook: ['AIR HOOK', 55],
  airupper: ['AIR UPPERCUT', 70],
  airelbow: ['DIVING ELBOW', 110],
  tornado: ['TORNADO KICK', 110],
  hook: ['HOOK', 45],
  bodyhook: ['LIVER SHOT', 60],
  uppercut: ['UPPERCUT', 60],
  overhand: ['OVERHAND', 80],
  bigupper: ['LIFTED OFF HIS FEET', 140],
  riser: ['RISING UPPERCUT', 80],
  flipkick: ['FLIP KICK', 110],
  skypunch: ['SKY PUNCH', 60],
  stomp: ['HEEL DROP', 90],
  teep: ['PUSH KICK', 40],
  lowkick: ['LOW KICK', 40],
  headkick: ['HEAD KICK', 120],
  elbow: ['ELBOW', 40],
  spinelbow: ['SPINNING ELBOW', 110],
  superman: ['SUPERMAN PUNCH', 90],
  kick: ['ROUNDHOUSE', 40],
  knee: ['KNEE', 45],
  backkick: ['SPINNING BACK KICK', 70],
  axekick: ['AXE KICK', 130],
  scorpion: ['SCORPION KICK', 150],
  flyround: ['FLYING ROUNDHOUSE', 80],
  flyknee: ['FLYING KNEE', 80],
  legsweep: ['SWEEP', 50],
};

const free = () =>
  p &&
  !p.dead &&
  game.state === 'playing' &&
  !unseen() &&
  p.swordLost &&
  p.weaponMode === 'katana' &&
  !p.batCarrier &&
  p.staggerT <= 0;
export const heading = () => (keys.has('ArrowRight') ? 1 : 0) - (keys.has('ArrowLeft') ? 1 : 0);
const TOGETHER = 0.12; // how far apart two keys can land and still be one press

// A blow thrown for its own sake, in the middle of something bigger.
export function throwBare(name) {
  p.hand = {
    move: HAND_MOVES[name],
    t: 0,
    hit: [],
    target: null,
    queued: '',
    path: '',
    pace: 1.7,
    blow: 1,
    shown: true,
  };
}
export function begin(name, path = '', power = 0) {
  // The end of a very long one is something else altogether, if he has the breath for it.
  const major = majorOf(name);
  if (major && majorReady(name)) {
    beginMajor(name, CALLS[path]?.[0]);
    name = major.pose;
  } else if (!HAND_MOVES[name] && FIGHTERS.boxer.majors[name]) {
    // Not rested yet, or somebody else with empty hands: it is only the next blow.
    if (major) award('NOT YET', 30);
    name = FIGHTERS.boxer.majors[name].instead;
  }
  const m = HAND_MOVES[name],
    before = livePath(),
    last = p.hand;
  if (!p.turned) p.face = heading() || p.face;
  // Nobody in front and somebody at his back: a boxer does not need telling.
  if (has('fists') && !heading() && nearestAhead(70) > 70) {
    p.face *= -1;
    if (nearestAhead(56) > 56) p.face *= -1;
  }
  p.hand = {
    move: m,
    t: 0,
    hit: [],
    target: null,
    queued: '',
    path,
    pace: path.length > 1 ? (has('fists') ? BRISK : ALONE) + Math.min(4, path.length - 2) * 0.04 : path ? ALONE : 1.25,
    blow: blowOf(path, !!CALLS[path]),
  };
  // Each strike is thrown from where the last one finished, not from a standstill.
  if (last && !last.target && phaseOf(last.move, last.t).name === 'recover')
    p.hand.from = { name: last.move.name, k: phaseOf(last.move, last.t).k };
  p.handCharge = 0;
  p.guardT = 0;
  p.dirTapAt = -1;
  p.handPath = path;
  p.hand.pace *= comboPace();
  const lasts = total(m) / p.hand.pace;
  p.handUntil = game.sceneTime + lasts + 0.2;
  if (path) {
    p.lastStep = { at: game.sceneTime, base: before };
    p.handUntil = markPress(path.at(-1), path.length - (path[0] === 'a') === 1, lasts, path, {
      free: ((m.windup + m.active) / total(m)) * lasts,
      waits: waitsIn(strings(), path),
    }).end;
  }
  if (CALLS[path] && !major) finishing(CALLS[path][0], lasts + 0.35);
  if (p.rope) return;
  if (m.leap && p.onGround) {
    p.vy = -m.leap;
    p.vx = p.face * 235;
    p.onGround = false;
    p.jumpActive = false;
    return;
  }
  if (m.float && !p.onGround) {
    p.vy = Math.min(p.vy, -m.float * 0.55);
    p.vx = p.face * Math.max(p.vx * p.face, 90);
    p.jumpActive = false;
    return;
  }
  // From a standstill the rising ones bring their own hop; in a jump, the jump is enough.
  if (m.up && p.onGround) {
    p.vy = name === 'bigupper' ? -90 - 90 * power : -215;
    p.onGround = false;
    p.jumpActive = false;
    // Finishing a string, he goes up under them rather than where he stood.
    p.vx =
      path.length > 1 ? p.face * clamp((nearestAhead(90) - 12) * 6, 0, 230) * +(nearestAhead(90) < 90) : p.vx * 0.5;
    return;
  }
  if (m.down) {
    p.vy = Math.max(p.vy, 390);
    p.vx *= 0.5;
    p.jumpActive = false;
    return;
  }
  // Leaving the ground, or already off it, commits the whole body to the way it flies.
  if (name === 'superman' && p.onGround) {
    p.vy = -165;
    p.onGround = false;
    p.vx = p.face * clamp(p.vx * p.face + 120, 230, 330);
  } else if (m.air) p.vx = p.face * clamp(p.vx * p.face + 90, 190, 320);
  if (!p.onGround && name !== 'superman') return;
  // Footwork: slide in on whoever is there, further once a string is going.
  const gap =
    nearestAhead(name === 'grab' ? 110 : path.length > 1 || name === 'teep' ? 135 : 62) - (m.air ? 20 : m.reach - 2);
  const mined = world.mines.some(
    (q) => q.active && Math.abs(q.y - p.y) < 30 && (q.x - p.x) * p.face > 0 && Math.abs(q.x - p.x) < gap + 34,
  );
  if (!mined && gap > 0 && gap < 200)
    p.vx = p.face * Math.max(p.vx * p.face, Math.min(360, gap / (m.windup + m.active * 0.5)));
}
function nearestAhead(limit) {
  let best = 999;
  for (const n of [...world.ninjas, world.abbot]) {
    if (!n?.alive || n.undying || Math.abs(n.y - p.y) > 26) continue;
    const ahead = (n.x - p.x) * p.face;
    if (ahead > 0 && ahead < limit) best = Math.min(best, ahead);
  }
  return best;
}
// Is there anybody in elbow range?
const close = () =>
  [...world.ninjas, world.abbot].some(
    (n) =>
      n?.alive &&
      !(n.downT > 0) &&
      Math.abs(n.y - p.y) < 26 &&
      (n.x - p.x) * (heading() || p.face) > -6 &&
      Math.abs(n.x - p.x) < 31,
  );
const livePath = () => (game.sceneTime < p.handUntil && p.handPath) || '';
// The string so far with this added, if that leads anywhere.
const onward = (token, path = livePath()) => {
  const q = path + (path ? asTimed(token) : token);
  return strings()[q] ? q : '';
};
// A strike that carries a string on comes at full speed. One on its own takes a little longer.
const ALONE = 1.12,
  BRISK = 1.5;
function strike(button, aim = aiming()) {
  throwOne(button, aim);
}
// Read as the button goes down, so a string can be tapped in ahead of the fists.
const aiming = () => (keys.has('ArrowDown') ? 'down' : keys.has('ArrowUp') && !heading() ? 'up' : '');
const JUST_UP = 0.22; // ↑ is also jump: this soon after take-off it is still the rising one
function throwOne(button, aim) {
  const hands = button === 'S';
  // ↑ on its own aims straight up.
  if (aim === 'up') {
    const path = onward(hands ? 'u' : 'k');
    if (hands && !p.onGround && p.airTime > JUST_UP) {
      const aloft = onward('u');
      return begin(aloft ? strings()[aloft] : 'skypunch', aloft);
    }
    return begin(hands ? 'riser' : 'flipkick', path);
  }
  if (!p.onGround) {
    if (!hands && aim === 'down') return begin('stomp');
    // A long way off, he throws himself at them; within reach, it is a string.
    if (hands && !livePath() && nearestAhead(150) > 62 && nearestAhead(150) < 150) return begin('superman');
    // A string begun on the floor goes on over it, if it was the string that took him up.
    const path = (livePath() && onward(button)) || `a${button}`;
    if (!strings()[path]) return; // A, asked for on the floor and answered in the air, is nothing
    return begin(strings()[path], path);
  }
  if (isSliding()) return begin('legsweep');
  // ↓ drops his level: a hand goes to the body, a foot to the ankles.
  if (aim === 'down') {
    const path = onward(hands ? 'l' : 'w') || (hands ? 'l' : '');
    return begin(path ? strings()[path] : 'legsweep', path);
  }
  // Straight off the shield, before they have their hands back.
  if (hands && game.sceneTime < p.counterUntil) {
    p.counterUntil = 0;
    award('COUNTER PUNCH', 90);
    return begin('overhand');
  }
  const rushing = p.dashActive > 0 || p.dashStartup > 0 || (p.dirTapAt >= 0 && game.sceneTime - p.dirTapAt <= TOGETHER);
  // On top of somebody there is no room to fly: it is simply the next punch.
  if (rushing && !livePath() && !(nearestAhead(150) < 36)) return begin(hands ? 'superman' : 'backkick');
  const path = onward(button) || (strings()[button] ? button : 'S');
  let name = strings()[path];
  if (name === 'kick') name = close() ? 'knee' : nearestAhead(92) < 92 && nearestAhead(92) > 50 ? 'teep' : 'kick';
  if (path === 'SSS' && heading()) name = 'elbow';
  begin(name, path);
}
// S held on after the jab: he sinks, loads the back hand, and lets it go when you do.
const LOAD_AFTER = 0.24,
  LOAD_TIME = 0.5;
function load(dt) {
  const ready =
    p.handHeldAt >= 0 &&
    free() &&
    p.onGround &&
    !p.rope &&
    p.guardT <= 0 &&
    !p.hand?.queued &&
    (!p.hand || (!p.hand.target && phaseOf(p.hand.move, p.hand.t).name === 'recover'));
  if (!ready || game.sceneTime - p.handHeldAt < LOAD_AFTER) {
    if (!free() || p.handHeldAt < 0) p.handCharge = 0;
    return;
  }
  p.hand = null;
  p.handPath = '';
  const was = p.handCharge || 0;
  p.handCharge = Math.min(1, was + dt / LOAD_TIME);
  if (was < 1 && p.handCharge >= 1) burst(p.x + p.face * 5, p.y + 4, '#ffd76a', 10, 80);
}
export function releaseHand(cancel) {
  const power = p.handCharge || 0;
  p.handHeldAt = -1;
  p.handCharge = 0;
  if (cancel || power < 0.2 || !free()) return;
  begin('bigupper', '', power);
  p.hand.power = power;
}
// ↑ just after S or D turns a strike that has barely begun into the rising one.
// Mid-string, ↑ may be a jump or half of a finisher: it returns true to hold the jump back
// until updateHands() can tell.
export function aimUp() {
  const h = p.hand,
    string = free() && h && !h.target && p.onGround && !p.rope && (h.t > TOGETHER || h.queued);
  if (h?.queued && game.sceneTime - h.queuedAt < TOGETHER && !heading()) h.aim = 'up';
  if (string) {
    p.upAt = game.sceneTime;
    return true;
  }
  if (!free() || !h?.path || h.t > TOGETHER || heading()) return false;
  const hands = h.path.endsWith('S');
  begin(hands ? 'riser' : 'flipkick', onward(hands ? 'u' : 'k', h.path.slice(0, -1)));
  return false;
}
export function startHand(button = 'S') {
  if (button === 'S') p.handHeldAt = game.sceneTime;
  if (clinchKey(button)) return;
  if (!free()) return;
  // With A, a hand becomes a grip, however long the arms have been up, and a foot a sweep.
  // The one thing that goes before it is the punch straight off a block.
  const gripping =
    p.onGround &&
    button !== 'A' &&
    keys.has('KeyA') &&
    (button === 'S' ? game.sceneTime >= p.counterUntil : game.sceneTime - p.guardAskAt <= TOGETHER);
  if (gripping && (!p.hand || phaseOf(p.hand.move, p.hand.t).name === 'recover')) return grip(button === 'S');
  if (world.major) return;
  // Outside the box, whatever he was building falls down, and this is the first brick of another.
  if (livePath() && p.lastStep && game.sceneTime - p.lastStep.at <= 0.1) return; // half a chord
  if (livePath() && tooSoon()) {
    missStep();
    p.handPath = '';
  } else if (livePath() && p.hand) p.handUntil = Math.max(p.handUntil, game.sceneTime + 0.5);
  const over = p.hand && !p.hand.target && phaseOf(p.hand.move, p.hand.t).name === 'recover';
  if (p.hand && !(over && onward(button)))
    Object.assign(p.hand, { queued: button, queuedAt: game.sceneTime, aim: aiming() });
  else strike(button);
}
// The shield: forearms up and one shin off the floor. Pressed with a strike that has
// barely begun, it turns it into the grip or the sweep instead.
export function handChord(token, step) {
  if (!free() || (!p.onGround && !step && !strings()[livePath() + token]) || p.rope || clinching() || (p.hand && !step && phaseOf(p.hand.move, p.hand.t).name !== 'recover')) return false; // prettier-ignore
  const base = step ? step.base : livePath();
  if (!step && base && tooSoon()) return false;
  if (!has('fists')) return false;
  const path = [base + token, base + 'C', base ? '' : 'C'].find((q) => STRINGS[q]);
  if (!path) return false;
  if (step) p.strip?.marks.pop();
  p.handHeldAt = -1;
  begin(strings()[path], path);
  return true;
}
export function askBlock() {
  const h = p.hand;
  if (clinchKey('A')) return true;
  if (free() && p.onGround && !p.rope && onward('A') && !tooSoon() && !threatened()) {
    p.stringA = true; // until it is let go, A is not a block
    startHand('A');
    return true;
  }
  // A, with somebody in reach who is not hitting him just then, is hands on. If they are, it
  // is the block, and caught at the right moment that ends in a grip as well.
  if (free() && p.onGround && !p.rope && game.sceneTime >= p.counterUntil && inReach()) {
    if (!h || phaseOf(h.move, h.t).name === 'recover' || h.t <= TOGETHER) {
      grip(true);
      return true;
    }
  }
  if (!free() || !h || h.t > TOGETHER * 1.5 || !p.onGround || !h.path) return false;
  grip(h.path.endsWith('S'));
  return true;
}
const REACH = 46;
function inReach() {
  const near = [...world.ninjas, world.abbot]
    .filter((n) => n?.alive && !n.held && !(n.downT > 0) && !n.move && !n.hand && Math.abs(n.y - p.y) < 26)
    .filter((n) => Math.abs(n.x - p.x) < REACH && (!heading() || (n.x - p.x) * heading() > 0))
    .sort((a, b) => Math.abs(a.x - p.x) - Math.abs(b.x - p.x))[0];
  if (near) p.face = Math.sign(near.x - p.x) || p.face;
  return !!near;
}
function grip(hands) {
  begin(hands ? 'grab' : 'legsweep');
  p.hand.trip = !hands;
}
export function startBlock() {
  if (!free() || p.stringA || !p.onGround || p.rope || p.guardT > 0 || p.guardCD > 0) return false;
  if (p.hand && (p.hand.target || phaseOf(p.hand.move, p.hand.t).name !== 'recover')) return false;
  p.hand = null;
  p.handPath = '';
  p.slideT = 0;
  p.face = heading() || p.face;
  p.guardT = 0.2;
  p.guardAge = 0;
  p.vx *= 0.5;
  return true;
}
// A takedown is a matter of timing: a strike pressed together with A, or A pressed just as
// a blow arrives, which takes the wrist and not the blade. Held up any longer, bare arms
// stop fists and a shield's face, and nothing with an edge on it.
const hasBlade = (from, move) => from !== world.abbot && !from.swordLost && !from.unarmed && !move.shove;
// A and nothing else: he is watching, and whatever comes, he is not where it lands. It takes wind,
// which is the blue bar, and with none left he is only a man holding his arms up.
const WIND = 17,
  OTHERS = ['KeyS', 'KeyD', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'];
export const slips = () =>
  has('fists') &&
  p.swordLost &&
  keys.has('KeyA') &&
  !p.hand &&
  !p.rope &&
  !(p.staggerT > 0) &&
  p.posture > WIND &&
  !OTHERS.some((key) => keys.has(key));
export function slip(from) {
  if (p.slipT > 0.12) return;
  p.posture -= WIND;
  p.postureRest = 0.9;
  p.slipT = 0.3;
  p.slipWay = -(Math.sign(from.x - p.x) || p.face) * p.face;
  p.transformGrace = Math.max(p.transformGrace, 0.24);
  p.counterUntil = game.sceneTime + 0.55; // and there he is, wide open
  world.defences.push('slide');
  burst(p.x, p.y - 8, '#f4f2f6', 4, 60);
  award('SLIPPED', 20);
}
export function answerBare(from, move = {}) {
  if (unseen() || p.weaponMode !== 'katana') return null;
  if (slips()) {
    slip(from);
    return 'busy';
  }
  if (p.hand?.target) {
    // Whoever he is holding is in the way, but it does nothing for his grip.
    if (clinching() && from !== p.hand.target) p.hand.grip -= 0.35;
    return 'busy';
  }
  const person = world.ninjas.includes(from) || from === world.abbot;
  if (person && !from.undying && p.hand?.move.name === 'grab' && p.hand.t < 0.22) return 'caught';
  if (!(p.guardT > 0) || (from.x - p.x) * p.face < (move.overhead ? -46 : -6)) return null;
  if (p.guardAge <= PERFECT_PARRY) return person && !from.undying ? 'caught' : 'perfect';
  return move.heavy || hasBlade(from, move) ? null : 'block';
}
// Out of their hand and across the floor, for whoever gets there first. In a room where
// nobody is to have a blade it breaks instead.
export function disarm(n, away = p.face) {
  const { ranged, breaks } = MINDS[n.type] || {};
  if (n.type === 'psion') return; // it would only fly back
  if (n.swordLost || n.unarmed || n.undying || n.boss || n.rival || n.clone || (ranged && !breaks)) return;
  n.swordLost = true;
  n.throwWindup = 0;
  n.twin = false;
  if ((world.bare && !has('fists')) || breaks) {
    n.thrownSword = null;
    burst(n.x + away * 8, n.y - 8, '#cfd3da', 16, 170);
    award(n.type === 'gunslinger' ? 'GUN KNOCKED AWAY' : breaks ? 'CHAIN BROKEN' : 'BLADE BROKEN', 70);
    return;
  }
  n.throwCD = 3;
  n.thrownSword = {
    x: n.x,
    y: n.y - 12,
    vx: away * 105,
    vy: -140,
    angle: -0.6,
    spin: away * 9,
    life: 0,
    grounded: false,
    deflected: false,
    delay: 99, // loose, not thrown: it cuts nobody
  };
  award('DISARMED', 60);
}

// Where a takedown carries them, k from 0 to 1: x ahead of him, y up, and how far they have
// turned. They finish flat, so the turn ends a quarter turn either way of upright.
//   over   lands behind him     trip   a sweep: what a foot can start
const BACK = 1.45,
  OVER = BACK - Math.PI * 2;
const arcOver = (from, to, high) => (k) => ({
  x: (from - to) / 2 + ((from + to) / 2) * Math.cos(k * Math.PI),
  y: -Math.sin(k * Math.PI) * high,
  turn: OVER * k,
});
const HOLDS = {
  throw: { call: ['SHOULDER THROW', 80] },
  stomach: { call: ['STOMACH THROW', 100], over: true, at: arcOver(20, 34, 38), away: 430 },
  backthrow: { call: ['BACK THROW', 100], over: true, at: arcOver(16, 27, 33) },
  reap: {
    call: ['OUTER REAP', 80],
    trip: true,
    at: (k) => ({ x: 19 + 8 * k, y: -5 * Math.sin(k * Math.PI), turn: BACK * k }),
  },
  footsweep: {
    call: ['FOOT SWEEP', 80],
    trip: true,
    at: (k) => ({ x: 20 + 9 * k, y: -9 * Math.sin(k * Math.PI), turn: -BACK * k }),
  },
  scissor: {
    call: ['SCISSOR SWEEP', 110],
    trip: true,
    at: (k) => ({ x: 20 + 4 * k, y: -3 * Math.sin(k * Math.PI), turn: BACK * Math.max(0, (k - 0.3) / 0.7) }),
  },
  // They stagger about with him hanging on, then fold, and are slower to get up.
  guillotine: {
    call: ['FLYING GUILLOTINE', 140],
    away: 0,
    sleep: 1.7,
    at: (k) => ({
      x: 18 + 3 * k,
      y: 0,
      turn:
        k < 0.7
          ? -0.5 * clamp((k - 0.2) / 0.3, 0, 1) + 0.12 * Math.sin(k * 26) * (1 - k / 0.7)
          : -0.5 - (BACK - 0.5) * ((k - 0.7) / 0.3) ** 2,
    }),
  },
};
// Never the same one twice running, and only one there is room for. An arrow narrows it
// to those that land them on that side.
function chooseHold(side, trip, clear) {
  const wanted = heading(),
    open = clear(-side);
  const fits = Object.keys(HOLDS).filter((name) => {
    const h = HOLDS[name];
    if (trip) return h.trip;
    if (name === 'throw') return true;
    return h.over ? open && wanted !== side : wanted !== -side || !open;
  });
  const fresh = fits.filter((name) => name !== p.lastHold);
  return (p.lastHold = fresh[Math.floor(rand() * fresh.length)]);
}
export function throwFoe(n, caught = false, trip = false) {
  const side = Math.sign(n.x - p.x) || p.face,
    wanted = heading() || -side, // over the shoulder unless told otherwise
    clear = (dir) => !pointInSolid(p.x + dir * 26, p.y - 4, 8) && !pointInSolid(p.x, p.y - 30, 6);
  p.face = side;
  if (n === world.abbot) n.owed = caught ? 5 : 4; // he pays when he meets the floor
  const name = chooseHold(side, trip, clear),
    hold = HOLDS[name];
  begin(name);
  p.face = side;
  Object.assign(p.hand, {
    caught,
    target: n,
    side,
    dir: hold.over ? -side : hold.at ? side : clear(wanted) ? wanted : side,
  });
  p.vx = 0;
  award(hold.call[0], hold.call[1] + (caught ? 60 : 0));
  knockKeyLoose(n, p.hand.dir);
  calm(n);
  n.held = true;
  n.face = -side;
  n.tumble = 0;
}
// Whatever they were about to do, they are not doing it now.
export function calm(n) {
  n.move = null;
  n.token = false;
  n.counter = false;
  n.pending = 0;
  n.guard = 0;
  n.throwWindup = 0;
  n.climbing = false;
  n.alertT = Math.max(n.alertT, 3);
  n.lastSeen = { x: p.x, y: p.y };
}
// The boxer finishes people with his hands: so many times down, and they stay down.
const COUNT = [1, 1, 2, 2],
  TAKES = [3, 5, 7, 9]; // clean hits' worth of damage, and he is done whether he has been down or not
function outCold(n) {
  if (!has('fists') || n === world.abbot || n.undying) return false;
  if (n.boss || n.clone) {
    woundFighter(n, 1);
    return true;
  }
  if (n.rival) return false;
  // One of the big ones is worth several. (Pummelled long enough, landHand() has counted him out.)
  const m = p.hand?.move;
  n.knocks = (n.knocks || 0) + (m?.splash ? 3 : m?.damage >= 4 ? 2 : 1);
  if (n.knocks < COUNT[MINDS[n.type].tier] + (n.armored ? 1 : 0)) return false;
  slashObject(n);
  award('OUT COLD', 120);
  awardKill(n, ['KNOCKOUT', 40]);
  return true;
}
// He does not have to be knocked down to have had enough.
function wearDown(n, m, share) {
  if (!n.alive || !has('fists') || n === world.abbot || n.undying || n.boss || n.rival || n.held) return;
  n.bruised = (n.bruised || 0) + Math.max(1, m.damage) * share * (n.invulnerable ? 0.7 : 1);
  if (n.bruised < TAKES[MINDS[n.type].tier] + (n.armored ? 2 : 0)) return;
  n.knocks = 9;
  drop(n, Math.max(m.lift, 120));
}
export function drop(n, lift) {
  if (n.held || outCold(n)) return;
  if (n.rival && !n.boss && --n.pride <= 0) return fallRival(n);
  n.downT = DOWN;
  n.stun = DOWN + 0.15;
  n.vy = -lift;
  n.onGround = false;
}

export function updateHands(dt) {
  load(dt);
  const h = p.hand;
  if (p.upAt >= 0 && game.sceneTime - p.upAt >= TOGETHER) {
    p.upAt = -1;
    if (!(h?.queued && h.aim === 'up') && !h?.move.up) game.jumpRequest = true;
  }
  if (!h) return;
  if (!p.swordLost || p.staggerT > 0) {
    p.hand = null;
    return;
  }
  const m = h.move,
    before = phaseOf(m, h.t).name;
  h.t += dt * (TUNING.swingSpeed / 100) * h.pace;
  const now = phaseOf(m, h.t);
  if (clinching()) return updateClinch(dt);
  if (h.target) carry(h, m);
  else if (before === 'windup' && now.name === 'active' && p.onGround && !p.rope)
    p.vx = p.face * Math.max(p.vx * p.face, Math.min(PHYS.groundMax, Math.max(0, p.vx * p.face) + m.step));
  // A flying one lasts until the ground takes it back.
  if (m.air && p.onGround && now.name === 'active') h.t = m.windup + m.active;
  if (h.queued && now.name === 'recover' && now.k > 0.3) strike(h.queued, h.aim);
  else if (h.t >= total(m)) p.hand = null;
}
// The throw itself: up over the shoulder and down flat, or straight up and slammed in front.
function carry(h, m) {
  const n = h.target,
    k = clamp((h.t - m.windup) / m.active, 0, 1),
    arc = k * k * (3 - 2 * k),
    over = h.dir !== h.side,
    hold = HOLDS[m.name],
    path = hold.at?.(m.name === 'guillotine' ? k : arc);
  p.transformGrace = Math.max(p.transformGrace, 0.12);
  if (!n.held) return;
  p.vx = 0;
  const x = p.x + h.side * (path ? path.x : over ? Math.cos(arc * Math.PI) * 23 : 20 + arc * 4),
    y = path ? p.y + path.y : p.y - Math.sin(arc * Math.PI) * (over ? 27 : 22);
  if (!pointInSolid(x, y, 7)) Object.assign(n, { x, y });
  n.tumble = (path ? path.turn : (over ? OVER : BACK) * arc) * h.side;
  n.vx = n.vy = 0;
  if (k < 1) return;
  n.held = false;
  // Lying the way they landed: head away from him, or towards him.
  n.face = Math.cos(n.tumble * h.side - BACK) > 0 ? -h.side : h.side;
  // Thrown well clear; a trip only puts them on the floor.
  n.vx = h.dir * (hold.away ?? (hold.trip ? 170 : 350));
  drop(n, hold.trip || hold.away === 0 ? 0 : 170);
  if (!n.alive) return;
  if (hold.sleep && n.downT > 0 && n !== world.abbot) {
    n.downT *= hold.sleep;
    n.stun = n.downT + 0.15;
  }
  disarm(n, -h.dir);
  burst(n.x, n.y + 8, '#a8a6af', 9, 90);
  makeNoise(n.x, n.y, 260);
  shake(4);
  game.hitStop = Math.max(game.hitStop, 0.05);
}

// True once per move for each thing the fist or foot reaches.
export function handHits(o) {
  const h = p.hand;
  if (!h || h.shown || h.target || p.dead || o.alive === false || o.held || o.downT > 0 || h.hit.includes(o))
    return false;
  if (
    phaseOf(h.move, h.t).name !== 'active' ||
    (h.move.name === 'grab' && o !== world.courier && o !== world.abbot && !world.ninjas.includes(o))
  )
    return false;
  const ahead = (o.x - p.x) * p.face,
    clinging = o === p.heldDog || o === p.batCarrier;
  const { up, down, reach } = h.move,
    above = p.y - o.y;
  const near = up
    ? Math.abs(ahead - 4) < reach * 0.8 + (o.r || 12) && above > (h.move.splash ? -58 : -20) && above < 44 + (o.r || 12)
    : down
      ? Math.abs(ahead) < reach + (o.r || 12) && above < 6 && above > -26 - (o.r || 12)
      : ahead > -9 && ahead < reach + (o.r || 12) && Math.abs(above) < 30 + (o.tall || 0);
  if (!clinging && !near) return false;
  if (!clinging && !lineOpenForRope({ x: p.x, y: p.y - 5 }, o)) return false;
  h.hit.push(o);
  return true;
}
// How well a kick lands, 0 to 1: with the foot at full stretch and not the knee, with him
// moving into it, late in a string, and best of all while they are swinging themselves.
const KICKS = new Set(['kick', 'teep', 'backkick', 'headkick', 'flyround', 'flyknee']);
export function kickLands(o, swinging) {
  const { move, path } = p.hand;
  if (!KICKS.has(move.name)) return null;
  // In the middle of a combo it keeps him where the rest of it can reach.
  if (path?.length > 1 && (strings()[path + 'S'] || strings()[path + 'D'])) return null;
  const gap = Math.abs(o.x - p.x),
    side = Math.sign(o.x - p.x) || p.face,
    sweet = clamp(1.15 - Math.abs(gap - move.reach) / (move.reach * 0.6), 0, 1),
    into = clamp((p.vx * side) / 220, 0, 1),
    clean = sweet * 0.45 + into * 0.3 + (swinging ? 0.35 : 0) + Math.min(0.25, ((path?.length || 1) - 1) * 0.08);
  return clean >= 0.72 ? 'down' : clean >= 0.42 ? 'back' : 'soft';
}
export function landHand(n) {
  const m = p.hand.move,
    away = Math.sign(n.x - p.x) || p.face,
    master = MINDS[n.type].tier >= 3;
  if (m.name === 'grab') return n.undying ? throwFoe(n) : clinch(n);
  // Off the shield, a foot that reaches them may turn into a proper takedown.
  if (p.hand.trip && !n.undying && rand() < 0.7) return throwFoe(n, false, true);
  const guarding = n.guard > 0 && n.stun <= 0 && n.brokenT <= 0 && (p.x - n.x) * n.face > -4;
  burst(n.x - away * 7, n.y - 6, '#f4f2f6', m.light ? 4 : 8, m.light ? 50 : 95);
  makeNoise(n.x, n.y, 180);
  game.hitStop = Math.max(game.hitStop, m.light ? 0.03 : 0.055);
  const power = p.hand.power || 0;
  strainFighter(n, m.damage * 9 * (1 + power));
  n.hitBy = 'hand';
  const past = guarding && fences(n) && lineOf(m) !== 'mid' && lineOf(m) !== guardedLine(n);
  if (past) coverLine(n, lineOf(m));
  if ((guarding && !m.through && !past) || (master && m.light)) {
    // Fists on a guard, or on a master, only shift their weight. A boxer's still hurt through it.
    n.vx += away * m.push * (has('fists') ? 0.15 : 0.4);
    n.alertT = Math.max(n.alertT, 3);
    if (has('fists')) {
      strainFighter(n, 6);
      wearDown(n, m, 0.7 + power);
    } else p.vx = -away * 50;
    return;
  }
  const kick = kickLands(n, !!n.move),
    far = m.push * (p.hand.blow || 1),
    push = { down: far + 210, back: far + 130, soft: far * 0.6 }[kick] ?? far;
  knockKeyLoose(n, away);
  const reeling = n.brokenT > 0; // nothing left to stand on: the next good one puts him down
  calm(n);
  n.vx = away * push * (n.invulnerable ? 0.6 : 1);
  if (kick === 'down') {
    award('CLEAN KICK', 60);
    shake(5);
  }
  if (kick === 'down' && !m.drop) drop(n, 130);
  else if (kick && kick !== 'down') n.stun = Math.max(n.stun, m.stun, kick === 'back' ? 0.7 : 0.35);
  else if (m.drop || (reeling && m.damage >= 2)) drop(n, m.lift * (m.name === 'bigupper' ? 0.55 + 0.45 * power : 1));
  else n.stun = Math.max(n.stun, m.stun);
  wearDown(n, m, 1 + power);
  if (!n.alive) return;
  if (m.pop) n.vy = -m.lift; // up on his toes, still standing
  if (m.loose && (!p.hand.power || power >= 1)) disarm(n, away);
  if (m.slam) {
    burst(n.x, n.y + 9, '#a8a6af', 14, 130);
    shake(6);
  }
  if (!m.light) shake(3);
  const ends = CALLS[p.hand.path] && strings()[p.hand.path] === m.name;
  if (m.splash || (ends && p.hand.path.length > 3))
    splash(n.x, n.y - 3, {
      r: m.splash || 60,
      knock: m.splash ? 230 : 140,
      posture: m.splash ? 34 : 16,
      except: n,
      ink: m.splash ? inkOf(p.who) : '#fff0b8',
      spikes: m.splash ? 13 : 7,
    });
  if (ends) {
    award(...CALLS[p.hand.path]);
    feat(CALLS[p.hand.path][0]);
  } else if (TRICK_POINTS[m.name]) award(...TRICK_POINTS[m.name]);
  if (m.float && !p.onGround) {
    p.vy = -m.float;
    p.fallApexY = p.y;
    if (n.stun > 0 && !n.boss && !n.undying) n.vy = Math.min(n.vy, -m.float - 45); // and they stay up there with him
  }
  if (m.air && !p.onGround) {
    // Spring back off the target.
    p.vx = m.down ? p.vx * 0.4 : -away * 70;
    p.vy = m.down ? -300 : -190;
    p.fallApexY = p.y;
    p.hand.t = m.windup + m.active;
  }
}
// The key runner goes down to any clean hit, and gets up empty-handed.
export function landCourier(runner) {
  const away = Math.sign(runner.x - p.x) || p.face;
  knockKeyLoose(runner, away);
  runner.downT = DOWN;
  runner.vx = away * 160;
  runner.vy = -110;
  runner.grounded = false;
  runner.escapeT = 0;
  burst(runner.x - away * 7, runner.y - 6, '#f4f2f6', 8, 95);
  game.hitStop = Math.max(game.hitStop, 0.055);
  shake(3);
}
// Overhead strikes are the end of a bat; anything else only shakes it.
export const swatsBats = () => !!(p.hand?.move.up || p.hand?.move.down);
// Dogs and bats are kicked clear, dazed for a moment.
export function shoveBeast(o) {
  const away = Math.sign(o.x - p.x) || p.face;
  if (p.heldDog === o) p.heldDog = null;
  o.latched = false;
  o.dazed = 1.1;
  o.grabCooldown = 1.4;
  o.vx = away * 260;
  o.vy = -170;
  o.x += away * 6;
  burst(o.x, o.y, '#f4f2f6', 6, 80);
}
