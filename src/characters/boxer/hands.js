import { moveTable } from '../../engine/characters/index.js';

// Hands and feet: his, and anybody's who has lost his sword.
const USUAL = {
  windup: 0.05,
  active: 0.08,
  recover: 0.12,
  reach: 18, // from the body's centre to the fist or heel
  step: 0,
  push: 60,
  stun: 0.3,
  damage: 1,
  lift: 0,
};
//   damage   what it takes out of a guard, a stance or the Abbot
//   drop     knocks them off their feet      through  goes past a raised guard
//   light    masters shrug it off            loose    the weapon flies out of their hand
//   air      springs back off the target     spin     whole turns of the body
//   up       reaches overhead, bats included   down     reaches under his feet   flip     heels over head
export const HAND_MOVES = moveTable(USUAL, [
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
// Anybody else who has lost his weapon: a few plain blows, and none of the art.
export const BARE = {
  S: 'jab',
  SS: 'reverse',
  SSS: 'hook',
  D: 'kick',
  DD: 'lowkick',
  SD: 'kick',
  DS: 'reverse',
  l: 'bodyjab',
  aS: 'airjab',
  aSS: 'aircross',
  aD: 'flyknee',
};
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
  SSSDSS: 'quake',
  SSSDD: 'crocodile',
  SSD: 'bodyhook',
  SSDS: 'overhand',
  SSDD: 'knee',
  SSDDS: 'upelbow',
  SSDDSS: 'eightlimbs',
  SSDDD: 'twinknee',
  SSDDDS: 'quake',
  SSDDDD: 'whirlwind',
  SD: 'lowkick',
  SDS: 'reverse',
  SDSS: 'shovel',
  SDSSS: 'haymaker',
  SDSSD: 'dropkick',
  SDSD: 'switchkick',
  SDSDS: 'elbow',
  SDSDSS: 'quake',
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
  DSDSDSDS: 'eightlimbs',
  // After a wait the key is a small letter.
  Ss: 'overhand',
  SSs: 'haymaker',
  SSSs: 'meteorfist',
  SDs: 'gazelle',
  SDd: 'question',
  SSDs: 'hanuman',
  Dd: 'axekick',
  DDd: 'crocodile',
  DDs: 'spinelbow',
  DSs: 'backfist',
  DSd: 'headkick',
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
  DSDSSw: 'whirlwind',
};
// The ones a trainer would shout.
export const CALLS = {
  SSs: ['HE HEARD THE BELL', 170],
  SSSs: ['SAVE THE BEST', 220],
  SDs: ['CATCH THE LAST TRAIN', 170],
  SDd: ['ASK HIM LATER', 180],
  SSDs: ['PATIENCE OF THE TEMPLE', 220],
  Dd: ['THE OTHER SHOE', 110],
  DDd: ['SLOW CROCODILE', 170],
  DDs: ['SECOND THOUGHTS', 160],
  DSd: ['WAIT FOR IT', 170],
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
  SSSDSS: ['THE GIANT BOWS', 220],
  SSSDD: ['CROCODILE SWEEPS ITS TAIL', 190],
  SSDDSS: ['CLIMB THE MOUNTAIN', 220],
  SSDDDS: ['BAMBOO THICKET', 220],
  SSDDDD: ['MONKEY OVER THE WALL', 220],
  SDSSD: ['DUTCH DRILL', 190],
  SDSDSS: ['ELEPHANT STAIRS', 220],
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
  DSDSDSDS: ['EIGHT LIMBS', 220],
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
  eightlimbs: 'EIGHT LIMBS',
  quake: 'EARTHQUAKE',
  whirlwind: 'WHIRLWIND',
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
