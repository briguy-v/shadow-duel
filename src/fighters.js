import { game } from './state.js';

// Who you play as. The choice is kept, goes into every saved run, and starts with the next
// room. What each one does with the keys is in heroes.js; their moves are in moves.js.
const KEY = 'shadowduel_fighter';
export const FIGHTERS = {
  shadow: {
    name: 'NINJA',
    about: 'Sword combos, parries, a thrown blade and a rope: W.',
    keys: 'A PARRY · S SWORD, WITH ↑ HIGH, WITH ↓ LOW · A + D BOOT · D THROW SWORD · W ROPE',
    d: 'THROW',
    e: 'DUAL',
  },
  gunslinger: {
    name: 'COWBOY',
    about:
      'Six shots, then D to reload. Finds shotguns and tommy guns. No wall jumps: he climbs, slowly. W throws his lasso, and he can shoot from it.',
    keys: 'A PARRY · S SHOOT, HOLD TO FAN · ARROWS AIM · D RELOAD · E HIT WITH THE GUN · ↑ AGAINST A WALL CLIMBS · W LASSO',
    d: 'RELOAD',
    e: 'GUN BUTT',
  },
  sickle: {
    name: 'CHAIN SCYTHE',
    about: 'Quick whips up close that build up speed. The chain is his rope too: W.',
    keys: 'A PARRY · S WHIP · ↑ + S THROW · ↓ + S CIRCLE · HOLD S WIND UP · D DRAG THEM IN · W SWING FROM THE CHAIN',
    d: 'DRAG IN',
    e: 'DUAL',
  },
  psion: {
    name: 'STAR PSYCHIC',
    about: 'Red blade, huge jumps, blinks any way. Hold E to lift someone.',
    keys: 'A PARRY · S BLADE · D THROW · E PUSH · ↓ + E PULL · HOLD E LIFT · DOUBLE TAP ANY ARROW TO BLINK',
    d: 'THROW',
    e: 'PUSH',
  },
  elf: {
    name: 'ELF',
    about: 'A bow: the longer the draw, the further it goes. Hold jump to glide, hold E to go unseen.',
    keys: 'S BOW, HOLD TO DRAW · ARROWS AIM · D STAB, NOW AND THEN · A PARRY · HOLD JUMP TO GLIDE · HOLD E SNEAK',
    d: 'KNIFE',
    e: 'SNEAK',
  },
  boxer: {
    name: 'BOXER',
    about: 'Fists, elbows, knees and shins. Takes three hits. Knocks them out cold.',
    keys: 'S HANDS · D FEET · A BLOCK · A UP CLOSE GRABS, THEN S PUNCH, D KNEE, A THROW · A + D SWEEP · HOLD S UPPERCUT',
    d: 'KICK',
    e: 'DUAL',
  },
};
// The list under the board. Everyone moves the same way; the rest is his own.
const MOVE = [
  ['← →', 'MOVE'],
  ['← ← · → →', 'DASH'],
  ['↑ / SPACE', 'JUMP'],
  ['↓ RUNNING', 'SLIDE'],
];
const BLADE = [
  ['S', 'CUT, IN RHYTHM'],
  ['↑ S', 'HIGH'],
  ['↓ S', 'LOW'],
  ['HOLD S', 'HEAVY CUT'],
  ['A', 'GUARD, PARRY'],
  ['A + D', 'BOOT'],
];
const ROPE = ['W', 'ROPE'];
export const HANDS = [
  ...MOVE,
  ['S', 'PUNCH'],
  ['D', 'KICK'],
  ['↑ / ↓ S OR D', 'RISING / LOW'],
  ['HOLD S', 'BIG UPPERCUT'],
  ['A, UP CLOSE', 'GRAB'],
  ['HOLDING: S D', 'PUNCH, KNEE'],
  ['HOLDING: A', 'THROW'],
  ['HOLD A', 'BLOCK'],
  ['A + D', 'SWEEP'],
];
export const CONTROLS = {
  shadow: [...MOVE, ...BLADE, ['D', 'THROW SWORD'], ROPE],
  gunslinger: [
    ...MOVE.slice(0, 4),
    ['S + ARROWS', 'SHOOT'],
    ['HOLD S', 'FAN, OR FULL AUTO'],
    ['D', 'RELOAD'],
    ['E', 'GUN BUTT'],
    ['A', 'PARRY'],
    ['A + D', 'BOOT'],
    ['→ ↑ AT A WALL', 'CLIMB'],
    ['W', 'LASSO'],
  ],
  sickle: [
    ...MOVE,
    ['S', 'WHIP'],
    ['↑ S', 'THROW'],
    ['↓ S', 'CIRCLE'],
    ['HOLD S', 'HEAVY THROW'],
    ['D', 'DRAG THEM IN'],
    ['A', 'PARRY'],
    ['A + D', 'BOOT'],
    ['W', 'SWING FROM THE CHAIN'],
  ],
  psion: [
    ...MOVE.filter(([, does]) => does !== 'DASH'),
    ['ANY ARROW ×2', 'BLINK'],
    ...BLADE,
    ['D', 'THROW, IT RETURNS'],
    ['E', 'PUSH'],
    ['↓ E', 'PULL'],
    ['HOLD E', 'LIFT, THEN E HURLS'],
  ],
  elf: [
    ...MOVE,
    ['HOLD JUMP', 'GLIDE'],
    ['S + ARROWS', 'SHOOT'],
    ['HOLD S', 'DRAW FURTHER'],
    ['D', 'STAB, NOW AND THEN'],
    ['A', 'PARRY'],
    ['A + D', 'BOOT'],
    ['HOLD E', 'SNEAK'],
  ],
  boxer: HANDS,
};
game.who = 'shadow';
try {
  const kept = localStorage.getItem(KEY);
  if (FIGHTERS[kept]) game.who = kept;
} catch {
  /* storage blocked */
}
export function chooseFighter(id) {
  if (!FIGHTERS[id]) return;
  game.who = id;
  try {
    localStorage.setItem(KEY, id);
  } catch {
    /* storage blocked: it lasts until the page closes */
  }
}
