import { MOVE } from '../controls.js';
import kit from './kit.js';
import rooms from './rooms.js';

export default {
  id: 'sickle', // what he was called first; saved runs know him by it
  name: 'CHAIN SCYTHE',
  ink: '#8f7bff',
  about:
    'A chain that builds up speed, and wraps round his own feet when he gets a string wrong. Find a second one and he swings both. It holds on gold, and he swings from it: W. Hold A and the scythe goes round him, fast, and he goes faster too; lean it with the arrows. Hold jump and it is a propeller.',
  keys: 'S WHIP · ↑ + S THROW · ↓ + S CIRCLE · HOLD S WIND UP · D DRAG THEM IN · ↑ + D ZIP TO THEM · HOLD A SPIN, ARROWS LEAN IT · HOLD JUMP PROPELLER · W SWING FROM GOLD · E GUARD',
  skills: ['chain'],
  keeps: true,
  pace: { run: 1.1, quick: 1.3, dash: 1.15 },
  hover: { lasts: 1.25, sink: 34, lift: 100 }, // hold jump: the propeller takes him up, then lets him down
  words: { S: 'WHIP', A: 'SPIN', D: 'DRAG IN', E: 'GUARD', W: 'CHAIN' },
  controls: [
    ...MOVE,
    ['HOLD JUMP', 'PROPELLER'],
    ['HOLD A', 'SPIN, AND RUN FASTER'],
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
  kit,
  rooms,
};
