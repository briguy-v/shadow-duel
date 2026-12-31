import { BLADE, MOVE } from '../controls.js';
import kit from './kit.js';
import rooms from './rooms.js';

export default {
  id: 'psion', // what he was called first; saved runs know him by it
  name: 'STAR PSYCHIC',
  ink: '#ff3d55',
  about:
    'Red blade, huge jumps, and he hangs in the air as long as you hold them. Blinks any way. Hold A to lift someone.',
  keys: 'S BLADE · A PUSH · ↓ + A PULL · HOLD A LIFT · D THROW · E GUARD · HOLD JUMP HOVER · W TELEPORT, WHICHEVER WAY YOU HOLD · DOUBLE TAP ANY ARROW TO BLINK',
  skills: ['mind'],
  pace: { run: 1.1, quick: 1.3, dash: 1.1 },
  hop: { jump: 1.17, float: 0.8, drop: 1.5 },
  hover: { lasts: 0.95, sink: 6, lift: 0 }, // hold jump, and he hangs there
  reach: 1.4,
  words: { S: 'SLASH', A: 'PUSH', D: 'THROW', E: 'GUARD', W: 'TELEPORT' },
  // What six keys or more end in: seconds before it can be done again, what it is worth, and the plain
  // blow that stands in for it until then. What they do is in game/fight/majors.js.
  majors: {
    singularity: { rest: 16, worth: 350, instead: 'nova' },
    starfall: { rest: 14, worth: 350, instead: 'saberthrow' },
  },
  controls: [
    ...MOVE.filter(([, does]) => does !== 'DASH'),
    ['HOLD JUMP', 'HOVER'],
    ['W + ARROWS', 'TELEPORT'],
    ['ANY ARROW ×2', 'SHORT BLINK'],
    ['JUMP AT A WALL', 'KICK OFF, HARD'],
    ...BLADE.slice(0, 4),
    ['A', 'PUSH'],
    ['↓ A', 'PULL'],
    ['HOLD A', 'LIFT, THEN A HURLS'],
    ['D', 'THROW, IT RETURNS'],
    ['E', 'GUARD, PARRY'],
  ],
  kit,
  rooms,
};
