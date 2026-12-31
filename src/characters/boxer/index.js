import { HANDS } from '../controls.js';
import rooms from './rooms.js';

export default {
  id: 'boxer',
  name: 'BOXER',
  ink: '#f2b51d',
  about:
    'Fists, elbows, knees and shins, on the ground and in the air. Takes three hits. Knocks them out cold, and will use a sword if somebody drops one.',
  keys: 'S HANDS · D FEET · A BLOCK · A UP CLOSE GRABS, THEN S PUNCH, D KNEE, A THROW · A + D SWEEP · HOLD S UPPERCUT · JUMP, THEN S AND D',
  skills: ['fists'],
  guard: 'KeyA',
  pace: { run: 1.2, quick: 1.45, dash: 1.22 },
  reach: 1.15,
  words: { S: 'PUNCH', A: 'BLOCK', D: 'KICK', E: 'DUAL' },
  controls: [
    ...HANDS.map(([key, does]) => (does === 'BLOCK' ? ['HOLD ONLY A', 'SLIP EVERY BLOW'] : [key, does])),
    ['JUMP, S / D', 'AIR COMBOS'],
    ['WALK OVER A SWORD', 'BORROW IT'],
  ],
  rooms,
};
