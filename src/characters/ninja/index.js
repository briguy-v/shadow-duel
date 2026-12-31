import { BLADE, MOVE } from '../controls.js';
import kit from './kit.js';
import rooms from './rooms.js';

export default {
  id: 'shadow', // what he was called first; saved runs know him by it
  name: 'NINJA',
  ink: '#4a7dff',
  about: 'Sword combos, parries, a thrown blade and a rope.',
  keys: 'A PARRY · S SWORD, WITH ↑ HIGH, WITH ↓ LOW · A + D BOOT · S + D CHARGE · D THROW SWORD · W ROPE',
  skills: ['blade', 'cover'],
  guard: 'KeyA',
  pace: { run: 1.15, quick: 1.4, dash: 1.2 },
  words: { S: 'SLASH', A: 'GUARD', D: 'THROW', E: 'DUAL' },
  // What six keys or more end in: seconds before it can be done again, what it is worth, and the plain
  // blow that stands in for it until then. What they do is in game/fight/majors.js.
  majors: {
    cuts: { rest: 16, worth: 350, instead: 'avalanche', pose: 'pirouette' },
    shadows: { rest: 14, worth: 350, instead: 'dash', pose: 'dash' },
  },
  controls: [...MOVE, ...BLADE, ['S + D', 'CHARGE'], ['D', 'THROW SWORD'], ['W', 'ROPE']],
  kit,
  rooms,
};
