import { game } from './state.js';

// Who you play as. The choice is kept, goes into every saved run, and starts with the next
// room. What each one does with the keys is in heroes.js; their moves are in moves.js.
const KEY = 'shadowduel_fighter';
export const FIGHTERS = {
  shadow: {
    name: 'NINJA',
    about: 'Sword combos, parries, a thrown blade and a rope: W.',
    keys: 'A PARRY · S SWORD, WITH ↑ HIGH, WITH ↓ LOW · A + D BOOT · D THROW SWORD · W ROPE',
    a: 'GUARD',
    d: 'THROW',
    e: 'DUAL',
  },
  gunslinger: {
    name: 'COWBOY',
    about:
      'Six shots, then A to reload. Out of bullets, S is the butt of the gun and his boot. He climbs walls, or jumps off them, and there is a small horse that never stands still. W throws his lasso, and he can shoot from it.',
    keys: 'S SHOOT, HOLD TO FAN · ARROWS AIM · A RELOAD · D HIT WITH THE GUN · ↓ + D KICK · E GUARD · ↑ AGAINST A WALL CLIMBS · W LASSO',
    a: 'RELOAD',
    d: 'GUN BUTT',
    e: 'GUARD',
  },
  sickle: {
    name: 'CHAIN SCYTHE',
    about:
      'A chain that builds up speed. It holds on gold, and he swings from it: A. Hold jump and he spins it overhead like a propeller.',
    keys: 'S WHIP · ↑ + S THROW · ↓ + S CIRCLE · HOLD S WIND UP · D DRAG THEM IN · ↑ + D ZIP TO THEM · A SWING FROM THE CHAIN · HOLD JUMP PROPELLER · E GUARD',
    a: 'CHAIN',
    d: 'DRAG IN',
    e: 'GUARD',
  },
  psion: {
    name: 'STAR PSYCHIC',
    about:
      'Red blade, huge jumps, and he hangs in the air as long as you hold them. Blinks any way. Hold A to lift someone.',
    keys: 'S BLADE · A PUSH · ↓ + A PULL · HOLD A LIFT · D THROW · E GUARD · HOLD JUMP HOVER · DOUBLE TAP ANY ARROW TO BLINK',
    a: 'PUSH',
    d: 'THROW',
    e: 'GUARD',
  },
  elf: {
    name: 'ELF',
    about:
      'Hold A and nobody sees him. From there the knife kills, and if nobody was looking, nobody knows. Hold jump to glide, and shoot from it.',
    keys: 'S BOW, HOLD TO DRAW · ARROWS AIM · HOLD A SNEAK · D STAB · E GUARD · HOLD JUMP TO GLIDE, S SHOOTS LEFT OR RIGHT',
    a: 'SNEAK',
    d: 'KNIFE',
    e: 'GUARD',
  },
  druid: {
    name: 'DRUID',
    about:
      'Flaps his wings to fly: jump, again and again. A bends an animal to his will, or a person for a while, and A again beside an animal is a ride. Now and then, a small dragon.',
    keys: 'JUMP, AGAIN AND AGAIN: FLY · S STAFF · HOLD S A BIG SEED OF LIGHT · D A SMALL ONE · ↑ + D UPDRAFT · ↓ + D ROOTS · A MIND CONTROL, OR RIDE · ↓ GET OFF · E GUARD',
    a: 'CHARM',
    d: 'LIGHT',
    e: 'GUARD',
  },
  boxer: {
    name: 'BOXER',
    about: 'Fists, elbows, knees and shins, on the ground and in the air. Takes three hits. Knocks them out cold.',
    keys: 'S HANDS · D FEET · A BLOCK · A UP CLOSE GRABS, THEN S PUNCH, D KNEE, A THROW · A + D SWEEP · HOLD S UPPERCUT · JUMP, THEN S AND D',
    a: 'BLOCK',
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
    ...MOVE,
    ['S + ARROWS', 'SHOOT'],
    ['HOLD S', 'FAN, OR FULL AUTO'],
    ['A', 'RELOAD'],
    ['S, EMPTY', 'GUN BUTT, BOOT'],
    ['D', 'GUN BUTT'],
    ['↓ D', 'KICK'],
    ['E', 'GUARD, PARRY'],
    ['→ ↑ AT A WALL', 'CLIMB'],
    ['JUMP AT A WALL', 'JUMP OFF IT'],
    ['RIDING: ← →', 'TURN'],
    ['RIDING: ↓', 'GET OFF'],
    ['W', 'LASSO'],
  ],
  sickle: [
    ...MOVE,
    ['HOLD JUMP', 'PROPELLER'],
    ['A', 'SWING FROM GOLD'],
    ['S', 'WHIP'],
    ['↑ S', 'THROW'],
    ['↓ S', 'CIRCLE'],
    ['HOLD S', 'HEAVY THROW'],
    ['D', 'DRAG THEM IN'],
    ['↑ D', 'ZIP TO THEM'],
    ['↓ D', 'GATHER'],
    ['E', 'GUARD, PARRY'],
  ],
  psion: [
    ...MOVE.filter(([, does]) => does !== 'DASH'),
    ['HOLD JUMP', 'HOVER'],
    ['ANY ARROW ×2', 'BLINK'],
    ['JUMP AT A WALL', 'KICK OFF, HARD'],
    ...BLADE.slice(0, 4),
    ['A', 'PUSH'],
    ['↓ A', 'PULL'],
    ['HOLD A', 'LIFT, THEN A HURLS'],
    ['D', 'THROW, IT RETURNS'],
    ['E', 'GUARD, PARRY'],
  ],
  elf: [
    ...MOVE,
    ['HOLD JUMP', 'GLIDE'],
    ['S, GLIDING', 'SHOOT ← OR →'],
    ['S + ARROWS', 'SHOOT'],
    ['HOLD S', 'DRAW FURTHER'],
    ['HOLD A', 'SNEAK'],
    ['A + D', 'SILENT KILL'],
    ['D', 'STAB, NOW AND THEN'],
    ['E', 'GUARD, PARRY'],
  ],
  druid: [
    ...MOVE,
    ['JUMP, JUMP, JUMP', 'FLY'],
    ['HOLD JUMP', 'COME DOWN SLOWLY'],
    ['S', 'STAFF'],
    ['↑ S / ↓ S', 'UPROOT, SWEEP'],
    ['HOLD S', 'BIG LIGHT'],
    ['D', 'LIGHT'],
    ['↑ D', 'UPDRAFT'],
    ['↓ D', 'ROOTS'],
    ['A', 'CONTROL ANIMALS, PEOPLE'],
    ['A, BESIDE AN ANIMAL', 'RIDE IT'],
    ['↓, RIDING', 'GET OFF'],
    ['E', 'GUARD, PARRY'],
  ],
  boxer: [...HANDS, ['JUMP, S / D', 'AIR COMBOS']],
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
