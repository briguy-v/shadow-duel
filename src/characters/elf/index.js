import { MOVE } from '../controls.js';
import kit from './kit.js';
import rooms from './rooms.js';

export default {
  id: 'elf',
  name: 'ELF',
  ink: '#4fae5a',
  about:
    'Hold A and nobody sees him, not even in the air: only bats, and himself. From there the knife kills, and only whoever was facing it knows. Hold jump to glide and shoot from it, but not unseen.',
  keys: 'S KNIFE · D BOW, HOLD TO DRAW · ARROWS AIM · HOLD A SNEAK · E GUARD · HOLD JUMP TO GLIDE, D SHOOTS LEFT OR RIGHT',
  skills: ['bow', 'cover'],
  keeps: true,
  pace: { run: 1.21, quick: 1.45, dash: 1.22 },
  hop: { jump: 1.15, reach: 1.36, drop: 1.4 },
  reach: 0.8,
  words: { S: 'KNIFE', A: 'SNEAK', D: 'SHOOT', E: 'GUARD' },
  // What six keys or more end in: seconds before it can be done again, what it is worth, and the plain
  // blow that stands in for it until then. What they do is in game/fight/majors.js.
  majors: {
    forest: { rest: 16, worth: 350, instead: 'lastleaf' },
    whitestag: { rest: 14, worth: 350, instead: 'cartwheel' },
  },
  controls: [
    ...MOVE,
    ['HOLD JUMP', 'GLIDE'],
    ['S', 'KNIFE'],
    ['D + ARROWS', 'SHOOT'],
    ['HOLD D', 'DRAW FURTHER'],
    ['D, GLIDING', 'SHOOT ← OR →'],
    ['HOLD A', 'SNEAK, JUMPING TOO'],
    ['A + S', 'SILENT KILL'],
    ['E', 'GUARD, PARRY'],
  ],
  kit,
  rooms,
};
