import { HANDS } from '../controls.js';
import rooms from './rooms.js';

export default {
  id: 'boxer',
  name: 'BOXER',
  ink: '#f2b51d',
  about:
    'Fists, elbows, knees and shins, on the ground and in the air, and quicker with them than anybody. ↑ twice and he flips over, higher. Takes three hits. Knocks them out cold, and will use a sword if somebody drops one.',
  keys: 'S HANDS · D FEET · A BLOCK · A UP CLOSE GRABS, THEN S PUNCH, D KNEE, A THROW · A + D SWEEP · HOLD S UPPERCUT · ↑ ↑ FLIP · JUMP, THEN S AND D',
  skills: ['fists'],
  guard: 'KeyA',
  pace: { run: 1.24, quick: 1.55, dash: 1.24 },
  hop: { again: 1 }, // ↑ in the air: over he goes, and up
  reach: 1.15,
  words: { S: 'PUNCH', A: 'BLOCK', D: 'KICK', E: 'DUAL' },
  // What six keys or more end in: seconds before it can be done again, what it is worth, and the plain
  // blow that stands in for it until then. What they do is in game/fight/majors.js.
  majors: {
    eightlimbs: { rest: 16, worth: 220, instead: 'meteorfist', pose: 'jab' },
    quake: { rest: 14, worth: 220, instead: 'dragon', pose: 'meteorfist' },
    whirlwind: { rest: 14, worth: 220, instead: 'crocodile', pose: 'flyround' },
  },
  controls: [
    ...HANDS.map(([key, does]) => (does === 'BLOCK' ? ['HOLD ONLY A', 'SLIP EVERY BLOW'] : [key, does])),
    ['↑ ↑', 'FLIP, HIGHER'],
    ['JUMP, S / D', 'AIR COMBOS'],
    ['↓ OVER A SWORD', 'BORROW IT'],
  ],
  rooms,
};
