// Bare hands, for a ninja without a sword: Muay Thai to strike, judo to throw.
// S is the hands, D the feet, A the shield, and A with either is a grip or a sweep.
// None of it kills. It staggers, drops, shoves and disarms.
import { clinch, clinchKey, clinching, updateClinch } from './clinch.js';
import { pointInSolid } from './collision.js';
import { PHYS, TUNING } from './config.js';
import { makeNoise, strainFighter, woundFighter } from './duel.js';
import { burst, shake } from './effects.js';
import { threatened } from './heroes.js';
import { coverLine, fences, guardedLine, lineOf } from './lines.js';
import { clamp } from './math.js';
import { knockKeyLoose } from './missions.js';
import { isSliding } from './movement.js';
import { phaseOf, total } from './moves.js';
import { MINDS } from './profiles.js';
import { blowOf, markPress, missStep, tooSoon } from './rhythm.js';
import { fallRival } from './rival.js';
import { rand } from './rng.js';
import { lineOpenForRope } from './rope.js';
import { splash } from './splash.js';
import { game, keys, p, unseen, world } from './state.js';
import { award, awardKill, finishing } from './style.js';
import { PERFECT_PARRY, slashObject } from './sword.js';

const hand = (name, data) => ({
  name,
  windup: 0.05,
  active: 0.08,
  recover: 0.12,
  reach: 18, // from the body's centre to the fist or heel
  step: 0,
  push: 60,
  stun: 0.3,
  damage: 1,
  lift: 0,
  ...data,
});
const table = (moves) => Object.fromEntries(moves.map(([name, data]) => [name, hand(name, data)]));
//   damage   what it takes out of a guard, a stance or the Abbot
//   drop     knocks them off their feet      through  goes past a raised guard
//   light    masters shrug it off            loose    the weapon flies out of their hand
//   air      springs back off the target     spin     whole turns of the body
//   up       reaches overhead, bats included   down     reaches under his feet   flip     heels over head
export const HAND_MOVES = table([
  // S
  ['jab', { windup: 0.035, active: 0.06, recover: 0.1, reach: 25, light: true, step: 55, push: 18 }],
  ['reverse', { windup: 0.05, active: 0.07, recover: 0.13, reach: 28, light: true, step: 80, push: 34, stun: 0.45 }],
  ['hook', { windup: 0.08, active: 0.08, recover: 0.14, reach: 24, step: 65, push: 55, stun: 0.7, damage: 2 }],
  ['bodyhook', { windup: 0.08, active: 0.08, recover: 0.15, reach: 24, step: 85, push: 20, stun: 0.95, damage: 2, through: true }], // prettier-ignore
  ['uppercut', { windup: 0.09, active: 0.09, recover: 0.17, reach: 23, step: 80, push: 30, lift: 150, stun: 0.9, damage: 3, through: true, pop: true }], // prettier-ignore
  ['overhand', { windup: 0.09, active: 0.09, recover: 0.2, reach: 27, step: 120, push: 110, lift: 60, damage: 4, drop: true, through: true, trail: true }], // prettier-ignore
  // Lower, longer, or from a stranger angle
  ['bodyjab', { windup: 0.045, active: 0.07, recover: 0.11, reach: 28, light: true, step: 90, push: 20, stun: 0.4 }],
  ['shovel', { windup: 0.07, active: 0.09, recover: 0.15, reach: 25, step: 90, push: 40, lift: 120, stun: 0.9, damage: 3, through: true, pop: true }], // prettier-ignore
  ['checkhook', { windup: 0.06, active: 0.1, recover: 0.16, reach: 26, step: -120, push: 150, stun: 0.8, damage: 2, through: true, trail: true }], // prettier-ignore
  ['gazelle', { windup: 0.08, active: 0.2, recover: 0.2, reach: 28, push: 190, lift: 120, damage: 4, drop: true, through: true, leap: 175, trail: true }], // prettier-ignore
  ['backfist', { windup: 0.1, active: 0.1, recover: 0.17, reach: 30, step: 90, push: 120, stun: 0.9, damage: 3, spin: 1, through: true, trail: true }], // prettier-ignore
  ['haymaker', { windup: 0.15, active: 0.11, recover: 0.26, reach: 30, step: 190, push: 240, lift: 150, damage: 5, drop: true, through: true, loose: true, trail: true }], // prettier-ignore
  // The old names for things. Up under the chin with the point of the elbow; down on the crown with it;
  // both fists together; the heel that comes round at the ankles; the knee that jumps.
  ['upelbow', { windup: 0.05, active: 0.09, recover: 0.13, reach: 23, step: 110, push: 30, lift: 190, stun: 0.9, damage: 3, through: true, pop: true, trail: true }], // prettier-ignore
  ['sokti', { windup: 0.1, active: 0.1, recover: 0.2, reach: 25, step: 130, push: 40, damage: 4, drop: true, through: true, slam: true, trail: true }], // prettier-ignore
  ['hanuman', { windup: 0.1, active: 0.12, recover: 0.26, reach: 27, step: 170, push: 150, lift: 340, damage: 5, drop: true, through: true, loose: true, trail: true }], // prettier-ignore
  ['crocodile', { windup: 0.13, active: 0.13, recover: 0.22, reach: 32, step: 90, push: 130, lift: 110, damage: 4, spin: 1, drop: true, through: true, trail: true }], // prettier-ignore
  ['switchkick', { windup: 0.07, active: 0.09, recover: 0.13, reach: 30, step: 110, push: 70, stun: 0.8, damage: 3, through: true, trail: true }], // prettier-ignore
  ['question', { windup: 0.15, active: 0.12, recover: 0.24, reach: 30, step: 110, push: 230, lift: 140, damage: 5, drop: true, through: true, trail: true }], // prettier-ignore
  ['jumpknee', { windup: 0.07, active: 0.26, recover: 0.16, reach: 25, push: 160, lift: 210, damage: 4, drop: true, through: true, leap: 195, trail: true }], // prettier-ignore
  ['twinknee', { windup: 0.05, active: 0.09, recover: 0.11, reach: 21, step: 150, push: 25, lift: 90, stun: 0.9, damage: 2, through: true, pop: true }], // prettier-ignore
  // One foot on their thigh, and over the top.
  ['erawan', { windup: 0.1, active: 0.34, recover: 0.2, reach: 27, push: 60, damage: 5, drop: true, through: true, leap: 235, slam: true, trail: true }], // prettier-ignore
  // Off the floor. The light ones hold him up there; the last one brings everybody down.
  ['airjab', { windup: 0.035, active: 0.09, recover: 0.08, reach: 27, push: 25, stun: 0.6, float: 95, trail: true }],
  ['aircross', { windup: 0.045, active: 0.1, recover: 0.09, reach: 30, push: 30, lift: 90, stun: 0.8, damage: 2, through: true, pop: true, float: 125, trail: true }], // prettier-ignore
  ['airhook', { windup: 0.055, active: 0.12, recover: 0.1, reach: 27, push: 60, stun: 0.9, damage: 2, spin: 1, through: true, float: 125, trail: true }], // prettier-ignore
  ['airupper', { windup: 0.05, active: 0.16, recover: 0.12, reach: 25, push: 30, lift: 260, stun: 1, damage: 3, through: true, pop: true, up: true, float: 215, trail: true }], // prettier-ignore
  ['airelbow', { windup: 0.06, active: 0.6, recover: 0.14, reach: 21, push: 60, damage: 4, drop: true, through: true, air: true, down: true, slam: true, trail: true }], // prettier-ignore
  ['tornado', { windup: 0.06, active: 0.42, recover: 0.12, reach: 30, push: 280, lift: 140, damage: 4, spin: 2, drop: true, through: true, air: true, trail: true }], // prettier-ignore
  // S held, then let go
  ['bigupper', { windup: 0.05, active: 0.14, recover: 0.26, reach: 26, step: 130, push: 60, lift: 330, damage: 4, drop: true, through: true, loose: true, up: true, trail: true }], // prettier-ignore
  // Straight up, with ↑
  ['riser', { windup: 0.06, active: 0.22, recover: 0.16, reach: 25, push: 40, lift: 270, damage: 3, drop: true, through: true, up: true, trail: true }], // prettier-ignore
  // Already in the air: a fist straight overhead, or a heel straight down
  ['skypunch', { windup: 0.05, active: 0.13, recover: 0.13, reach: 24, push: 30, lift: 190, stun: 0.9, damage: 2, through: true, pop: true, up: true, trail: true }], // prettier-ignore
  ['stomp', { windup: 0.07, active: 0.7, recover: 0.16, reach: 15, push: 70, lift: 0, damage: 4, drop: true, through: true, air: true, down: true, slam: true, trail: true }], // prettier-ignore
  ['flipkick', { windup: 0.09, active: 0.3, recover: 0.14, reach: 27, push: 90, lift: 300, damage: 4, drop: true, through: true, up: true, flip: -1, trail: true }], // prettier-ignore
  // How the best strings end. `splash` is how far the blow is felt.
  ['meteorfist', { windup: 0.1, active: 0.42, recover: 0.24, reach: 30, push: 90, damage: 6, drop: true, through: true, leap: 285, slam: true, trail: true, splash: 96 }], // prettier-ignore
  ['thunderclap', { windup: 0.13, active: 0.12, recover: 0.26, reach: 32, step: 150, push: 260, lift: 120, damage: 5, drop: true, through: true, loose: true, trail: true, splash: 112 }], // prettier-ignore
  ['dragon', { windup: 0.08, active: 0.34, recover: 0.22, reach: 28, push: 70, lift: 400, damage: 6, spin: 2, drop: true, through: true, up: true, leap: 300, trail: true, splash: 78 }], // prettier-ignore
  ['dropkick', { windup: 0.08, active: 0.32, recover: 0.26, reach: 34, push: 430, lift: 150, damage: 6, drop: true, through: true, leap: 150, trail: true, splash: 82 }], // prettier-ignore
  ['elbow', { windup: 0.06, reach: 22, step: 95, push: 45, stun: 0.65, damage: 2, through: true }],
  [
    'spinelbow',
    { windup: 0.12, active: 0.1, recover: 0.24, reach: 26, step: 130, push: 170, lift: 110, damage: 3, spin: 1, drop: true, through: true, trail: true }, // prettier-ignore
  ],
  [
    'superman',
    { windup: 0.1, active: 0.24, recover: 0.24, reach: 32, push: 150, stun: 1.25, damage: 2, loose: true, air: true, trail: true }, // prettier-ignore
  ],
  // D: slower, and worth it
  ['kick', { windup: 0.12, active: 0.1, recover: 0.2, reach: 28, step: 80, push: 130, stun: 0.6, damage: 3, trail: true }], // prettier-ignore
  ['teep', { windup: 0.1, active: 0.09, recover: 0.17, reach: 33, step: 60, push: 300, stun: 0.45, damage: 2, through: true }], // prettier-ignore
  ['lowkick', { windup: 0.09, active: 0.08, recover: 0.16, reach: 27, step: 70, push: 15, stun: 0.6, damage: 2, through: true }], // prettier-ignore
  ['headkick', { windup: 0.15, active: 0.11, recover: 0.28, reach: 28, step: 100, push: 200, lift: 120, damage: 5, drop: true, through: true, trail: true }], // prettier-ignore
  ['knee', { windup: 0.09, active: 0.1, recover: 0.17, reach: 19, step: 120, push: 40, stun: 0.8, damage: 3, through: true }], // prettier-ignore
  [
    'backkick',
    { windup: 0.17, active: 0.1, recover: 0.26, reach: 30, step: 100, push: 310, stun: 0.7, damage: 3, spin: 1, through: true, trail: true }, // prettier-ignore
  ],
  [
    'axekick',
    { windup: 0.27, active: 0.12, recover: 0.32, reach: 26, step: 90, push: 40, lift: 0, damage: 5, drop: true, through: true, slam: true, trail: true }, // prettier-ignore
  ],
  [
    'scorpion',
    { windup: 0.22, active: 0.14, recover: 0.34, reach: 26, step: 150, push: 90, lift: 60, damage: 5, drop: true, through: true, slam: true, trail: true }, // prettier-ignore
  ],
  [
    'flyround',
    { windup: 0.07, active: 0.46, recover: 0.12, reach: 26, push: 260, lift: 130, damage: 3, spin: 1, drop: true, through: true, air: true, trail: true }, // prettier-ignore
  ],
  [
    'flyknee',
    { windup: 0.04, active: 0.5, recover: 0.12, reach: 22, push: 150, stun: 1, damage: 3, through: true, air: true, trail: true }, // prettier-ignore
  ],
  // With A
  ['legsweep', { active: 0.14, recover: 0.2, reach: 26, push: 40, lift: 70, damage: 2, drop: true, through: true, loose: true }], // prettier-ignore
  ['grab', { windup: 0.02, active: 0.24, recover: 0.17, reach: 33, step: 120 }],
  ['clinch', { windup: 0.04, active: 99, recover: 0.1 }],
  // Takedowns, once there is a grip. HOLDS says where each one takes them.
  ['throw', { windup: 0.08, active: 0.3, recover: 0.16 }],
  ['stomach', { windup: 0.07, active: 0.4, recover: 0.28 }],
  ['backthrow', { windup: 0.09, active: 0.36, recover: 0.24 }],
  ['reap', { windup: 0.08, active: 0.26, recover: 0.16 }],
  ['footsweep', { windup: 0.06, active: 0.22, recover: 0.15 }],
  ['scissor', { windup: 0.07, active: 0.34, recover: 0.24 }],
  ['guillotine', { windup: 0.08, active: 0.62, recover: 0.24 }],
]);
// What each run of presses leads to. Two things bend with the distance: a first `kick` is
// a push kick from afar and a knee up close. Lean into a third S and the hook is an elbow.
export const STRINGS = {
  // A, once a string is going, and S and D together (C), or all three (T).
  SSA: 'twinknee',
  DDT: 'dropkick',
  SDT: 'thunderclap',
  DST: 'dragon',
  SSSC: 'dropkick',
  DDC: 'dragon',
  SSAS: 'upelbow',
  SSAD: 'jumpknee',
  SSAC: 'erawan',
  SSSA: 'sokti',
  DDA: 'twinknee',
  DDAS: 'spinelbow',
  DDAD: 'question',
  DSA: 'upelbow',
  DSAD: 'crocodile',
  SDA: 'switchkick',
  SDAS: 'hanuman',
  C: 'superman',
  CS: 'hook',
  CSC: 'erawan',
  CD: 'backkick',
  SC: 'jumpknee',
  SSC: 'hanuman',
  DC: 'crocodile',
  SST: 'meteorfist',
  S: 'jab',
  SS: 'reverse',
  SSS: 'hook',
  SSSS: 'upelbow',
  SSSSS: 'thunderclap',
  SSSSD: 'question',
  SSSD: 'switchkick',
  SSSDS: 'upelbow',
  SSSDSS: 'meteorfist',
  SSSDD: 'crocodile',
  SSD: 'bodyhook',
  SSDS: 'overhand',
  SSDD: 'knee',
  SSDDS: 'upelbow',
  SSDDSS: 'meteorfist',
  SSDDD: 'twinknee',
  SSDDDS: 'spinelbow',
  SSDDDD: 'jumpknee',
  SD: 'lowkick',
  SDS: 'reverse',
  SDSS: 'shovel',
  SDSSS: 'haymaker',
  SDSSD: 'dropkick',
  SDSD: 'switchkick',
  SDSDS: 'elbow',
  SDSDSS: 'dragon',
  SDSDD: 'jumpknee',
  SDD: 'backkick',
  SDDS: 'superman',
  SDDD: 'crocodile',
  D: 'kick',
  DD: 'switchkick',
  DDD: 'question',
  DDS: 'elbow',
  DDSS: 'spinelbow',
  DDSD: 'twinknee',
  DDSDS: 'dragon',
  DDSDD: 'jumpknee',
  DS: 'reverse',
  DSS: 'checkhook',
  DSSS: 'backfist',
  DSSSS: 'haymaker',
  DSSD: 'headkick',
  DSD: 'knee',
  DSDS: 'upelbow',
  DSDSS: 'sokti',
  DSDD: 'twinknee',
  DSDDD: 'jumpknee',
  DSDDS: 'thunderclap',
  DSDSD: 'switchkick',
  DSDSDS: 'spinelbow',
  DSDSDSD: 'crocodile',
  DSDSDSDS: 'meteorfist',
  // With an arrow: u is ↑ + S, k is ↑ + D, l is ↓ + S, w is ↓ + D.
  Sw: 'legsweep',
  Dk: 'flipkick',
  SSu: 'riser',
  SDw: 'legsweep',
  DDk: 'flipkick',
  DDw: 'crocodile',
  // From a jump, a string of their own: a for whatever is thrown in the air.
  aS: 'airjab',
  aSS: 'aircross',
  aSSS: 'airhook',
  aSSSS: 'airelbow',
  aSSSD: 'tornado',
  aSSu: 'airupper',
  aSSuS: 'airelbow',
  aSSuD: 'tornado',
  aSSD: 'flyknee',
  aSD: 'flyknee',
  aSDS: 'superman',
  aSDD: 'tornado',
  aSu: 'airupper',
  aSuS: 'airhook',
  aSuSS: 'airelbow',
  aD: 'flyknee',
  aDS: 'aircross',
  aDSS: 'airelbow',
  aDSD: 'tornado',
  aDD: 'flyround',
  aDDS: 'superman',
  l: 'bodyjab',
  lS: 'reverse',
  lSS: 'shovel',
  lSSS: 'gazelle',
  lSD: 'question',
  ll: 'bodyhook',
  llS: 'checkhook',
  llSS: 'dragon',
  llu: 'riser',
  lD: 'lowkick',
  lDS: 'upelbow',
  lDSS: 'meteorfist',
  lDD: 'switchkick',
  lDDS: 'spinelbow',
  lDDD: 'jumpknee',
  Sl: 'bodyhook',
  Slu: 'riser',
  SlS: 'overhand',
  SlD: 'knee',
  SlDS: 'spinelbow',
  SlDD: 'twinknee',
  SlDDD: 'jumpknee',
  SlDDS: 'sokti',
  SSw: 'legsweep',
  SSSu: 'riser',
  SDSu: 'riser',
  SDSk: 'flipkick',
  DSw: 'legsweep',
  DSSk: 'flipkick',
  DSDu: 'riser',
  DSDSSw: 'crocodile',
};
// The ones a trainer would shout.
export const CALLS = {
  DDT: ['BOTH BOOTS, NO WARNING', 300],
  SDT: ['APPLAUSE', 300],
  DST: ['UP THROUGH THE CEILING', 300],
  SSSC: ['OUT WITH THE BATHWATER', 230],
  DDC: ['LIFT GOING UP', 210],
  SSAS: ['KNEE THE DOOR, ELBOW THE BELL', 210],
  SSAD: ['LADDER WITH NO TOP', 220],
  SSAC: ['UP THE STATUE', 260],
  SSSA: ['NAIL AND HAMMER', 170],
  DDAS: ['TURNSTILE', 220],
  DDAD: ['ANY QUESTIONS', 230],
  DSAD: ['CROCODILE UNDER THE PIER', 220],
  SDAS: ['MONKEY KING', 220],
  CSC: ['OFF THE TOP ROPE', 220],
  CD: ['SWING DOOR', 130],
  SC: ['STRAIGHT UP', 140],
  SSC: ['TWO HANDS, ONE CHIN', 200],
  DC: ['THE TAIL OF IT', 150],
  SST: ['THE WHOLE ART', 300],
  SSSS: ['ONE, TWO, THREE, CHIN', 100],
  SSSSS: ['HANUMAN PRESENTS THE RING', 230],
  SSSSD: ['WAS THAT A QUESTION', 190],
  SSSDSS: ['THE GIANT BOWS', 240],
  SSSDD: ['CROCODILE SWEEPS ITS TAIL', 190],
  SSDDSS: ['CLIMB THE MOUNTAIN', 260],
  SSDDDS: ['BAMBOO THICKET', 230],
  SSDDDD: ['MONKEY OVER THE WALL', 240],
  SDSSD: ['DUTCH DRILL', 190],
  SDSDSS: ['ELEPHANT STAIRS', 270],
  SDSDD: ['FLOATING MARKET', 220],
  SDDD: ['LOW TIDE', 150],
  DDD: ['SAY IT AGAIN', 110],
  DDSS: ['WET SEASON', 160],
  DDSDS: ['BREAKING COCONUTS', 220],
  DDSDD: ['TEMPLE STEPS', 230],
  DDw: ['RIVER TAKES THE BRIDGE', 130],
  DSDSS: ['PHONE BOOTH', 190],
  DSDDD: ['KNEE, KNEE, SKY', 220],
  DSDDS: ['STEP ON THE LOTUS', 230],
  DSDSDSD: ['SEVENTH ROUND', 270],
  DSDSDSDS: ['EIGHT LIMBS', 360],
  lDSS: ['FROM THE CELLAR', 240],
  lDDS: ['REVOLVING RESTAURANT', 210],
  lDDD: ['BASEMENT TO BALCONY', 220],
  SlDDD: ['LIVER, KNEE, KNEE, MOON', 250],
  SlDDS: ['SIT, STAY', 230],
  aSSSS: ['ELBOW FROM THE TOP ROPE', 220],
  aSSSD: ['WINDMILL', 200],
  aSSuS: ['UP, UP AND DOWN', 230],
  aSSuD: ['THE HELICOPTER', 240],
  aSDS: ['FLYING LESSON', 160],
  aSDD: ['TORNADO KICK', 160],
  aSuSS: ['GRAVITY WINS', 220],
  aDSS: ['LADDER MATCH', 170],
  aDDS: ['AIR MAIL', 150],
  lSS: ['TICKLE THE RIBS', 100],
  lSSS: ['GAZELLE', 180],
  lSD: ['BASEMENT TO PENTHOUSE', 170],
  llSS: ['TWO FOR THE BODY', 200],
  llu: ['ELEVATOR', 140],
  DSSS: ['REVOLVING DOOR', 150],
  DSSSS: ['GOODNIGHT, EVERYBODY', 230],
  SSw: ['LOOK UP, FALL DOWN', 90],
  SSSu: ['THREE AND OUT', 130],
  SDSu: ['SHIN, CHIN, SKY', 130],
  SDSk: ['UPSIDE DOWN', 150],
  DSw: ['RUG PULL', 90],
  DSSk: ['MATINEE', 160],
  DSDu: ['KNEE, THEN MOON', 140],
  DSDSSw: ['WHOLE NINE YARDS', 220],
  Sw: ['HIGH, THEN LOW', 60],
  Dk: ['HEAD OVER HEELS', 90],
  SSu: ['ONE, TWO, SKY', 100],
  SDw: ['TIMBER', 90],
  Slu: ['LIVER, THEN CHIN', 110],
  SlS: ['OVER THE TOP', 100],
  SlDS: ['CLOSE QUARTERS', 130],
  SDSSS: ['SHIN, CHIN, WINDOW', 170],
  SSDS: ['DIG AND DROP', 120],
  DSSD: ['KICK OUT, KICK IN', 140],
};
export const LABELS = {
  meteorfist: 'METEOR',
  thunderclap: 'THUNDERCLAP',
  dragon: 'DRAGON',
  dropkick: 'DROPKICK',
  upelbow: 'UP ELBOW',
  sokti: 'ELBOW DOWN',
  hanuman: 'BOTH FISTS',
  crocodile: 'CROCODILE TAIL',
  switchkick: 'SWITCH KICK',
  question: 'QUESTION KICK',
  jumpknee: 'JUMPING KNEE',
  twinknee: 'KNEE, KNEE',
  erawan: 'STEP UP ELBOW',
  bodyjab: 'BODY JAB',
  shovel: 'SHOVEL HOOK',
  checkhook: 'CHECK HOOK',
  gazelle: 'LEAPING HOOK',
  backfist: 'SPINNING BACKFIST',
  haymaker: 'HAYMAKER',
  airjab: 'AIR JAB',
  aircross: 'AIR CROSS',
  airhook: 'AIR HOOK',
  airupper: 'AIR UPPERCUT',
  airelbow: 'DIVING ELBOW',
  tornado: 'TORNADO KICK',
  flyknee: 'FLYING KNEE',
  flyround: 'FLYING KICK',
  jab: 'JAB',
  reverse: 'CROSS',
  hook: 'HOOK',
  bodyhook: 'BODY HOOK',
  uppercut: 'UPPERCUT',
  overhand: 'OVERHAND',
  bigupper: 'BIG UPPERCUT',
  elbow: 'ELBOW',
  spinelbow: 'SPIN ELBOW',
  superman: 'SUPERMAN',
  kick: 'KICK',
  lowkick: 'LOW KICK',
  headkick: 'HEAD KICK',
  knee: 'KNEE',
  backkick: 'BACK KICK',
  axekick: 'AXE KICK',
  scorpion: 'SCORPION',
  legsweep: 'SWEEP',
  riser: 'RISING UPPERCUT',
  flipkick: 'FLIP KICK',
};
const DOWN = 1.4;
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

export function begin(name, path = '', power = 0) {
  const m = HAND_MOVES[name],
    before = livePath(),
    last = p.hand;
  if (!p.turned) p.face = heading() || p.face;
  p.hand = {
    move: m,
    t: 0,
    hit: [],
    target: null,
    queued: '',
    path,
    pace: path.length > 1 ? BRISK + Math.min(4, path.length - 2) * 0.04 : path ? ALONE : 1.05,
    blow: blowOf(path, !!CALLS[path]),
  };
  // Each strike is thrown from where the last one finished, not from a standstill.
  if (last && !last.target && phaseOf(last.move, last.t).name === 'recover')
    p.hand.from = { name: last.move.name, k: phaseOf(last.move, last.t).k };
  p.handCharge = 0;
  p.guardT = 0;
  p.dirTapAt = -1;
  p.handPath = path;
  const lasts = total(m) / p.hand.pace;
  p.handUntil = game.sceneTime + lasts + 0.2;
  if (path) {
    p.lastStep = { at: game.sceneTime, base: before };
    p.handUntil = markPress(path.at(-1), path.length - (path[0] === 'a') === 1, lasts, path).shut;
  }
  if (CALLS[path]) finishing(CALLS[path][0], lasts + 0.35);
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
const onward = (token, path = livePath()) => (STRINGS[path + token] ? path + token : '');
// A strike that carries a string on comes at full speed. One on its own takes a little longer.
const ALONE = 0.9,
  BRISK = 1.2;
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
      return begin(aloft ? STRINGS[aloft] : 'skypunch', aloft);
    }
    return begin(hands ? 'riser' : 'flipkick', path);
  }
  if (!p.onGround) {
    if (!hands && aim === 'down') return begin('stomp');
    // A long way off, he throws himself at them; within reach, it is a string.
    if (hands && !livePath() && nearestAhead(150) > 62 && nearestAhead(150) < 150) return begin('superman');
    const path = (livePath()[0] === 'a' && onward(button)) || `a${button}`;
    return begin(STRINGS[path], path);
  }
  if (isSliding()) return begin('legsweep');
  // ↓ drops his level: a hand goes to the body, a foot to the ankles.
  if (aim === 'down') {
    const path = onward(hands ? 'l' : 'w') || (hands ? 'l' : '');
    return begin(path ? STRINGS[path] : 'legsweep', path);
  }
  // Straight off the shield, before they have their hands back.
  if (hands && game.sceneTime < p.counterUntil) {
    p.counterUntil = 0;
    award('COUNTER PUNCH', 90);
    return begin('overhand');
  }
  const rushing = p.dashActive > 0 || p.dashStartup > 0 || (p.dirTapAt >= 0 && game.sceneTime - p.dirTapAt <= TOGETHER);
  if (rushing) return begin(hands ? 'superman' : 'backkick');
  const path = onward(button) || (STRINGS[button] ? button : 'S');
  let name = STRINGS[path];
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
  // Outside the box, whatever he was building falls down, and this is the first brick of another.
  if (livePath() && p.lastStep && game.sceneTime - p.lastStep.at <= 0.1) return; // half a chord
  if (livePath() && tooSoon()) {
    missStep();
    p.handPath = '';
  } else if (livePath() && p.hand) p.handUntil = Math.max(p.handUntil, game.sceneTime + 0.5);
  if (p.hand) Object.assign(p.hand, { queued: button, queuedAt: game.sceneTime, aim: aiming() });
  else strike(button);
}
// The shield: forearms up and one shin off the floor. Pressed with a strike that has
// barely begun, it turns it into the grip or the sweep instead.
export function handChord(token, step) {
  if (!free() || (!p.onGround && !step) || p.rope || clinching() || (p.hand && !step && phaseOf(p.hand.move, p.hand.t).name !== 'recover')) return false; // prettier-ignore
  const base = step ? step.base : livePath();
  if (!step && base && tooSoon()) return false;
  const path = [base + token, base + 'C', base ? '' : 'C'].find((q) => STRINGS[q]);
  if (!path) return false;
  if (step) p.strip?.marks.pop();
  p.handHeldAt = -1;
  begin(STRINGS[path], path);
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
export function answerBare(from, move = {}) {
  if (unseen() || p.weaponMode !== 'katana') return null;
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
  if ((world.bare && p.who !== 'boxer') || breaks) {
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
const COUNT = [1, 2, 2, 2];
function outCold(n) {
  if (p.who !== 'boxer' || n === world.abbot || n.undying) return false;
  if (n.boss || n.clone) {
    woundFighter(n, 1);
    return true;
  }
  if (n.rival) return false;
  // One of the big ones is worth several.
  const m = p.hand?.move;
  n.knocks = (n.knocks || 0) + (m?.splash ? 3 : m?.damage >= 4 ? 2 : 1);
  if (n.knocks < COUNT[MINDS[n.type].tier] + (n.armored ? 1 : 0)) return false;
  slashObject(n);
  award('OUT COLD', 120);
  awardKill(n, ['KNOCKOUT', 40]);
  return true;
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
  if (!h || h.target || p.dead || o.alive === false || o.held || o.downT > 0 || h.hit.includes(o)) return false;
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
  if (path?.length > 1 && (STRINGS[path + 'S'] || STRINGS[path + 'D'])) return null;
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
  strainFighter(n, m.damage * 6 * (1 + power));
  const past = guarding && fences(n) && lineOf(m) !== 'mid' && lineOf(m) !== guardedLine(n);
  if (past) coverLine(n, lineOf(m));
  if ((guarding && !m.through && !past) || (master && m.light)) {
    // Fists on a guard, or on a master, only shift their weight.
    n.vx += away * m.push * 0.4;
    n.alertT = Math.max(n.alertT, 3);
    p.vx = -away * 50;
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
  if (!n.alive) return;
  if (m.pop) n.vy = -m.lift; // up on his toes, still standing
  if (m.loose && (!p.hand.power || power >= 1)) disarm(n, away);
  if (m.slam) {
    burst(n.x, n.y + 9, '#a8a6af', 14, 130);
    shake(6);
  }
  if (!m.light) shake(3);
  const ends = CALLS[p.hand.path] && STRINGS[p.hand.path] === m.name;
  if (m.splash || (ends && p.hand.path.length > 3))
    splash(n.x, n.y - 3, {
      r: m.splash || 60,
      knock: m.splash ? 230 : 140,
      posture: m.splash ? 34 : 16,
      except: n,
      ink: m.splash ? '#ff8a4c' : '#ffd76a',
      spikes: m.splash ? 13 : 7,
    });
  if (ends) award(...CALLS[p.hand.path]);
  else if (TRICK_POINTS[m.name]) award(...TRICK_POINTS[m.name]);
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
