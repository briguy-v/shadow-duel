import { game } from './state.js';

// Who you play as. The choice is kept, goes into every saved run, and starts with the next
// room. What each one does with the keys is in heroes.js; their moves are in moves.js.
const KEY = 'shadowduel_fighter';
export const FIGHTERS = {
  shadow: {
    name: 'NINJA',
    about: 'Sword combos, parries, a thrown blade and a rope.',
    keys: 'A PARRY · S SWORD, WITH ↑ HIGH, WITH ↓ LOW · A + D BOOT · S + D CHARGE · D THROW SWORD · W ROPE',
    a: 'GUARD',
    d: 'THROW',
    e: 'DUAL',
  },
  gunslinger: {
    name: 'COWBOY',
    about:
      'Six shots, then A to reload. He keeps every gun he finds, two pistols among them, and F goes through them. Out of bullets it is his boot, the butt of the gun or a bullwhip. He has a lasso, climbs walls, or jumps off them, and there is a small horse that never stands still.',
    keys: 'S SHOOT, HOLD TO FAN · ARROWS AIM · A RELOAD · F NEXT GUN · W LASSO · S + D WHIP · D HIT WITH THE GUN · ↓ + D KICK · E GUARD · ↑ AGAINST A WALL CLIMBS',
    a: 'RELOAD',
    d: 'GUN BUTT',
    e: 'GUARD',
  },
  sickle: {
    name: 'CHAIN SCYTHE',
    about:
      'A chain that builds up speed, and wraps round his own feet when he gets a string wrong. Find a second one and he swings both. It holds on gold, and he swings from it: A. Hold jump and he spins it overhead like a propeller.',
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
      'Hold A and nobody sees him, not even in the air: only bats, and himself. From there the knife kills, and if nobody was looking, nobody knows. Hold jump to glide, and shoot from it.',
    keys: 'S BOW, HOLD TO DRAW · ARROWS AIM · HOLD A SNEAK · D STAB · E GUARD · HOLD JUMP TO GLIDE, S SHOOTS LEFT OR RIGHT',
    a: 'SNEAK',
    d: 'KNIFE',
    e: 'GUARD',
  },
  druid: {
    name: 'DRUID',
    about:
      'A staff, and wings that hold him up but take him no higher. Tap A and one creature is his, beast or person, for a few seconds. Hold A and he is it.',
    keys: 'TAP A TAKE CONTROL · HOLD A PLAY AS IT · TAP A BESIDE AN ANIMAL TO RIDE · JUMP, AGAIN AND AGAIN: STAY UP · S AND D STAFF · HOLD S BIG SWING · ↑ + D UPDRAFT · ↓ + D ROOTS · E GUARD',
    a: 'CHARM',
    d: 'THRUST',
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
  shadow: [...MOVE, ...BLADE, ['S + D', 'CHARGE'], ['D', 'THROW SWORD'], ['W', 'ROPE']],
  gunslinger: [
    ...MOVE,
    ['S + ARROWS', 'SHOOT'],
    ['HOLD S', 'FAN, OR FULL AUTO'],
    ['A', 'RELOAD'],
    ['F', 'NEXT GUN'],
    ['W', 'LASSO'],
    ['S, EMPTY', 'BOOT, BUTT OR WHIP'],
    ['S + D', 'WHIP'],
    ['D', 'GUN BUTT'],
    ['↓ D', 'KICK'],
    ['E', 'GUARD, PARRY'],
    ['→ ↑ AT A WALL', 'CLIMB'],
    ['JUMP AT A WALL', 'JUMP OFF IT'],
    ['RIDING: ← →', 'TURN'],
    ['RIDING: ↓', 'GET OFF'],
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
    ['HOLD A', 'SNEAK, JUMPING TOO'],
    ['A + D', 'SILENT KILL'],
    ['D', 'STAB, NOW AND THEN'],
    ['E', 'GUARD, PARRY'],
  ],
  druid: [
    ...MOVE,
    ['JUMP, JUMP, JUMP', 'STAY IN THE AIR'],
    ['HOLD JUMP', 'COME DOWN SLOWLY'],
    ['S', 'STAFF'],
    ['↑ S / ↓ S', 'UPROOT, SWEEP'],
    ['HOLD S', 'BIG SWING'],
    ['D', 'THRUST'],
    ['↑ D', 'UPDRAFT'],
    ['↓ D', 'ROOTS'],
    ['TAP A', 'CONTROL ONE CREATURE'],
    ['HOLD A', 'PLAY AS IT'],
    ['S D S D A', 'SIX BATS'],
    ['TAP A BESIDE AN ANIMAL', 'RIDE'],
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
