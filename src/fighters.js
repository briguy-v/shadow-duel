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
      'Six shots, then E to reload. No wall jumps: he climbs, slowly. W throws his lasso, and he can shoot from it.',
    keys: 'A PARRY · S SHOOT, HOLD TO FAN · ARROWS AIM · D HIT WITH THE GUN · E RELOAD · ↑ AGAINST A WALL CLIMBS · W LASSO',
    d: 'GUN BUTT',
    e: 'RELOAD',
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
    about: 'A quick bow, long leaps and a knife. Hold E on the ground and nobody can see you.',
    keys: 'S BOW, HOLD TO DRAW · ARROWS AIM · D KNIFE · A PARRY · HOLD E SNEAK, UNTIL YOU JUMP OR SHOOT',
    d: 'KNIFE',
    e: 'SNEAK',
  },
  boxer: {
    name: 'BOXER',
    about: 'Fists, elbows, knees and shins. Takes three hits. Knocks them out cold.',
    keys: 'S HANDS · D FEET · A BLOCK · A + S GRAB, THEN S PUNCH, D KNEE, A THROW · A + D SWEEP · HOLD S UPPERCUT',
    d: 'KICK',
    e: 'DUAL',
  },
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
