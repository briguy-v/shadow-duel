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
  controls: [...MOVE, ...BLADE, ['S + D', 'CHARGE'], ['D', 'THROW SWORD'], ['W', 'ROPE']],
  kit,
  rooms,
};
