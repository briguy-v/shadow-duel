import { MOVE } from '../controls.js';
import kit from './kit.js';
import rooms from './rooms.js';

export default {
  id: 'druid', // what he was called first; saved runs know him by it
  name: 'SHAMAN',
  ink: '#25bfa9',
  about:
    'A staff, and wings that hold him up but take him no higher. Tap A and one creature is his, beast or person, for a few seconds. Hold A and he is it.',
  keys: 'TAP A TAKE CONTROL · HOLD A PLAY AS IT · TAP A BESIDE AN ANIMAL TO RIDE · JUMP, AGAIN AND AGAIN: STAY UP · S STAFF · D THROW IT · HOLD S BIG SWING · ↑ + D UPDRAFT · ↓ + D ROOTS · E GUARD',
  skills: ['charm'],
  keeps: true,
  hop: { jump: 1.2, reach: 1.18, drop: 1.7 },
  reach: 1.3,
  words: { S: 'STAFF', A: 'CHARM', D: 'THROW', E: 'GUARD' },
  // What six keys or more end in: seconds before it can be done again, what it is worth, and the plain
  // blow that stands in for it until then. What they do is in game/fight/majors.js.
  majors: {
    hypnosis: { rest: 20, worth: 350, instead: 'staffhook' },
    worldtree: { rest: 16, worth: 350, instead: 'stafforbit' },
  },
  controls: [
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
  kit,
  rooms,
};
