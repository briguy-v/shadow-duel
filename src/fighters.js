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
      'Six shots, then A to reload. He keeps every gun he finds, two pistols among them, and W goes through them. Out of bullets it is his boot, the butt of the gun or a bullwhip. In the air W is his lasso. He climbs walls, or jumps off them, and there is a small horse that never stands still.',
    keys: 'S HIT WITH THE GUN · ↓ + S KICK · D SHOOT, HOLD TO FAN · ARROWS AIM · A RELOAD · W NEXT GUN, OR A LASSO IN THE AIR · S + D WHIP · E GUARD · ↑ AGAINST A WALL CLIMBS',
    a: 'RELOAD',
    d: 'SHOOT',
    e: 'GUARD',
  },
  sickle: {
    name: 'CHAIN SCYTHE',
    about:
      'A chain that builds up speed, and wraps round his own feet when he gets a string wrong. Find a second one and he swings both. It holds on gold, and he swings from it: W. A sends the scythe round him and takes him up with it; lean it with the arrows.',
    keys: 'S WHIP · ↑ + S THROW · ↓ + S CIRCLE · HOLD S WIND UP · D DRAG THEM IN · ↑ + D ZIP TO THEM · HOLD A SPIN, ARROWS LEAN IT · W SWING FROM GOLD · E GUARD',
    a: 'SPIN',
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
      'Hold A and nobody sees him, not even in the air: only bats, and himself. From there the knife kills, and if nobody was looking, nobody knows. Hold jump to glide and shoot from it, but not unseen.',
    keys: 'S KNIFE, OR THE END OF THE BOW · D BOW, HOLD TO DRAW · ARROWS AIM · HOLD A SNEAK · E GUARD · HOLD JUMP TO GLIDE, D SHOOTS LEFT OR RIGHT',
    a: 'SNEAK',
    d: 'SHOOT',
    e: 'GUARD',
  },
  druid: {
    name: 'SHAMAN',
    about:
      'A staff, and wings that hold him up but take him no higher. Tap A and one creature is his, beast or person, for a few seconds. Hold A and he is it.',
    keys: 'TAP A TAKE CONTROL · HOLD A PLAY AS IT · TAP A BESIDE AN ANIMAL TO RIDE · JUMP, AGAIN AND AGAIN: STAY UP · S STAFF · D THROW IT · HOLD S BIG SWING · ↑ + D UPDRAFT · ↓ + D ROOTS · E GUARD',
    a: 'CHARM',
    d: 'THROW',
    e: 'GUARD',
  },
  boxer: {
    name: 'BOXER',
    about:
      'Fists, elbows, knees and shins, on the ground and in the air. Takes three hits. Knocks them out cold, and will use a sword if somebody drops one.',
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
    ['S', 'GUN BUTT'],
    ['↓ S', 'KICK'],
    ['D + ARROWS', 'SHOOT'],
    ['HOLD D', 'FAN, OR FULL AUTO'],
    ['S + D', 'WHIP'],
    ['A', 'RELOAD'],
    ['W', 'NEXT GUN'],
    ['W, IN THE AIR', 'LASSO'],
    ['E', 'GUARD, PARRY'],
    ['→ ↑ AT A WALL', 'CLIMB'],
    ['JUMP AT A WALL', 'JUMP OFF IT'],
    ['RIDING: ← →', 'TURN'],
    ['RIDING: ↓', 'GET OFF'],
  ],
  sickle: [
    ...MOVE,
    ['HOLD A', 'SPIN, AND UP'],
    ['SPINNING: ARROWS', 'LEAN IT'],
    ['W', 'SWING FROM GOLD'],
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
    ['S', 'KNIFE, OR BOW END'],
    ['D + ARROWS', 'SHOOT'],
    ['HOLD D', 'DRAW FURTHER'],
    ['D, GLIDING', 'SHOOT ← OR →'],
    ['HOLD A', 'SNEAK, JUMPING TOO'],
    ['A + S', 'SILENT KILL'],
    ['E', 'GUARD, PARRY'],
  ],
  druid: [
    ...MOVE,
    ['JUMP, JUMP, JUMP', 'STAY IN THE AIR'],
    ['HOLD JUMP', 'COME DOWN SLOWLY'],
    ['S', 'STAFF'],
    ['↑ S / ↓ S', 'UPROOT, SWEEP'],
    ['HOLD S', 'BIG SWING'],
    ['D', 'THROW THE STAFF'],
    ['↑ D', 'UPDRAFT'],
    ['↓ D', 'ROOTS'],
    ['TAP A', 'CONTROL ONE CREATURE'],
    ['HOLD A', 'PLAY AS IT'],
    ['S D S D A', 'SIX BATS'],
    ['TAP A BESIDE AN ANIMAL', 'RIDE'],
    ['↓, RIDING', 'GET OFF'],
    ['E', 'GUARD, PARRY'],
  ],
  boxer: [...HANDS, ['JUMP, S / D', 'AIR COMBOS'], ['WALK OVER A SWORD', 'BORROW IT']],
  borrowed: [...MOVE, ...BLADE, ['D', 'THROW IT']],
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
